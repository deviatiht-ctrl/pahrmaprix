-- ============================================================
-- CATEGORIES
-- ============================================================
INSERT INTO public.categories (nom, slug, description, ordre) VALUES
  ('Médicaments',          'medicaments',           'Tous les médicaments',          1),
  ('Douleur & Fièvre',     'douleur-fievre',        'Antalgiques, antipyrétiques',    2),
  ('Antibiotiques',        'antibiotiques',          'Sur ordonnance obligatoire',     3),
  ('Vitamines',            'vitamines',              'Vitamines et compléments',       4),
  ('Soins de la Peau',     'soins-peau',             'Dermatologie et cosmétique',     5),
  ('Hygiène',              'hygiene',                'Produits d''hygiène',            6),
  ('Matériel Médical',     'materiel-medical',       'Tensiomètre, thermomètre...',    7),
  ('Bébé & Enfant',        'bebe-enfant',            'Produits pédiatriques',          8),
  ('Grossesse',            'grossesse',              'Vitamines prénatales, soins',    9),
  ('Diabète',              'diabete',                'Insuline, glucomètre, bandelettes', 10);

-- ============================================================
-- PRODUITS EXEMPLE
-- ============================================================
INSERT INTO public.produits
  (nom, slug, description_courte, prix, stock, categorie_id, necessite_ordonnance,
   dosage, forme, fabricant, tags, est_vedette)
VALUES
  ('Doliprane 500mg',
   'doliprane-500mg',
   'Antalgique et antipyrétique. Soulage la douleur et la fièvre.',
   150, 200,
   (SELECT id FROM public.categories WHERE slug = 'douleur-fievre'),
   FALSE, '500mg', 'comprimé', 'Sanofi',
   ARRAY['paracetamol','douleur','fievre'], TRUE),

  ('Amoxicilline 500mg',
   'amoxicilline-500mg',
   'Antibiotique à large spectre. Ordonnance obligatoire.',
   850, 80,
   (SELECT id FROM public.categories WHERE slug = 'antibiotiques'),
   TRUE, '500mg', 'gélule', 'Générique',
   ARRAY['antibiotique','infection'], FALSE),

  ('Vitamines C 1000mg',
   'vitamine-c-1000mg',
   'Renforce le système immunitaire. Effervescent agréable.',
   320, 150,
   (SELECT id FROM public.categories WHERE slug = 'vitamines'),
   FALSE, '1000mg', 'comprimé effervescent', 'Bayer',
   ARRAY['vitamine','immunite','effervescent'], TRUE),

  ('Glucomètre OneTouch',
   'glucometre-onetouch',
   'Appareil de mesure du glucose sanguin. Précis et facile.',
   4500, 25,
   (SELECT id FROM public.categories WHERE slug = 'diabete'),
   FALSE, NULL, 'appareil', 'LifeScan',
   ARRAY['diabete','glycemie','materiel'], TRUE),

  ('Crème Hydratante Nivea',
   'creme-hydratante-nivea',
   'Hydratation intense 24h. Pour tous types de peaux.',
   450, 60,
   (SELECT id FROM public.categories WHERE slug = 'soins-peau'),
   FALSE, NULL, 'crème', 'Nivea',
   ARRAY['hydratation','peau','soin'], FALSE);
