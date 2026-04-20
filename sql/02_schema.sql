-- ============================================================
-- PROFILES (etann auth.users Supabase)
-- ============================================================
CREATE TABLE public.profiles (
  id            UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  full_name     TEXT NOT NULL,
  phone         TEXT,
  address       TEXT,
  city          TEXT,
  zone_livraison TEXT,
  avatar_url    TEXT,
  is_admin      BOOLEAN NOT NULL DEFAULT FALSE,
  date_naissance DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CATEGORIES
-- ============================================================
CREATE TABLE public.categories (
  id          UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nom         TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  description TEXT,
  image_url   TEXT,
  parent_id   UUID REFERENCES public.categories(id),
  ordre       INTEGER DEFAULT 0,
  actif       BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PRODUITS (medikaman + pwodui sante)
-- ============================================================
CREATE TABLE public.produits (
  id                  UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nom                 TEXT NOT NULL,
  slug                TEXT UNIQUE NOT NULL,
  description         TEXT,
  description_courte  TEXT,
  prix                NUMERIC(10,2) NOT NULL CHECK (prix >= 0),
  prix_promo          NUMERIC(10,2) CHECK (prix_promo >= 0),
  devise              TEXT NOT NULL DEFAULT 'HTG',
  categorie_id        UUID REFERENCES public.categories(id),
  images              TEXT[] DEFAULT '{}',
  stock               INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_min_alerte    INTEGER DEFAULT 10,
  necessite_ordonnance BOOLEAN NOT NULL DEFAULT FALSE,
  dosage              TEXT,
  forme               TEXT,
  fabricant           TEXT,
  code_barre          TEXT,
  dci                 TEXT,
  contre_indications  TEXT,
  effets_secondaires  TEXT,
  instructions_usage  TEXT,
  date_expiration     DATE,
  tags                TEXT[] DEFAULT '{}',
  est_vedette         BOOLEAN DEFAULT FALSE,
  est_actif           BOOLEAN DEFAULT TRUE,
  vendu_count         INTEGER DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ORDONNANCES
-- ============================================================
CREATE TABLE public.ordonnances (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES public.profiles(id),
  image_url     TEXT NOT NULL,
  statut        TEXT NOT NULL DEFAULT 'en_attente'
                  CHECK (statut IN ('en_attente','approuvee','rejetee','expiree')),
  notes_admin   TEXT,
  valide_jusqu  DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ZONES DE LIVRAISON
-- ============================================================
CREATE TABLE public.zones_livraison (
  id          UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nom         TEXT NOT NULL,
  description TEXT,
  frais       NUMERIC(10,2) NOT NULL DEFAULT 0,
  delai_heures INTEGER DEFAULT 24,
  actif       BOOLEAN DEFAULT TRUE
);

INSERT INTO public.zones_livraison (nom, description, frais, delai_heures) VALUES
  ('Pétion-Ville',    'Livraison Pétion-Ville centre',        200,  2),
  ('Port-au-Prince',  'Port-au-Prince et banlieue',          350,  4),
  ('Delmas',          'Delmas 1 à 95',                        300,  3),
  ('Tabarre',         'Tabarre et environs',                  400,  5),
  ('Kenscoff',        'Route de Kenscoff',                    500,  6),
  ('Carrefour',       'Carrefour et périphérie',              450,  6),
  ('Autres zones',    'Livraison hors zone principale',       700, 24);

-- ============================================================
-- COMMANDES
-- ============================================================
CREATE TABLE public.commandes (
  id                        UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  numero_commande           TEXT UNIQUE NOT NULL,
  user_id                   UUID NOT NULL REFERENCES public.profiles(id),
  statut                    TEXT NOT NULL DEFAULT 'en_attente'
                              CHECK (statut IN (
                                'en_attente','confirmee','en_preparation',
                                'prete','en_livraison','livree','annulee','remboursee'
                              )),
  statut_paiement           TEXT NOT NULL DEFAULT 'non_paye'
                              CHECK (statut_paiement IN (
                                'non_paye','paye','rembourse','echec'
                              )),
  methode_paiement          TEXT NOT NULL
                              CHECK (methode_paiement IN (
                                'stripe','moncash','natcash','unibank','sogebank','especes'
                              )),
  preuve_paiement_url       TEXT,
  stripe_payment_intent_id  TEXT,
  sous_total                NUMERIC(10,2) NOT NULL,
  frais_livraison           NUMERIC(10,2) NOT NULL DEFAULT 0,
  remise                    NUMERIC(10,2) DEFAULT 0,
  total                     NUMERIC(10,2) NOT NULL,
  devise                    TEXT DEFAULT 'HTG',
  zone_livraison_id         UUID REFERENCES public.zones_livraison(id),
  adresse_livraison         JSONB NOT NULL,
  ordonnance_id             UUID REFERENCES public.ordonnances(id),
  notes_client              TEXT,
  notes_admin               TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  livree_at                 TIMESTAMPTZ
);

CREATE SEQUENCE IF NOT EXISTS commande_seq START 1;

-- ============================================================
-- ITEMS COMMANDE
-- ============================================================
CREATE TABLE public.commande_items (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  commande_id     UUID NOT NULL REFERENCES public.commandes(id) ON DELETE CASCADE,
  produit_id      UUID REFERENCES public.produits(id),
  produit_nom     TEXT NOT NULL,
  produit_image   TEXT,
  produit_dosage  TEXT,
  necessite_ordo  BOOLEAN DEFAULT FALSE,
  quantite        INTEGER NOT NULL CHECK (quantite > 0),
  prix_unitaire   NUMERIC(10,2) NOT NULL,
  prix_total      NUMERIC(10,2) NOT NULL
);

-- ============================================================
-- AVIS / REVIEWS
-- ============================================================
CREATE TABLE public.avis (
  id          UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  produit_id  UUID NOT NULL REFERENCES public.produits(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.profiles(id),
  note        INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
  commentaire TEXT,
  verifie     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(produit_id, user_id)
);

-- ============================================================
-- MESSAGES / CONTACT
-- ============================================================
CREATE TABLE public.messages (
  id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id      UUID REFERENCES public.profiles(id),
  nom          TEXT NOT NULL,
  email        TEXT NOT NULL,
  telephone    TEXT,
  sujet        TEXT,
  contenu      TEXT NOT NULL,
  est_lu       BOOLEAN DEFAULT FALSE,
  reponse_admin TEXT,
  repondu_le   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS (admin sèlman)
-- ============================================================
CREATE TABLE public.notifications (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  type          TEXT NOT NULL
                  CHECK (type IN (
                    'nouvelle_commande','nouveau_message','stock_bas',
                    'ordonnance_soumise','paiement_recu','livraison_retard'
                  )),
  titre         TEXT NOT NULL,
  corps         TEXT,
  est_lu        BOOLEAN DEFAULT FALSE,
  reference_id  UUID,
  reference_table TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PARAMETRES BOUTIK
-- ============================================================
CREATE TABLE public.parametres (
  cle    TEXT PRIMARY KEY,
  valeur TEXT,
  label  TEXT,
  groupe TEXT
);

INSERT INTO public.parametres (cle, valeur, label, groupe) VALUES
  ('nom_pharmacie',       'PharmaPlus',                       'Nom de la pharmacie',        'general'),
  ('tagline',             'Votre Santé, Notre Priorité',      'Slogan',                     'general'),
  ('telephone',           '+509 XXXX-XXXX',                   'Téléphone',                  'contact'),
  ('whatsapp',            '+509 XXXX-XXXX',                   'WhatsApp',                   'contact'),
  ('email',               'contact@pharmacieplus.ht',         'Email',                      'contact'),
  ('adresse',             'Pétion-Ville, Haïti',              'Adresse',                    'contact'),
  ('horaires',            'Lun-Sam 7h-21h | Dim 8h-18h',     'Horaires',                   'contact'),
  ('frais_livraison_def', '300',                              'Frais livraison défaut (HTG)','livraison'),
  ('livraison_gratuite_min', '5000',                          'Minimum livraison gratuite', 'livraison'),
  ('moncash_numero',      '',                                 'Numéro MonCash',             'paiement'),
  ('natcash_numero',      '',                                 'Numéro NatCash',             'paiement'),
  ('unibank_compte',      '',                                 'Compte UniBank',             'paiement'),
  ('sogebank_compte',     '',                                 'Compte SogeBank',            'paiement'),
  ('mode_maintenance',    'false',                            'Mode maintenance',           'systeme'),
  ('ordonnance_requise_strict', 'true',                       'Bloquer sans ordonnance',    'medical');
