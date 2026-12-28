# Projet D605 — Stack technique

> Source : *Projet_D604_Stack_Technique.pdf* (le document d'origine porte l'intitulé « D604 »).

## 1. Objectif

Le projet s'appuiera sur une architecture web moderne, évolutive et maintenable, reposant sur des technologies reconnues pour le développement frontend, backend et la gestion des données. L'objectif est de disposer d'une solution structurée, performante et facilement déployable, tout en facilitant les évolutions futures du projet.

## 2. Technologies retenues

### Frontend — Angular 19
Angular 19 sera utilisé pour développer l'interface utilisateur. Ce framework permet de construire une application web dynamique, modulaire et maintenable, en s'appuyant sur TypeScript.

### Bibliothèque graphique — PrimeNG 19 (thème Aura)
PrimeNG 19 (licence MIT, gratuite) fournira les composants graphiques : formulaires, tableaux avancés, fenêtres de dialogue, menus et éléments de navigation. Le thème **Aura** (couleur primaire indigo, mode clair/sombre) correspond au style du prototype.

> Choix retenu à la place d'Angular Material : le prototype s'appuie sur des composants que PrimeNG fournit directement (menu latéral `p-panelmenu`, tableaux `p-table` avec sélection/tri/filtres/export CSV, `p-stepper`, `p-selectbutton`, `p-fileupload`, `p-chart`…).
>
> ⚠️ À partir de PrimeNG 22, la licence n'est plus MIT (licence Community gratuite pour les étudiants et les projets non commerciaux). Rester en v19 avec Angular 19.

#### Correspondance prototype → composants PrimeNG

| Élément du prototype | Composant PrimeNG |
|---|---|
| Menu latéral par rôle (badges, verrouillage par phase) | `p-panelmenu` (+ `p-drawer` sur mobile) |
| Cycle de vie de la campagne (7 phases) | `p-stepper` / `p-steps` |
| Listes (sujets, tuteurs, inscriptions, utilisateurs) | `p-table` |
| Statuts (Soumis, Figé, Contestée…) | `p-tag` |
| Souhaité / Uniquement / Exclu | `p-selectbutton` |
| Ajout de valeurs de critères, rang | `p-select`, `p-multiselect` |
| Capacité du tuteur (− / +) | `p-inputnumber` (boutons) |
| Avancement du positionnement | `p-progressbar` |
| Onglets (Référentiels, Étudiants et enseignants) | `p-tabs` |
| Matrice des accès, FAQ, sections repliables | `p-accordion` |
| Import CSV des enseignants | `p-fileupload` |
| Solutions simulées | `p-radiobutton` |
| Indicateurs, charge par tuteur | `p-card`, `p-chart` |
| Messages d'information / confirmations | `p-message`, `p-toast` |

### Hébergement frontend — Vercel
Vercel assurera l'hébergement et le déploiement du frontend. Son intégration avec GitHub permettra d'automatiser les déploiements à chaque évolution du code.

### Backend — Node.js, Express et TypeScript
Le backend assurera les traitements métier, l'exposition des API REST, la validation des données et les échanges entre le frontend et la base de données.

### ORM — Prisma
Prisma constituera la couche d'accès aux données. Il facilitera les interactions avec PostgreSQL, la gestion des relations entre entités et les migrations de schéma. Son intégration à TypeScript apportera typage et autocomplétion.

### Base de données — Supabase PostgreSQL
Supabase fournira l'environnement PostgreSQL destiné au stockage des données. La connexion à la base sera réalisée depuis le backend via Prisma.

### Gestion du code source — GitHub
GitHub centralisera le code source, l'historique des versions, le suivi des évolutions et le travail collaboratif. Il sera également relié aux mécanismes de déploiement.

### Intelligence artificielle — Claude (Anthropic)
Claude pourra accompagner les travaux de conception et de développement : aide à la programmation, génération de code, analyse technique et assistance à la documentation.

## 3. Architecture générale

| Couche | Technologie / rôle |
|---|---|
| Présentation | Angular 19 + PrimeNG 19 (thème Aura) — interface utilisateur |
| Hébergement frontend | Vercel — publication et déploiement de l'application |
| API et logique métier | Node.js + Express + TypeScript — API REST et traitements métier |
| Accès aux données | Prisma — requêtes, typage et migrations |
| Persistance | Supabase PostgreSQL — stockage relationnel |
| Code et collaboration | GitHub — dépôt, versions et intégration au déploiement |
| Assistance IA | Claude — assistance au développement et à la documentation |

```
[Navigateur] → Angular 19 + PrimeNG (Vercel)
                    │  HTTPS / REST
                    ▼
            Node.js + Express + TS (API)
                    │  Prisma
                    ▼
            Supabase PostgreSQL
```

## 4. Synthèse de la stack technique

| Composant | Technologie |
|---|---|
| Frontend | Angular 19 |
| Interface graphique | PrimeNG 19 (thème Aura) |
| Hébergement frontend | Vercel |
| Backend | Node.js + Express |
| Langage backend | TypeScript |
| ORM | Prisma |
| Base de données | Supabase PostgreSQL |
| Gestion du code | GitHub |
| Intelligence artificielle | Claude (Anthropic) |

## 5. Points à valider avant le démarrage

- [ ] **Hébergement du backend Express** : déploiement sur Vercel sous forme de fonctions serverless, ou hébergement Node.js indépendant. Ce choix influencera notamment la gestion des traitements longs et des connexions à PostgreSQL.
- [ ] **Connexion Prisma ↔ Supabase** : configuration à définir et à sécuriser.

## 6. Conclusion

Cette stack technique permettra de construire une application web modulaire, évolutive et maintenable. La séparation entre frontend, backend et base de données favorisera l'indépendance des composants et facilitera les évolutions fonctionnelles et techniques. Le choix de technologies largement adoptées permettra de s'appuyer sur un écosystème riche et une documentation complète.
