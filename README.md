# PharmaPlus — E-Commerce Pharmacy (Haiti)

Pharmacie en ligne complète pour Haïti avec paiement local (MonCash, NatCash, UniBank, SogeBank), Stripe, gestion d'ordonnances et panel admin.

## Stack technique

- **Frontend** : HTML5, CSS3, Vanilla JavaScript (modules)
- **Backend** : Supabase (PostgreSQL, Auth, Storage, Edge Functions, Realtime)
- **Paiement** : Stripe + MonCash, NatCash, UniBank, SogeBank, Espèces
- **Fonts** : Inter (body), Poppins (headings)
- **Charts** : Chart.js (admin dashboard)
- **Déploiement** : Netlify / Vercel (static hosting)

## Structure du projet

```
Pharmacie/
├── index.html                # Page d'accueil
├── boutique.html             # Catalogue produits
├── produit.html              # Détail produit
├── panier.html               # Panier
├── commande.html             # Checkout (3 étapes)
├── confirmation.html         # Confirmation commande
├── ordonnance.html           # Upload ordonnance
├── login.html                # Connexion
├── register.html             # Inscription
├── profil.html               # Profil utilisateur + commandes
├── contact.html              # Page contact
├── 404.html                  # Page 404
├── netlify.toml              # Config Netlify
│
├── admin/                    # Panel admin
│   ├── index.html            # Dashboard
│   ├── produits.html         # Liste produits
│   ├── produit-form.html     # Ajouter/modifier produit
│   ├── commandes.html        # Liste commandes
│   ├── commande-detail.html  # Détail commande
│   ├── ordonnances.html      # Gestion ordonnances
│   ├── livraisons.html       # Suivi livraisons
│   ├── messages.html         # Messages contact
│   ├── statistiques.html     # Stats avancées
│   └── parametres.html       # Paramètres site
│
├── css/
│   ├── variables.css         # Design tokens
│   ├── reset.css             # CSS reset
│   ├── global.css            # Styles globaux
│   ├── components.css        # Composants réutilisables
│   ├── animations.css        # Animations & transitions
│   ├── navbar.css            # Navigation desktop
│   ├── mobile-nav.css        # Navigation mobile
│   ├── hero.css              # Section hero
│   ├── boutique.css          # Page boutique
│   ├── produit.css           # Détail produit
│   ├── panier.css            # Panier
│   ├── commande.css          # Checkout
│   ├── auth.css              # Login/Register
│   ├── profil.css            # Profil
│   ├── ordonnance.css        # Ordonnance
│   ├── contact.css           # Contact
│   └── admin.css             # Panel admin
│
├── js/
│   ├── config.js             # Configuration (Supabase, Stripe, etc.)
│   ├── supabase-client.js    # Client Supabase
│   ├── auth.js               # Authentification
│   ├── utils.js              # Utilitaires (format, toast, cart, etc.)
│   ├── navbar.js             # Navigation
│   ├── home.js               # Page accueil
│   ├── boutique.js           # Boutique (filtres, tri, pagination)
│   ├── produit.js            # Détail produit + avis
│   ├── panier.js             # Panier
│   ├── commande.js           # Checkout
│   ├── livraison.js          # Zones livraison
│   ├── stripe.js             # Paiement Stripe
│   ├── paiements-locaux.js   # Paiements haïtiens
│   ├── ordonnance.js         # Upload ordonnance
│   ├── profil.js             # Profil + commandes
│   ├── contact.js            # Formulaire contact
│   ├── notifications.js      # Notifications realtime
│   └── admin/
│       ├── admin-auth.js     # Auth guard admin
│       ├── dashboard.js      # Dashboard + charts
│       ├── produits.js       # CRUD produits
│       ├── produit-form.js   # Formulaire produit
│       ├── commandes.js      # Liste commandes
│       ├── commande-detail.js# Détail commande
│       ├── ordonnances.js    # Gestion ordonnances
│       ├── livraisons.js     # Suivi livraisons
│       ├── messages.js       # Messages contact
│       ├── statistiques.js   # Stats avancées
│       └── parametres.js     # Paramètres
│
└── sql/
    ├── 01_extensions.sql     # Extensions PostgreSQL
    ├── 02_schema.sql         # Tables & schéma
    ├── 03_functions_triggers.sql # Fonctions & triggers
    ├── 04_rls_policies.sql   # Row Level Security
    ├── 05_seed_data.sql      # Données de test
    └── 06_add_admin.sql      # Ajouter admin
```

## Installation

### 1. Supabase

1. Créez un projet sur [supabase.com](https://supabase.com)
2. Exécutez les fichiers SQL dans l'ordre :
   - `sql/01_extensions.sql`
   - `sql/02_schema.sql`
   - `sql/03_functions_triggers.sql`
   - `sql/04_rls_policies.sql`
   - `sql/05_seed_data.sql`
3. Créez un compte admin via l'interface Auth de Supabase
4. Exécutez `sql/06_add_admin.sql` (remplacez l'email)

### 2. Storage Buckets

Créez les buckets suivants dans Supabase Storage :
- `produit-images` (public)
- `ordonnances` (private)
- `payment-proofs` (private)

### 3. Configuration

Modifiez `js/config.js` avec vos clés :
```js
const CONFIG = {
  SUPABASE_URL: 'https://YOUR_PROJECT.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR_ANON_KEY',
  STRIPE_PUBLIC_KEY: 'pk_live_YOUR_KEY',
  // ...
};
```

### 4. Stripe (optionnel)

Pour le paiement par carte :
1. Créez un compte [Stripe](https://stripe.com)
2. Configurez une Edge Function Supabase `create-payment-intent`
3. Ajoutez votre clé publique dans `config.js`

### 5. Déploiement

**Netlify :**
```bash
# Glissez le dossier dans netlify.com/drop
# ou utilisez Netlify CLI
netlify deploy --prod
```

**Vercel :**
```bash
vercel --prod
```

## Fonctionnalités

### Frontend
- Catalogue produits avec recherche, filtres et tri
- Détail produit avec galerie, avis et produits similaires
- Panier persistant (localStorage)
- Checkout en 3 étapes (livraison, paiement, résumé)
- Upload d'ordonnance avec vérification
- Profil utilisateur et historique commandes
- Design responsive mobile-first
- Toast notifications et skeleton loading

### Paiements
- **Stripe** : Carte bancaire sécurisée
- **MonCash** : Mobile money Digicel
- **NatCash** : Mobile money Natcom
- **UniBank** : Virement bancaire
- **SogeBank** : Virement bancaire
- **Espèces** : Paiement à la livraison

### Admin
- Dashboard avec KPIs et graphiques
- Gestion complète des produits (CRUD, images, tags)
- Gestion des commandes avec mise à jour de statut
- Vérification des ordonnances (approuver/rejeter)
- Suivi des livraisons par zone
- Messagerie client
- Statistiques avancées
- Paramètres de configuration (paiements, zones)
- Export CSV des commandes
- Notifications en temps réel (Supabase Realtime)

## Sécurité

- Row Level Security (RLS) sur toutes les tables
- Auth guard admin sur toutes les pages admin
- Sessions persistantes via Supabase Auth
- Validation côté client et côté serveur
- Pas de clés secrètes exposées côté frontend

## Licence

Projet privé — Tous droits réservés.
