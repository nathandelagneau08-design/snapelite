# SnapElite — Ajoute le luxe. Garde le réel.

Service de retouche photo ultra-réaliste : l'utilisateur importe sa photo et écrit ce qu'il veut
(« Ajoute une Rolex Daytona à mon poignet droit », « Remplace la voiture grise par une Lamborghini SVJ »).
Seule la zone concernée est retouchée, le reste reste sa photo d'origine, à son format et sa résolution.

Le nom, l'accroche et la navigation se changent dans `src/lib/brand.ts`.

## Fonctionnement commercial

- Connexion avec GitHub (Supabase Auth), sans mot de passe.
- **Pas d'essai gratuit** (`FREE_PREVIEWS = 0` dans `src/lib/plans.ts`) : sans abonnement, aucune génération n'est lancée, l'utilisateur voit l'animation puis le paywall.
- Le téléchargement en pleine qualité demande un abonnement mensuel (Stripe) : **Essentiel** 4,99 € (10 retouches)
  ou **Pro** 14,99 € (40 retouches). Prix, quotas et nombre d'essais : `src/lib/plans.ts`.
- La version haute résolution reste sur le serveur (Supabase Storage, bucket privé) et n'est servie qu'aux abonnés.
- Suppression de compte en un clic (RGPD) : abonnement résilié, photos et données effacées.

## Pages

| Adresse | Accès | Contenu |
|---|---|---|
| `/` | public | Landing |
| `/connexion` | public | « Continuer avec GitHub » |
| `/studio` | connecté | Outil de retouche, paywall au téléchargement |
| `/mentions-legales`, `/cgv`, `/confidentialite` | public | Pages légales (à compléter : `src/lib/legal.ts`) |

## Installation locale

```bash
npm install
cp .env.example .env.local   # puis renseigne les variables (tableau ci-dessous)
npm run dev
```

### Variables d'environnement

| Variable | Où la trouver | Remarque |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Facturation obligatoire sur le projet Google de la clé |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API | Publiques par conception |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys (`sb_secret_…`) | **Serveur uniquement**, jamais `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe → Développeurs → Clés API (clé « publiable ») | `pk_test_…` en test. Active le paiement directement dans le site ; sans elle, redirection vers la page Stripe |
| `STRIPE_SECRET_KEY` | Stripe → Développeurs → Clés API | `sk_test_…` en test, `sk_live_…` en réel |
| `STRIPE_PRICE_BASIC`, `STRIPE_PRICE_PRO` | Stripe → Catalogue de produits → prix (`price_…`) | Mensuels, en EUR |
| `STRIPE_WEBHOOK_SECRET` | `stripe listen` (local) ou l'endpoint webhook (production) | `whsec_…` |
| `NEXT_PUBLIC_SITE_URL` | — | Adresse publique, ex. `https://snapelite.com` |
| `FLUX_API_KEY`, `IMAGE_PROVIDER` | https://api.bfl.ai | Facultatif : moteur alternatif |

Les clés Gemini, Stripe et Supabase « secret » restent côté serveur : le navigateur ne les voit jamais.

### Mise en place de la base (une fois)

1. Supabase → SQL Editor → colle le contenu de `supabase/schema.sql` → Run (rejouable sans danger).
2. Supabase → Authentication → Providers → GitHub : Client ID et Secret d'une OAuth App GitHub dont le
   callback est `https://<projet>.supabase.co/auth/v1/callback`.
3. Supabase → Authentication → URL Configuration : Site URL et Redirect URL `<site>/auth/callback`.

Le bucket d'images (`generations`, privé) est créé automatiquement au premier usage.

### Tester les paiements en local

```bash
stripe login
stripe listen --events checkout.session.completed,invoice.paid,customer.subscription.updated,customer.subscription.deleted --forward-to localhost:3200/api/stripe/webhook
```

Copie le `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET`. Carte de test : `4242 4242 4242 4242`, date future, CVC quelconque.
Le site et `stripe listen` doivent tourner en même temps.

## Checklist de mise en ligne

1. **Textes légaux** : renseigne `src/lib/legal.ts` (éditeur, adresse, SIRET, TVA, e-mail, hébergeur, date).
   Fais relire les CGV et la politique de confidentialité par un professionnel : ce sont des modèles.
2. **Hébergement** (ex. Vercel) : importe le projet, renseigne toutes les variables, `NEXT_PUBLIC_SITE_URL` = ton domaine.
   La génération dure ~40 s (2 appels Gemini) : `maxDuration = 180` est déjà déclaré sur `/api/edit` ; vérifie que ton forfait l'autorise.
3. **Domaine** : branche-le, HTTPS automatique.
4. **GitHub OAuth App** : crée-en une pour la production (Homepage = ton domaine, callback = celui de Supabase)
   et mets ses identifiants dans Supabase.
5. **Supabase** : Site URL = ton domaine, Redirect URL = `https://ton-domaine/auth/callback`.
6. **Stripe en réel** (compte activé) : recrée les deux produits en mode réel, copie les `price_…` live,
   mets la clé `sk_live_…`, crée l'endpoint webhook `https://ton-domaine/api/stripe/webhook` avec les 4 évènements
   (`checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`)
   et copie son `whsec_…`. Active le portail client (Paramètres → Billing → Portail client) en mode réel.
7. **Budget Gemini** : active une alerte de budget sur le projet Google Cloud.
8. **Test final en réel** avec un vrai paiement de 4,99 €, puis résiliation et remboursement depuis Stripe.

## Comment le réalisme est obtenu

1. **Préparation** (`src/lib/image.ts`) : orientation EXIF, ratio supporté le plus proche pour le modèle.
2. **Analyse** (`src/lib/prompt.ts`) : un modèle de vision réécrit la demande en instruction précise (référence exacte,
   emplacement, taille réelle, lumière, grain), avec une clause « ne rien toucher d'autre ».
3. **Génération** (`src/lib/providers/gemini.ts`) : édition au bon ratio, résolution adaptée à la photo.
4. **Réinjection** (`src/lib/composite.ts`) : la zone réellement modifiée est isolée (masque nettoyé, bords adoucis) puis collée
   dans la photo d'origine en pleine résolution, tons alignés, grain capteur ré-injecté.
5. **Sortie** : JPEG au format exact de l'original, stocké en privé ; aperçu basse résolution renvoyé aux non-abonnés.

## Structure

```
src/
  app/
    page.tsx, connexion/, studio/      → landing, connexion, studio
    mentions-legales/, cgv/, confidentialite/
    api/edit                           → génération (session, quota, stockage)
    api/billing/{status,checkout,portal}
    api/stripe/webhook                 → active / renouvelle / arrête les abonnements
    api/generations/[id]/file          → image complète, abonnés seulement
    api/account                        → suppression du compte
    auth/callback                      → retour de GitHub
  components/                          → Studio, Paywall, Gallery, UserMenu, landing/, ui/
  lib/
    plans.ts, billing.ts, stripe.ts    → offres, quotas, Stripe
    storage.ts                         → Supabase Storage (images privées)
    supabase/                          → clients navigateur, serveur, admin
    pipeline.ts, composite.ts, …       → retouche
    legal.ts, brand.ts, site.ts        → textes légaux, marque, adresse du site
  proxy.ts                             → rafraîchit la session, protège /studio
supabase/schema.sql                    → tables, sécurité (RLS), fonctions
```

## Limites connues

- Le modèle peut refuser certaines demandes ; un message clair est alors affiché.
- Un objet très petit dans le cadre est rendu à sa taille réelle, donc petit.
- Les HEIC ne sont lisibles que si `sharp` les supporte ; sinon, exporter en JPG.
- Pas encore de limite de débit par utilisateur ni de suppression automatique des anciennes photos.
