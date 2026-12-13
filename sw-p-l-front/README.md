# Cabinet P&L — Suivi mensuel du compte de résultat (v2)

Application Next.js multi-utilisateurs avec rôles : production des
collaborateurs (contrats + missions), charges directes/indirectes, P&L final
avec corrections manuelles, dossier RH, suivi de mission, et un espace Équipe
(Commercial / RH & Talent acquisition) en auto-déclaratif.

## 1. Créer la base de données (Neon ou Supabase, gratuit)

**Neon (recommandé)** : https://neon.tech → nouveau projet → Connection
string (version "pooled" pour `DATABASE_URL`, version directe pour
`DIRECT_URL`).

**Supabase** : Project Settings → Database → Connection string → URI (même
URL pour les deux variables).

## 2. Configurer et lancer en local

```bash
cd itconsult-pnl
cp .env.example .env
# Colle tes URLs Postgres dans .env, puis génère un secret NextAuth :
# openssl rand -base64 32   -> colle le résultat dans NEXTAUTH_SECRET

npm install
npx prisma migrate dev --name init
npm run db:seed        # rôles, admin, 3 mois de données d'exemple
npm run dev
```

Ouvre http://localhost:3000 — tu seras redirigé vers `/login`.

**Comptes créés par le seed** (mot de passe : `
`, à changer) :
- `admin@cabinet.fr` — rôle Manager (accès à tout, y compris Paramètres)
- `marc@cabinet.fr` — rôle Commercial (Dashboard, Ressources, Équipe Commercial)

## 3. Rôles & permissions

Va dans **Paramètres** (connecté en Manager) pour voir la matrice
rôles × fonctionnalités. Coche/décoche une case pour ouvrir ou fermer l'accès
à une page pour un rôle. Le seed crée 4 rôles de départ (Manager, Commercial,
RH & Recrutement, Consultant) — ajoute-en d'autres depuis cet écran, aucune
migration nécessaire.

Créer un utilisateur se fait aussi depuis Paramètres → Utilisateurs. Le champ
"Lier à un collaborateur" permet à un consultant de voir sa propre fiche
Ressources.

## 4. Structure du projet

```
prisma/schema.prisma     Modèle complet : auth/rôles, Collaborator ->
                         MonthlyContract (1-2 par mois) -> MissionLine (x),
                         PnlOverride, CollaboratorEvent (RH + suivi mission),
                         TeamActivityMetric, Account/AccountMonthlyReview
prisma/seed.ts           Rôles, comptes de test, 3 mois de données

src/lib/auth.ts          Config NextAuth (Credentials + bcrypt)
src/lib/permissions.ts   requireSession / hasFeatureAccess / requireFeature
src/lib/pnl-engine.ts    MOTEUR DE CALCUL — chaque ligne peut être "resolve()"
                         via un override manuel qui se propage à tous les
                         totaux qui en dépendent
src/lib/pnl-rows.ts      Définition des lignes du P&L (un seul flux, les
                         groupes Coût direct/indirect/Résultat financier sont
                         dépliables sur place — pas de duplication)
src/lib/constants.ts     Libellés + FEATURE_KEYS (liste blanche des rôles)
src/lib/data.ts          Lecture (Server Components)
src/lib/actions.ts       Écriture (Server Actions)

src/app/login/           Page de connexion (hors du layout protégé)
src/app/(app)/           Tout le reste, protégé par (app)/layout.tsx qui
                         vérifie la session et filtre la sidebar par rôle
  page.tsx                 Dashboard
  ressources/              Liste + pivot + fiche collaborateur (3 sous-onglets :
                            Actuel / RH / Suivi mission)
  saisie/                  Production (contrats + missions imbriqués),
                            charges directes, charges indirectes
  pnl/                     P&L mensuel/annuel dans un seul onglet, accordéon
                            inline, corrections manuelles
  equipe/commercial/       Activité hebdo auto-déclarative + comptes clients
  equipe/rh/               Activité hebdo auto-déclarative RH
  parametres/              Matrice rôles & permissions + utilisateurs
```

## 5. Notes de conception importantes

- **Contrats multiples** : un collaborateur peut avoir 1 ou 2 contrats le même
  mois (ex. CDI + portage) ; chaque contrat n'a qu'un seul salaire et peut
  porter plusieurs missions (clients différents). Le CA = somme de
  `tjm × jours` sur toutes les missions.
- **Corrections manuelles du P&L** : n'importe quelle ligne de détail peut
  être corrigée à la main dans la vue mensuelle. Tous les totaux qui en
  dépendent (sous-totaux, EBITDA, EBIT, Résultat net...) recalculent
  automatiquement à partir de la valeur corrigée. La vue annuelle affiche un
  badge ambre sur les mois corrigés, avec possibilité d'annuler directement
  depuis cette vue.
- **Interco** : un contrat sans aucune mission ce mois-ci est compté comme
  "interco" (coût payé, pas de production facturée) — visible dans les KPI du
  Dashboard et de Ressources. Le plafond de jours facturables se règle par
  mission (`plafondAnnuel`, ex. 210), comparé au réglage global "jours ouvrés
  annuels" (Paramètres, modifiable).
- **Équipe — Objectifs** : chaque utilisateur ne peut modifier que sa propre
  ligne hebdomadaire ; celles des autres sont visibles en lecture seule.
- **Hypothèses de calcul** (documentées dans `pnl-engine.ts`, faciles à
  changer) : CDI = salaire fixe, PORTAGE/STT = salaire variable ; EBITDA
  avant dotations aux amortissements.

## 6. Déployer (Vercel)

```bash
npm i -g vercel
vercel
```

Ajoute dans les Environment Variables Vercel : `DATABASE_URL`, `DIRECT_URL`,
`NEXTAUTH_SECRET`, et `NEXTAUTH_URL` (l'URL de production, ex.
`https://ton-app.vercel.app`).

## 7. Prochaines étapes possibles (v3)

- Upload réel de documents (RH, suivi de mission) — actuellement un simple
  lien URL ; brancher un stockage (S3, Vercel Blob) pour un vrai upload.
- Import Excel/CSV de la production mensuelle.
- Alertes d'échéance RH (visa/AT proches de leur date de validité) sur le
  Dashboard.
- Verrouillage d'un mois clôturé (empêcher toute modification a posteriori).
