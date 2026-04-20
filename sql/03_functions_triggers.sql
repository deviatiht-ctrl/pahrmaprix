-- ============================================================
-- TRIGGER: Kreye profil otomatikman apre enskripsyon
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Utilisateur'),
    NEW.raw_user_meta_data->>'phone'
  );
  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- TRIGGER: Jenere nimewo lòd otomatikman
-- ============================================================
CREATE OR REPLACE FUNCTION public.generer_numero_commande()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.numero_commande := 'PP-' ||
    TO_CHAR(NOW(), 'YYYY') || '-' ||
    LPAD(NEXTVAL('commande_seq')::TEXT, 5, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_numero_commande
  BEFORE INSERT ON public.commandes
  FOR EACH ROW
  WHEN (NEW.numero_commande IS NULL OR NEW.numero_commande = '')
  EXECUTE FUNCTION public.generer_numero_commande();

-- ============================================================
-- TRIGGER: Dedwi stock lè lòd konfime
-- ============================================================
CREATE OR REPLACE FUNCTION public.deduire_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.statut = 'confirmee' AND OLD.statut = 'en_attente' THEN
    UPDATE public.produits p
    SET stock = p.stock - ci.quantite,
        vendu_count = p.vendu_count + ci.quantite,
        updated_at = NOW()
    FROM public.commande_items ci
    WHERE ci.commande_id = NEW.id
      AND ci.produit_id = p.id;

    INSERT INTO public.notifications (type, titre, corps, reference_id, reference_table)
    SELECT
      'stock_bas',
      'Stock bas: ' || p.nom,
      'Stock restant: ' || p.stock || ' unités',
      p.id,
      'produits'
    FROM public.produits p
    JOIN public.commande_items ci ON ci.produit_id = p.id
    WHERE ci.commande_id = NEW.id
      AND p.stock <= p.stock_min_alerte;
  END IF;

  IF NEW.statut = 'annulee' AND OLD.statut NOT IN ('annulee', 'remboursee') THEN
    UPDATE public.produits p
    SET stock = p.stock + ci.quantite,
        vendu_count = GREATEST(0, p.vendu_count - ci.quantite),
        updated_at = NOW()
    FROM public.commande_items ci
    WHERE ci.commande_id = NEW.id
      AND ci.produit_id = p.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_commande_status_change
  AFTER UPDATE OF statut ON public.commandes
  FOR EACH ROW EXECUTE FUNCTION public.deduire_stock();

-- ============================================================
-- TRIGGER: Notifikasyon pou nouvo lòd
-- ============================================================
CREATE OR REPLACE FUNCTION public.notifier_nouvelle_commande()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.notifications (type, titre, corps, reference_id, reference_table)
  VALUES (
    'nouvelle_commande',
    'Nouvelle commande reçue',
    'Commande ' || NEW.numero_commande || ' — HTG ' || NEW.total,
    NEW.id,
    'commandes'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_nouvelle_commande
  AFTER INSERT ON public.commandes
  FOR EACH ROW EXECUTE FUNCTION public.notifier_nouvelle_commande();

-- ============================================================
-- TRIGGER: Notifikasyon pou nouvo mesaj
-- ============================================================
CREATE OR REPLACE FUNCTION public.notifier_nouveau_message()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.notifications (type, titre, corps, reference_id, reference_table)
  VALUES (
    'nouveau_message',
    'Nouveau message de ' || NEW.nom,
    LEFT(NEW.contenu, 100),
    NEW.id,
    'messages'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_nouveau_message
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notifier_nouveau_message();

-- ============================================================
-- TRIGGER: Notifikasyon pou òdonans soumèt
-- ============================================================
CREATE OR REPLACE FUNCTION public.notifier_ordonnance()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (type, titre, corps, reference_id, reference_table)
    VALUES (
      'ordonnance_soumise',
      'Nouvelle ordonnance à vérifier',
      'Un client a soumis une ordonnance en attente de validation.',
      NEW.id,
      'ordonnances'
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_ordonnance_soumise
  AFTER INSERT ON public.ordonnances
  FOR EACH ROW EXECUTE FUNCTION public.notifier_ordonnance();

-- ============================================================
-- TRIGGER: updated_at otomatik
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_updated_at_profiles
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_produits
  BEFORE UPDATE ON public.produits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_commandes
  BEFORE UPDATE ON public.commandes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_updated_at_ordonnances
  BEFORE UPDATE ON public.ordonnances
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- FONCTION: Statistik dashboard admin
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_dashboard_stats()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'revenus_aujourd_hui',
      COALESCE((SELECT SUM(total) FROM public.commandes
        WHERE statut_paiement = 'paye'
          AND DATE(created_at) = CURRENT_DATE), 0),
    'commandes_aujourd_hui',
      COALESCE((SELECT COUNT(*) FROM public.commandes
        WHERE DATE(created_at) = CURRENT_DATE), 0),
    'commandes_en_attente',
      COALESCE((SELECT COUNT(*) FROM public.commandes
        WHERE statut = 'en_attente'), 0),
    'commandes_en_livraison',
      COALESCE((SELECT COUNT(*) FROM public.commandes
        WHERE statut = 'en_livraison'), 0),
    'produits_actifs',
      COALESCE((SELECT COUNT(*) FROM public.produits
        WHERE est_actif = TRUE), 0),
    'stock_bas',
      COALESCE((SELECT COUNT(*) FROM public.produits
        WHERE stock <= stock_min_alerte AND est_actif = TRUE), 0),
    'ordonnances_en_attente',
      COALESCE((SELECT COUNT(*) FROM public.ordonnances
        WHERE statut = 'en_attente'), 0),
    'messages_non_lus',
      COALESCE((SELECT COUNT(*) FROM public.messages
        WHERE est_lu = FALSE), 0),
    'revenus_ce_mois',
      COALESCE((SELECT SUM(total) FROM public.commandes
        WHERE statut_paiement = 'paye'
          AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)), 0),
    'nouveaux_clients_ce_mois',
      COALESCE((SELECT COUNT(*) FROM public.profiles
        WHERE DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)
          AND is_admin = FALSE), 0)
  ) INTO result;
  RETURN result;
END;
$$;
