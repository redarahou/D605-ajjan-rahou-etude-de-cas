const fs = require('fs');
const D = require('docx');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, ImageRun, PageBreak, LevelFormat, BorderStyle, Footer, PageNumber, TableOfContents } = D;

const BLEU = '1F3A5F', W = 9360; // largeur utile Letter, marges 1,25 in ≈ 9360 DXA pour 1 in
const t = (s, o = {}) => new TextRun({ text: s, ...o });
const rich = (s, o = {}) => { // **gras**
  const out = []; s.split(/(\*\*[^*]+\*\*)/).forEach(x => { if (!x) return; out.push(x.startsWith('**') ? t(x.slice(2, -2), { bold: true, ...o }) : t(x, o)); }); return out;
};
const P = (s, o = {}) => new Paragraph({ children: rich(s), spacing: { after: 120 }, ...o });
const HEADS = []; const PAGES = fs.existsSync('pages.json') ? JSON.parse(fs.readFileSync('pages.json')) : {};
const H1 = s => { HEADS.push([1, s]); return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [t(s)] }); };
const H2 = s => { HEADS.push([2, s]); return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)] }); };
const B = s => new Paragraph({ numbering: { reference: 'puces', level: 0 }, children: rich(s), spacing: { after: 60 } });
const N = (s, ref = 'num') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: rich(s), spacing: { after: 60 } });
const bord = { style: BorderStyle.SINGLE, size: 4, color: 'BFC7D5' };
const borders = { top: bord, bottom: bord, left: bord, right: bord };
function table(head, rows, widths) {
  const tot = widths.reduce((a, b) => a + b, 0);
  const cell = (txt, i, h) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA }, borders,
    shading: h ? { type: ShadingType.CLEAR, fill: BLEU, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(txt).split('\n').map(l => new Paragraph({ children: rich(l, h ? { bold: true, color: 'FFFFFF' } : {}) }))
  });
  return new Table({ width: { size: tot, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, i, true)) }), ...rows.map(r => new TableRow({ children: r.map((c, i) => cell(c, i, false)) }))] });
}
const sp = () => new Paragraph({ children: [], spacing: { after: 60 } });
function img(f, w, h, leg) {
  return [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: fs.readFileSync(f), transformation: { width: w, height: h } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [t(leg, { italics: true, size: 18, color: '475569' })] })];
}

const c = [];
// ---------- Page de garde
c.push(new Paragraph({ spacing: { before: 2400 }, alignment: AlignmentType.LEFT, children: [t('Choix techniques et plan de présentation', { bold: true, size: 52, color: BLEU })] }));
c.push(new Paragraph({ spacing: { after: 400 }, children: [t("Plate-forme d'attribution des tuteurs de stage", { size: 32, color: '334155' })] }));
[['Module D605 – Étude de cas – Sujet 1318'], ['Master 2'], ['Version 2.0 – 1er janvier 2027'], ['Statut : mise à jour selon la réalisation (spécifications v6, application 0.1.0)'], ['Par : Issam AJJAN & Mohamed Reda RAHOU']]
  .forEach(([s]) => c.push(new Paragraph({ spacing: { after: 80 }, children: [t(s, { size: 24 })] })));
c.push(new Paragraph({ spacing: { before: 600 }, children: [t('Historique des versions', { bold: true, color: BLEU, size: 24 })] }));
c.push(table(['Version', 'Date', 'Objet'], [
  ['1.1', '19/10/2026', 'Version initiale : stack Node.js + Express + EJS + MySQL (XAMPP), algorithme glouton, plan de présentation'],
  ['2.0', '01/01/2027', "Mise à jour selon la réalisation : Angular 19 + PrimeNG, API Express en TypeScript avec Prisma, Supabase (PostgreSQL + Auth), flot à coût minimal, notifications et PWA, hébergement Vercel ou serveur Tomcat + service Windows ; plan de présentation et livrables actualisés"],
], [1100, 1400, 6860]));
c.push(new Paragraph({ children: [new PageBreak()] }));
c.push(new Paragraph({ children: [t('Sommaire', { bold: true, size: 32, color: BLEU })] }));
const TOC_AT = c.length;
c.push(new Paragraph({ children: [new PageBreak()] }));

// ---------- 0. Évolutions
c.push(H1('0. Évolutions depuis la version 1.1'));
c.push(P("La version 1.1 présentait le stack envisagé au démarrage. La réalisation a conduit à faire évoluer plusieurs choix, pour répondre aux exigences des spécifications (temps réel, application mobile, notifications, délégations, sécurité des données) et pour permettre une démonstration à distance sans serveur à administrer."));
c.push(table(['Élément', 'Version 1.1 (prévu)', 'Version 2.0 (réalisé)', 'Raison'], [
  ['Pages', 'EJS + Bootstrap, rendu serveur', 'Angular 19 + PrimeNG 19 (application monopage, PWA)', 'écrans riches (grilles, filtres, formulaires dynamiques), affichage mobile, mises à jour en temps réel'],
  ['Serveur', 'Node.js + Express (JavaScript)', 'Node.js 22 + Express 4 en **TypeScript**', 'typage partagé, détection des erreurs à la compilation'],
  ['Base de données', 'MySQL (XAMPP), phpMyAdmin', '**PostgreSQL managé Supabase**, 24 migrations SQL', 'accès distant pour le jury, sécurité au niveau des lignes (RLS), déclencheurs, temps réel'],
  ['Accès aux données', 'mysql2, requêtes préparées', '**Prisma 6** (requêtes typées, transactions)', 'requêtes sûres et typées, transactions pour les étapes critiques'],
  ['Authentification', 'bcrypt + express-session', '**Supabase Auth** (jetons JWT), rôles vérifiés par l\'API', 'invitations et réinitialisation par e-mail, aucun mot de passe stocké par l\'application'],
  ['Algorithme', 'score + tri glouton + échanges locaux', '**flot à coût minimal** (TypeScript, sans solveur externe)', 'optimum garanti : maximum de sujets affectés, meilleur score, équilibre de charge'],
  ['Notifications', 'non prévues', 'notifications dans l\'application, e-mails (SMTP), **Web Push**, rappels planifiés', 'exigences de suivi des spécifications (§ 4.10)'],
  ['Hébergement', 'local (XAMPP)', '**Vercel** (préproduction et production) ou **serveur de l\'établissement** (Tomcat 10.1 + service Windows)', 'démonstration à distance ; installation possible sur site'],
], [1500, 2000, 2860, 3000]));

// ---------- 1. Stack
c.push(H1('1. Stack retenu'));
c.push(table(['Couche', 'Technologie', 'Rôle'], [
  ['Interface (front)', 'Angular 19 (composants autonomes, signals), PrimeNG 19, PrimeIcons', 'espaces par rôle, grilles, formulaires, affichage ordinateur et mobile'],
  ['Application installable', 'PWA : manifeste, service worker, Web Push', 'installation sur ordinateur et téléphone, notifications push'],
  ['Serveur et logique métier', 'Node.js 22 LTS + Express 4 en TypeScript', 'routes REST par espace, règles de gestion, sécurité'],
  ['Validation', 'zod', 'contrôle des données reçues par l\'API'],
  ['Accès aux données', 'Prisma 6', 'requêtes typées, transactions'],
  ['Base de données', 'PostgreSQL managé (Supabase)', 'stockage relationnel, contraintes, RLS, déclencheurs, temps réel'],
  ['Authentification', 'Supabase Auth (JWT) + supabase-js', 'connexion, invitations, réinitialisation, jetons'],
  ['Algorithme', 'service TypeScript : filtrage, score pondéré, flot à coût minimal', 'proposition d\'affectation optimale'],
  ['E-mails et push', 'Nodemailer (SMTP paramétrable), web-push (VAPID)', 'invitations, décisions, rappels, notifications sur l\'appareil'],
  ['Tâches planifiées', 'crons Vercel ou Planificateur de tâches Windows', 'clôtures automatiques, rappels quotidiens'],
  ['Hébergement', 'Vercel ; ou Apache Tomcat 10.1 (front) + service Windows NSSM (API)', 'préproduction, production, installation sur site'],
  ['Modélisation', 'draw.io, Graphviz, SVG', 'cas d\'utilisation, cycles de vie, schémas d\'architecture'],
  ['Versionnage', 'Git + GitHub (branches feature, develop, main)', 'historique, revue, déploiement continu'],
], [2200, 3700, 3460]));
c.push(sp());
c.push(...img('stack.png', 600, 336, 'Figure 1 – Architecture applicative en couches'));

// ---------- 2. Pourquoi
c.push(H1('2. Pourquoi ce stack'));
[
  '**Un seul langage, typé** : TypeScript sert au front, à l\'API et à l\'algorithme ; les erreurs de typage sont détectées avant l\'exécution.',
  '**Coût nul** : toutes les briques sont open source ou utilisées dans les offres gratuites (Supabase, Vercel).',
  '**Accès distant** : le jury et les utilisateurs de test accèdent à l\'application par une simple adresse web, sans installation.',
  '**Sécurité déléguée à des briques éprouvées** : Supabase Auth gère mots de passe, invitations et jetons ; l\'application ne stocke aucun mot de passe.',
  '**Intégrité des données** : PostgreSQL assure clés étrangères, unicités, transactions, règles de sécurité au niveau des lignes et déclencheurs (notifications, journal).',
  '**Expérience utilisateur** : Angular et PrimeNG permettent des écrans riches, un affichage mobile et des mises à jour en temps réel.',
  '**Portabilité** : le front est un ensemble de fichiers statiques (Vercel, Tomcat, tout serveur web) ; l\'API est une application Node.js autonome à serveur intégré (port 3000 par défaut, configurable).',
  '**Évolutivité** : le service d\'affectation est isolé ; ses règles (critères, poids) sont paramétrables sans modifier le code.',
].forEach(s => c.push(B(s)));

c.push(H2('2.1 Comparaison avec des alternatives de stack'));
c.push(table(['Critère', 'Angular + Express + Supabase (retenu)', 'Node.js + EJS + MySQL (v1.1)', 'Next.js + Supabase'], [
  ['Langages', '1 (TypeScript)', '1 (JavaScript)', '1 (TypeScript)'],
  ['Écrans riches et mobile', 'Très bien (PrimeNG, PWA)', 'Limité (rendu serveur)', 'Très bien'],
  ['Séparation front / API', 'Nette (API REST réutilisable)', 'Faible', 'Moyenne (API intégrée)'],
  ['Authentification', 'Supabase Auth (JWT)', 'À développer (sessions, bcrypt)', 'Supabase Auth'],
  ['Accès distant', 'Oui (Vercel, Supabase)', 'Non (local XAMPP)', 'Oui'],
  ['Installation sur site', 'Oui (Tomcat + service Windows)', 'Oui', 'Plus complexe (serveur Node obligatoire pour le front)'],
  ['Dépendance à un service externe', 'Supabase (PostgreSQL standard, exportable)', 'Aucune', 'Supabase + Vercel'],
  ['Adéquation au projet', '**Très bonne**', 'Bonne pour un prototype', 'Bonne'],
], [2100, 2560, 2300, 2400]));
c.push(P('**Décision** : Angular + Express + Supabase offre le meilleur compromis entre richesse des écrans, séparation claire des responsabilités, sécurité et possibilité de démonstration à distance, tout en restant installable sur un serveur de l\'établissement.', { spacing: { before: 160, after: 120 } }));

c.push(H2('2.2 Comparaison des approches d\'algorithme'));
c.push(table(['Approche', 'Avantage', 'Limite', 'Décision'], [
  ['Premier arrivé, premier servi', 'Très simple', 'Injuste, dépend de la rapidité de réponse', 'Écartée'],
  ['Score + tri glouton + échanges locaux', 'Simple, rapide', 'Pas d\'optimum garanti', 'Retenue en v1.1, remplacée'],
  ['**Flot à coût minimal**', 'Optimum global : maximum de sujets affectés, puis meilleur score, puis équilibre de charge ; capacités respectées', 'Modélisation plus technique (réalisée en TypeScript, sans dépendance)', '**Retenue (v2.0)**'],
  ['Programmation linéaire (OR-Tools)', 'Très expressive', 'Dépendance externe lourde', 'Non nécessaire'],
  ['Affectation manuelle seule', 'Contrôle total', 'Longue, peu équitable', 'Conservée comme ajustement (dérogations tracées)'],
], [2300, 2700, 2360, 2000]));
c.push(P('Le score d\'un couple sujet / tuteur est la somme, pour chaque critère actif, du poids du critère multiplié par le coefficient du choix satisfait : 1er choix 100 %, 2e 70 %, 3e 40 %, souhaité sans rang 30 %, « Uniquement » 100 %, correspondance par le domaine parent × 85 %. Les valeurs « Exclu », « Uniquement » et la disponibilité filtrent les couples avant le calcul ; seuls les positionnements validés sont pris en compte.', { spacing: { before: 160, after: 120 } }));

// ---------- 3. Open source / managé
c.push(H1('3. Comparatif open source et options gratuites managées'));
c.push(table(['Besoin', 'Option open source', 'Choix pour ce projet'], [
  ['Serveur d\'application', 'Node.js + Express', 'Node.js 22 + Express (TypeScript)'],
  ['Interface', 'Angular, React, Vue', 'Angular 19 + PrimeNG 19'],
  ['Base de données', 'PostgreSQL, MySQL, MariaDB', 'PostgreSQL managé par Supabase'],
  ['Administration de la base', 'pgAdmin, Adminer', 'tableau de bord Supabase (SQL Editor)'],
  ['Authentification', 'Keycloak, Supabase Auth (open source)', 'Supabase Auth'],
  ['Algorithme', 'OR-Tools, implémentation maison', 'service TypeScript (flot à coût minimal)'],
  ['E-mails', 'Nodemailer + serveur SMTP', 'Nodemailer, SMTP configurable par l\'administrateur'],
  ['Notifications push', 'web-push (VAPID)', 'web-push'],
  ['Hébergement du front', 'Apache Tomcat, nginx, Caddy', 'Vercel ; Tomcat 10.1 sur site'],
  ['Hébergement de l\'API', 'Node.js + NSSM / systemd', 'Vercel (fonction serverless) ; service Windows (NSSM) sur site'],
  ['Versionnage et déploiement continu', 'Git, GitHub Actions', 'GitHub + déploiements automatiques Vercel par branche'],
], [2400, 3200, 3760]));
c.push(P('Les offres gratuites managées évoluent (quotas, mise en veille des projets inactifs, limites d\'envoi d\'e-mails) : un serveur SMTP est configuré pour les envois en production, et l\'installation sur site est documentée pour ne pas dépendre de Vercel.', { spacing: { before: 160, after: 120 } }));

c.push(H2('3.1 Environnements et déploiement'));
c.push(table(['Environnement', 'Front', 'API', 'Base', 'Branche'], [
  ['Développement (poste)', 'ng serve, port 4200', 'tsx watch, port 3000', 'projet Supabase de développement', 'feature/*'],
  ['Préproduction', 'Vercel (aperçu)', 'Vercel (fonction serverless)', 'Supabase', 'develop'],
  ['Production', 'Vercel', 'Vercel + crons', 'Supabase', 'main'],
  ['Serveur de l\'établissement', 'Apache Tomcat 10.1 (webapps\\ROOT + config.json)', 'service Windows TuteursAPI (NSSM), port 3000 configurable', 'Supabase', 'livrable versionné'],
], [1900, 2200, 2300, 1660, 1300]));
c.push(sp());
c.push(...img('architecture-deploiement.png', 600, 456, 'Figure 2 – Déploiement sur un serveur de l\'établissement (binaires, Tomcat, service Windows, configuration)'));
c.push(P('La configuration est externalisée : le front lit **config.json** (valeurs publiques : adresse de l\'API, URL Supabase, clé publique) ; l\'API lit **api.env** (secrets : connexion à la base, clé service_role, adresse du front). Les guides d\'installation (manuel et par scripts) détaillent chaque étape.'));

c.push(H2('3.2 Sécurité et données personnelles'));
[
  '**Authentification** par Supabase Auth ; l\'API vérifie chaque jeton puis les rôles de l\'utilisateur avant tout accès (401 si jeton invalide, 403 si rôle absent).',
  '**Secrets côté serveur uniquement** : la clé service_role et le mot de passe de la base ne quittent jamais l\'API ; le mot de passe SMTP est stocké chiffré.',
  '**Sécurité au niveau des lignes (RLS)** dans PostgreSQL et requêtes exécutées au nom de l\'utilisateur pour la traçabilité.',
  '**Protection HTTP** : helmet, CORS limité à l\'adresse du front, validation des entrées (zod).',
  '**Équité et confidentialité** : les tuteurs ne voient pas les sujets avant le calcul ; les étudiants ne voient leur tuteur qu\'après la validation finale.',
  '**Journal d\'audit** de toutes les actions sensibles (changements de statut, affectations manuelles, dérogations, délégations, décisions des référents).',
].forEach(s => c.push(B(s)));
c.push(sp());
c.push(...img('sequence-jeton.png', 580, 452, 'Figure 3 – Authentification Supabase et gestion du jeton'));

// ---------- 4. Présentation
c.push(H1('4. Présentation : ordre détaillé'));
c.push(P('Durée cible : 12 à 15 minutes, dont 3 à 4 minutes de démonstration.'));
c.push(table(['N°', 'Titre du slide', 'Contenu à préparer', 'Visuel'], [
  ['1', 'Titre et contexte', 'Sujet D605-1318, équipe, problème en une phrase', 'Titre + schéma étudiant – sujet – tuteur'],
  ['2', 'Problème et enjeux', 'Gestion manuelle, préférences difficiles à concilier, manque de traçabilité', 'Avant / après'],
  ['3', 'Objectifs', 'Objectifs O1 à O5', 'Cinq cartes'],
  ['4', 'Acteurs et périmètre', 'Administrateur, responsable de stage, tuteur, référent, étudiant ; délégataire', 'Diagramme de cas d\'utilisation'],
  ['5', 'Parcours métier', 'Inscription, positionnement, soumission, calcul, validation des tuteurs, validation finale', 'Cycle de vie d\'une campagne (statuts 0 à 7)'],
  ['6', 'Règles de gestion clés', 'Préférences (Souhaité, Uniquement, Exclu, rang), capacités, dérogations, délégations', 'Tableau synthétique'],
  ['7', 'Architecture', 'Trois couches : Angular, API Express, Supabase', 'Figure 1'],
  ['8', 'Modèle de données', 'Entités principales et règles d\'intégrité', 'Vue globale du modèle'],
  ['9', 'Moteur d\'affectation', 'Filtrage, score pondéré, flot à coût minimal, exemple chiffré', 'Écran Affectation et calcul'],
  ['10', 'Notifications', 'Notifications, e-mails, Web Push, rappels planifiés', 'Écran Mon compte'],
  ['11', 'Choix techniques', 'Stack et justification, évolution depuis la v1.1', 'Tableau comparatif'],
  ['12', 'Sécurité, RGPD, risques', 'JWT, rôles, RLS, secrets côté serveur, journal d\'audit', 'Figure 3 + matrice de risques'],
  ['13', 'Démonstration', 'Parcours responsable, tuteur, référent, étudiant (§ 4.1)', 'Application en direct'],
  ['14', 'Déploiement et recette', 'Vercel, installation sur site (Tomcat + service Windows), cahier de tests', 'Figure 2'],
  ['15', 'Limites et évolutions', 'Dépendance à Supabase, évolutions possibles', 'Liste courte'],
], [600, 2100, 3900, 2760]));

c.push(H2('4.1 Scénario de démonstration'));
[
  'Responsable de stage : campagne préremplie, ouverture de la soumission des sujets.',
  'Référent : validation d\'une demande d\'inscription reçue par le lien de la formation (notification).',
  'Enseignant tuteur : positionnement (capacité, préférences Souhaité / Uniquement / Exclu), validation.',
  'Responsable : clôture de la soumission, poids des critères, lancement du calcul, lecture des indicateurs.',
  'Ouverture de la validation des tuteurs ; tuteur : contestation d\'un sujet ; responsable : traitement par échange direct.',
  'Validation finale et publication ; étudiant : consultation de son tuteur.',
  'Démonstration rapide de l\'affichage mobile, d\'une notification push et du journal d\'audit.',
].forEach(s => c.push(N(s)));

// ---------- 5. Livrables
c.push(H1('5. Livrables'));
c.push(H2('5.1 Conception'));
c.push(table(['Livrable', 'Emplacement', 'État'], [
  ['Analyse du besoin et cahier des charges', 'docs/Analyse des besoins, docs/ (1.)', 'Livré'],
  ['Spécifications fonctionnelles v6 (règles de gestion, modèle de données, maquettes)', 'docs/Specs', 'Livré'],
  ['Diagrammes de cas d\'utilisation', 'docs/Specs (use-cases-v2.drawio)', 'Livré'],
  ['Maquettes et prototype', 'docs/Specs/maquettes, docs/Developpement/maquette', 'Livré'],
  ['Proposition de conception', 'docs/Conception', 'Livré'],
  ['Choix techniques (ce document)', 'docs/Proposition technique et architechture', 'Version 2.0'],
  ['Planning, conduite de projet, fiche d\'interview', 'docs/ (3., 7., 8.)', 'Livré'],
  ['Cahier de tests fonctionnels E2E', 'docs/ (4.)', 'Livré'],
], [4560, 3500, 1300]));
c.push(H2('5.2 Développement'));
c.push(table(['Livrable', 'Contenu', 'État'], [
  ['Dépôt GitHub', 'src/frontend (Angular), src/backend (API), src/database (SQL), deploiement/', 'Livré'],
  ['Scripts SQL', '24 migrations, données de référence, premier administrateur, script d\'installation', 'Livré'],
  ['Authentification et rôles', 'Supabase Auth, vérification du jeton, contrôle des rôles et des délégations', 'Livré'],
  ['Administration', 'utilisateurs et rôles, import CSV, formations et référents, journal, paramètres SMTP', 'Livré'],
  ['Pilotage', 'campagnes, sujets, tuteurs, affectation, demandes, validation finale, référentiels, délégations, bilans', 'Livré'],
  ['Espaces tuteur, référent, étudiant', 'positionnement, sujets affectés, demandes ; inscriptions ; sujet et suivi', 'Livré'],
  ['Moteur d\'affectation', 'flot à coût minimal, ajustements manuels, simulation des solutions', 'Livré'],
  ['Notifications', 'dans l\'application, e-mails, Web Push, rappels planifiés', 'Livré'],
  ['Paquet de livraison', 'livrables_sources_v0-1-0 : sources, binaires (SQL, API, front), guides', 'Livré'],
], [2600, 5460, 1300]));
c.push(H2('5.3 Guides et soutenance'));
[
  'Guide de déploiement manuel et guide d\'installation avec les scripts PowerShell (PDF, docs/guides).',
  'Guides d\'utilisation : administration, responsable de stage, enseignant tuteur et référent (PDF, docs/guides/utilisation).',
  'Présentation du projet (docs/, 5.) basée sur le plan du chapitre 4.',
].forEach(s => c.push(B(s)));

const toc = HEADS.map(([l, h]) => new Paragraph({ spacing: { before: l == 1 ? 140 : 30 }, indent: { left: l == 1 ? 0 : 360 },
  tabStops: [{ type: D.TabStopType.RIGHT, position: 9360, leader: 'dot' }],
  children: [t(h + '\t' + String(PAGES[h] || '0'), { bold: l == 1, size: l == 1 ? 22 : 20 })] }));
c.splice(TOC_AT, 0, ...toc);
fs.writeFileSync('heads.json', JSON.stringify(HEADS));
const doc = new Document({
  creator: 'Issam AJJAN & Mohamed Reda RAHOU', title: 'Choix techniques et plan de présentation v2.0',
  styles: {
    default: { document: { run: { font: 'Calibri', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Calibri', size: 32, bold: true, color: BLEU }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Calibri', size: 26, bold: true, color: BLEU }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
    ]
  },
  numbering: { config: [
    { reference: 'puces', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    { reference: 'num', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] },
  ] },
  features: { updateFields: true },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Choix techniques – v2.0 – page ', { size: 16, color: '64748B' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B' })] })] }) },
    children: c
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(process.argv[2], b); console.log('ok'); });
