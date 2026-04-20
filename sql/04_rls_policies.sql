-- Aktive RLS sou tout tab yo
ALTER TABLE public.profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produits         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ordonnances      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones_livraison  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commandes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commande_items   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avis             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parametres       ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- FONCTION HELPER: verifye si itilizatè a se admin
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_admin = TRUE
  );
$$;

-- ============================================================
-- PROFILES
-- ============================================================
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin());

-- ============================================================
-- CATEGORIES (piblik an lekti)
-- ============================================================
CREATE POLICY "categories_select_all" ON public.categories
  FOR SELECT USING (TRUE);

CREATE POLICY "categories_admin_all" ON public.categories
  FOR ALL USING (public.is_admin());

-- ============================================================
-- PRODUITS
-- ============================================================
CREATE POLICY "produits_select_actifs" ON public.produits
  FOR SELECT USING (est_actif = TRUE OR public.is_admin());

CREATE POLICY "produits_admin_all" ON public.produits
  FOR ALL USING (public.is_admin());

-- ============================================================
-- ORDONNANCES
-- ============================================================
CREATE POLICY "ordonnances_select_own" ON public.ordonnances
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "ordonnances_insert_auth" ON public.ordonnances
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "ordonnances_update_admin" ON public.ordonnances
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- ZONES LIVRAISON (piblik an lekti)
-- ============================================================
CREATE POLICY "zones_select_actives" ON public.zones_livraison
  FOR SELECT USING (actif = TRUE OR public.is_admin());

CREATE POLICY "zones_admin_all" ON public.zones_livraison
  FOR ALL USING (public.is_admin());

-- ============================================================
-- COMMANDES
-- ============================================================
CREATE POLICY "commandes_select_own" ON public.commandes
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "commandes_insert_auth" ON public.commandes
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND user_id = auth.uid()
  );

CREATE POLICY "commandes_update_admin" ON public.commandes
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- COMMANDE ITEMS
-- ============================================================
CREATE POLICY "items_select_own" ON public.commande_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.commandes c
      WHERE c.id = commande_id
        AND (c.user_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "items_insert_auth" ON public.commande_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.commandes c
      WHERE c.id = commande_id AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "items_admin_all" ON public.commande_items
  FOR ALL USING (public.is_admin());

-- ============================================================
-- AVIS
-- ============================================================
CREATE POLICY "avis_select_all" ON public.avis
  FOR SELECT USING (verifie = TRUE OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "avis_insert_auth" ON public.avis
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE POLICY "avis_update_admin" ON public.avis
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- MESSAGES
-- ============================================================
CREATE POLICY "messages_insert_all" ON public.messages
  FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "messages_select_own" ON public.messages
  FOR SELECT USING (
    (user_id IS NOT NULL AND user_id = auth.uid()) OR public.is_admin()
  );

CREATE POLICY "messages_update_admin" ON public.messages
  FOR UPDATE USING (public.is_admin());

-- ============================================================
-- NOTIFICATIONS (admin sèlman)
-- ============================================================
CREATE POLICY "notifications_admin_all" ON public.notifications
  FOR ALL USING (public.is_admin());

-- ============================================================
-- PARAMETRES
-- ============================================================
CREATE POLICY "parametres_select_all" ON public.parametres
  FOR SELECT USING (TRUE);

CREATE POLICY "parametres_update_admin" ON public.parametres
  FOR ALL USING (public.is_admin());
