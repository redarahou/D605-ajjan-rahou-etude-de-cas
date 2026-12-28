# Plate-forme d'attribution des tuteurs de stage — code source

Stack (voir `docs/Developpement/D605-Ajjan-RAHOU-Stack-technique-v1.md`) :
**Angular 19 + PrimeNG 19 (thème Aura)** · **Node.js + Express + TypeScript** · **Prisma** · **Supabase PostgreSQL** · **Vercel**.

```
src/
├── frontend/   Application Angular (écrans, menu par rôle)
└── backend/    API REST Express (/api), accès aux données via Prisma
```

## Périmètre de cette itération : menu Administration (spécifications § 3.2.1)

| Écran | Route front | API |
|---|---|---|
| Utilisateurs et rôles | `/admin/utilisateurs` | `GET/POST/PATCH /api/admin/utilisateurs` |
| Import des enseignants (assistant 4 étapes) | `/admin/import-enseignants` et `/pilotage/import-enseignants` | `POST /api/admin/enseignants/import/verification`, `POST /api/admin/enseignants/import` |
| Formations et référents | `/admin/formations` | `/api/admin/formations`, `/niveaux`, `/referents` |
| Journal d'audit | `/admin/journal-audit` | `GET /api/admin/audit` |
| Paramètres | `/admin/parametres` | — (Supabase Auth) |

## Itération 2 : comptes, inscription et formations (spécifications § 1.3 et § 2.3)

| Écran | Route front | API |
|---|---|---|
| Demander une inscription (public, sans compte) | `/inscription` | `GET /api/public/formations`, `POST /api/public/inscriptions` |
| Demandes d'inscription (référent) | `/referent/demandes` | `GET /api/referent/demandes`, `POST …/:id/accepter`, `POST …/:id/refuser` |
| Étudiants de ma formation (référent) | `/referent/etudiants` | `GET /api/referent/etudiants`, `PATCH /api/referent/etudiants/:id` |
| Historique des décisions (référent) | `/referent/historique` | `GET /api/referent/demandes?statut=traitees` |
| Mon compte (tous) | `/mon-compte` | `GET/PATCH /api/me` (mot de passe : Supabase Auth) |

Règles appliquées : une seule demande en attente par e-mail, numéro étudiant unique, pas de demande si un compte
existe déjà ; seul un référent actif de la formation traite la demande (contrôle API + trigger) ; motif obligatoire
en cas de refus ; à l'acceptation, compte Supabase créé par invitation, profil étudiant (formation du niveau demandé,
dernier niveau vide) et rôle ÉTUDIANT ; le dernier niveau est ensuite calculé par trigger, jamais saisi.
Limite connue : l'e-mail informant l'étudiant d'un refus n'est pas encore envoyé (pas de service d'e-mail transactionnel).

Socle commun : connexion (Supabase Auth), définition du mot de passe depuis l'e-mail d'invitation,
menu latéral `p-panelmenu` filtré par rôle, accueil. Les écrans des autres rôles mènent à une page « à venir ».

## Démarrage en local

```bash
# API
cd src/backend
cp config/.env.development.example config/.env.development   # renseigner le mot de passe de la base et SUPABASE_SERVICE_ROLE_KEY
npm install
npm run prisma:generate
npm run dev                 # http://localhost:3000/api

# Front
cd src/frontend
npm install
npm start                   # http://localhost:4200
```

Premier administrateur : créer le compte dans Supabase (Authentication > Users), puis
`insert into public.utilisateur_role (id_utilisateur, id_role) select id, 1 from auth.users where email = '…';`

## Règles importantes

- **La base est gérée par les scripts SQL** (`docs/Developpement/database/`) : tables, contraintes, triggers, RLS.
  **Ne jamais lancer `prisma migrate`.** Pour mettre à jour le schéma Prisma : `npx prisma db pull`.
- Prisma se connecte avec un rôle qui contourne la RLS : chaque route vérifie le rôle (`exigerRole`) et les
  écritures passent par `enTantQue()` pour que `auth.uid()` alimente le journal d'audit.
- La clé `service_role` reste côté API (variables d'environnement Vercel). Le front n'utilise que la clé publishable.
- Les comptes sont créés par invitation Supabase (`inviteUserByEmail`) ; le trigger `tr_auth_creer_profil`
  crée la ligne `utilisateur`. Désactiver un compte bloque aussi la connexion côté Supabase Auth.

## Déploiement Vercel

Un seul projet Vercel (`d605.tuteur.stage`), dossier racine = racine du dépôt (voir `/vercel.json`) :
- le front Angular est construit dans `src/frontend/dist/tuteurs-stage/browser` ;
- l'API Express est servie par la fonction serverless `/api/index.ts` (même domaine : `apiUrl = '/api'`, pas de CORS).

Les variables de connexion viennent de l'intégration Supabase de Vercel (`DB_CNX_D605_…`) : aucune clé à saisir.
`main` → Production ; `develop` et les branches `feature/*` → Preview.
