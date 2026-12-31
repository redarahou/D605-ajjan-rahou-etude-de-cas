## Présentation

| Livrable | Version | Commit | Date |
|---|---|---|---|
| `livrables_sources_v0-1-0` | 0.1.0 | `(voir VERSION.txt)` | 31/12/2026 |

Ce guide installe le paquet `livrables_sources_v0-1-0` sur un serveur Windows à l'aide des scripts PowerShell fournis. Pour une installation entièrement manuelle, voir `guides/Guide-deploiement-manuel.pdf`.

Étapes :

1. **la base de données** dans un projet Supabase (PostgreSQL) ;
2. **le backend** (API Node.js) comme **service Windows** ;
3. **le frontend** (Angular compilé) dans **Apache Tomcat**.

## Architecture du déploiement

### Schéma de déploiement

![Schéma de déploiement](schemas/architecture-deploiement.svg)

Liens entre les composants et leurs fichiers de configuration :

| Fichier | Lu par | Contient | Pointe vers |
|---|---|---|---|
| `webapps\ROOT\config.json` | le frontend, dans le navigateur, à chaque chargement | `apiUrl`, `supabaseUrl`, clé publishable (valeurs publiques) | l'API (service TuteursAPI) et Supabase Auth |
| `webapps\ROOT\WEB-INF\web.xml` | Tomcat | renvoi des adresses de l'application vers `index.html` | — |
| `Tomcat\conf\server.xml` | Tomcat | ports 8080 / 8443, certificat HTTPS | — |
| `C:\tuteurs\conf\api.env` | l'API (option `--config` du service NSSM) | `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, clé service_role, `FRONTEND_URL`, `PORT` | la base PostgreSQL, Supabase Auth, et l'adresse du front (CORS, liens des e-mails) |
| Supabase › Authentication › URL Configuration | Supabase Auth | Site URL, Redirect URLs | l'adresse du front (Tomcat) |
| Tâches planifiées | Planificateur de tâches Windows | heure et adresse appelée | `http://localhost:3000/api/cron/…` |

Les deux valeurs qui doivent toujours concorder : `apiUrl` (front) ↔ adresse publique de l'API, et `FRONTEND_URL` (API) ↔ adresse publique du front.

### Rappel : authentification et gestion du jeton

L'objectif du déploiement est que chaque composant joue son rôle dans ce parcours : Tomcat sert l'application, Supabase Auth délivre les jetons, l'API (service Windows) les vérifie avant tout accès à la base.

![Diagramme de séquence du jeton](schemas/sequence-jeton.svg)

Conséquences pour l'installation :

- le front n'a besoin que de valeurs **publiques** (`config.json`) : il peut être copié tel quel sur n'importe quel serveur web ;
- l'API détient les **secrets** (`api.env`) : elle seule peut vérifier un jeton et accéder à la base ;
- si `SUPABASE_URL` ou la clé service_role de `api.env` sont fausses, toutes les requêtes échouent en 401 ;
- l'adresse du front doit être déclarée dans Supabase (Site URL / Redirect URLs) pour que les liens d'invitation et de mot de passe fonctionnent.

---

## 0. Avant de commencer

### 0.1 Contenu du livrable

```
livrables_sources_v0-1-0/
├── VERSION.txt            version, commit, date de construction, contenu
├── SHA256SUMS.txt         empreintes de contrôle de tous les fichiers
├── guides/
│   ├── Guide-deploiement-manuel.pdf      installation pas à pas, sans script
│   └── Guide-installation-scripts.pdf    ce guide
├── sources/
│   └── sources.zip        code source complet (Angular, Node.js, SQL, scripts)
└── binaires/
    ├── sql.zip / backend.zip / frontend.zip   les trois dossiers ci-dessous, en archives
    ├── sql/
    │   ├── migrations/    01_… à 24_… : schéma complet, à exécuter dans l'ordre
    │   ├── donnees/       formations, secteurs d'activité, premier administrateur
    │   └── installer-base.ps1
    ├── backend/
    │   ├── dist/          API compilée : point d'entrée dist\src\index.js
    │   ├── prisma/        schéma Prisma (génération du client sur le serveur)
    │   ├── package.json   dépendances
    │   ├── config/api.env.example
    │   ├── installer-service.ps1        service Windows
    │   ├── installer-taches.ps1         tâches planifiées (calendrier, rappels)
    │   └── mettre-a-jour-service.ps1    mise à jour
    └── frontend/
        ├── ROOT/          application pour Tomcat (index.html, config.json, WEB-INF\web.xml)
        ├── config/config.json.example
        └── installer-frontend.ps1
```

Vérifier l'intégrité après copie sur le serveur (PowerShell, dans le dossier du paquet) :

```powershell
Get-FileHash .\binaires\backend.zip -Algorithm SHA256   # comparer avec la ligne ./binaires/backend.zip de SHA256SUMS.txt
```

### 0.2 Prérequis du serveur

| Élément | Version | Usage |
|---|---|---|
| Windows Server 2019 / 2022 (ou Windows 10/11) | — | serveur d'hébergement |
| Node.js | **22 LTS** (avec npm 10) | exécution de l'API |
| NSSM | 2.24 | installation de l'API en service Windows (nssm.cc) |
| Java (JDK ou JRE) | **17 ou 21** | exécution de Tomcat |
| Apache Tomcat | **10.1** (ou 11) | serveur du frontend |
| Client PostgreSQL `psql` | 17 (facultatif) | installation de la base en ligne de commande |
| Accès Internet sortant | HTTPS 443, PostgreSQL 5432/6543 | Supabase, installation des dépendances npm |
| Nom DNS + certificat | — | **HTTPS obligatoire** pour l'application installable et les notifications push |

Ports utilisés : **8080 / 8443** (Tomcat), **3000** (API). Arborescence conseillée :

```
C:\tuteurs\api\       backend (contenu de backend\)
C:\tuteurs\conf\      configuration secrète de l'API (api.env)
C:\tuteurs\logs\      journaux de l'API
C:\tuteurs\livrables\ paquets reçus (un dossier par version)
```

### 0.3 Informations à réunir

| Information | Où la trouver |
|---|---|
| Identifiant du projet Supabase (`<ref>`) et région | Supabase › Project Settings › General |
| Mot de passe de la base | Supabase › Project Settings › Database (à réinitialiser s'il est perdu) |
| Chaînes de connexion (pooler 6543 et 5432) | Supabase › bouton **Connect** › ORMs › Prisma |
| URL du projet, clé **publishable** (publique) | Supabase › Project Settings › API Keys |
| Clé **service_role** (secrète) | Supabase › Project Settings › API Keys › Reveal |
| Adresse publique du front | ex. `https://tuteurs.mon-etablissement.fr` |
| Adresse publique de l'API | ex. `https://tuteurs.mon-etablissement.fr:3000/api` ou `/api` derrière un serveur frontal |

> La clé service_role et le mot de passe de la base ne doivent jamais être copiés dans le frontend, dans un courriel ni dans Git.

---

## 1. Base de données (Supabase / PostgreSQL)

Les scripts utilisent les fonctions propres à Supabase (`auth.users`, `auth.uid()`, rôles `anon` / `authenticated`, publication `supabase_realtime`) : la cible est un **projet Supabase**, pas un PostgreSQL nu.

### 1.1 Nouvelle base (première installation)

1. Créer un projet sur supabase.com (région conseillée : `eu-west-3`, Paris), noter le mot de passe de la base.
2. Récupérer la chaîne **Session pooler** (port **5432**) dans **Connect**.
3. Exécuter les scripts, **dans l'ordre**, au choix :

   **a) Avec psql** (dossier `sql\` du livrable) :
   ```powershell
   cd C:\tuteurs\livrables\livrables_sources_v0-1-0\binaires\sql
   .\installer-base.ps1 -Connexion "postgresql://postgres.<ref>:<mot-de-passe>@<hote-pooler>:5432/postgres"
   ```
   Le script exécute `migrations\01_…` à `24_…`, puis `donnees\donnees_*.sql`, et s'arrête à la première erreur.

   **b) Avec le SQL Editor de Supabase** : ouvrir chaque fichier de `migrations\` dans l'ordre des numéros, coller, **Run** ; puis `donnees\donnees_formations_upjv.sql` et `donnees\donnees_secteurs_activite.sql`.

4. **Authentification** (Supabase › Authentication › URL Configuration) :
   - *Site URL* : adresse publique du front (ex. `https://tuteurs.mon-etablissement.fr`) ;
   - *Redirect URLs* : `https://tuteurs.mon-etablissement.fr/**` (liens d'invitation et de mot de passe).
5. **Premier administrateur** :
   - Supabase › Authentication › Users › **Add user** (e-mail + mot de passe provisoire, ou *Invite user*) ;
   - éditer `donnees\premier_administrateur.sql` (e-mail, prénom, nom) et l'exécuter.
   L'administrateur se connecte ensuite au front, configure l'envoi des e-mails (Administration › Paramètres), les formations et référents, puis importe les enseignants.

### 1.2 Base existante (mise à jour)

Les migrations ne sont pas rejouables : n'exécuter que **les fichiers plus récents** que la dernière migration appliquée :

```sql
select version, name from supabase_migrations.schema_migrations order by version desc limit 5;
```

Chaque fichier porte en préfixe sa version (`AAAAMMJJhhmmss`) : exécuter, dans l'ordre, ceux dont la version est supérieure. Faire une sauvegarde avant (Supabase › Database › Backups).

### 1.3 Vérifications

```sql
select count(*) as tables from information_schema.tables where table_schema = 'public';
select code from public.role order by id_role;               -- ADMIN, RESPONSABLE_STAGE, TUTEUR, REFERENT_FORMATION, ETUDIANT
select count(*) from public.formation;                        -- formations de référence
select tablename from pg_publication_tables where pubname = 'supabase_realtime';  -- temps réel
```

---

## 2. Backend : API Node.js en service Windows

### 2.1 Copier les fichiers

```powershell
New-Item -ItemType Directory -Force C:\tuteurs\api, C:\tuteurs\conf, C:\tuteurs\logs
Expand-Archive C:\tuteurs\livrables\livrables_sources_v0-1-0\binaires\backend.zip -DestinationPath C:\tuteurs\api
```

### 2.2 Configuration (hors du dossier de l'application)

```powershell
Copy-Item C:\tuteurs\api\config\api.env.example C:\tuteurs\conf\api.env
notepad C:\tuteurs\conf\api.env
```

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | pooler **6543**, avec `?pgbouncer=true&connection_limit=1` (mot de passe de la base) |
| `DIRECT_URL` | pooler **5432** (même mot de passe) |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | clé service_role |
| `FRONTEND_URL` | adresse publique du front (1re adresse : liens des e-mails ; plusieurs adresses séparées par des virgules pour CORS) |
| `PORT` | `3000` |
| `CRON_SECRET` | facultatif mais conseillé : chaîne aléatoire protégeant les tâches planifiées |

Ne pas définir `SMTP_SECRET` si la base vient de l'installation Vercel : la clé de chiffrement du mot de passe SMTP et des clés push est déduite de la clé service_role.

Restreindre l'accès au fichier (administrateurs et compte du service uniquement) :

```powershell
icacls C:\tuteurs\conf\api.env /inheritance:r /grant:r "Administrateurs:F" "SYSTEM:F"
```

### 2.3 Premier test manuel

```powershell
cd C:\tuteurs\api
npm ci                      # dépendances exactes (package-lock.json)
npx prisma generate         # client Prisma pour Windows
node dist\src\index.js --config=C:\tuteurs\conf\api.env
```

Attendu : `API tuteurs de stage : http://localhost:3000/api`. Dans un autre terminal : `Invoke-RestMethod http://localhost:3000/api/sante`. Arrêter avec **Ctrl + C**.

### 2.4 Installation du service

PowerShell **en administrateur** :

```powershell
cd C:\tuteurs\api
.\installer-service.ps1 -Config C:\tuteurs\conf\api.env -Nssm C:\outils\nssm\win64\nssm.exe
```

Le script installe les dépendances, génère le client Prisma, crée le service **TuteursAPI** (démarrage automatique, redémarrage en cas d'arrêt, journaux `C:\tuteurs\logs\api.log` et `api-erreurs.log` avec rotation à 10 Mo), ouvre le port 3000 dans le pare-feu et vérifie `/api/sante`.

Commandes utiles :

```powershell
Get-Service TuteursAPI                 # état
Restart-Service TuteursAPI             # après modification de api.env
Get-Content C:\tuteurs\logs\api-erreurs.log -Tail 50 -Wait
```

### 2.5 Tâches planifiées

Sur Vercel, elles étaient automatiques ; ici, PowerShell **en administrateur** :

```powershell
cd C:\tuteurs\api
.\installer-taches.ps1                          # sans CRON_SECRET
.\installer-taches.ps1 -Secret "<valeur de CRON_SECRET>"   # si CRON_SECRET est défini dans api.env
```

| Tâche | Heure | Rôle |
|---|---|---|
| Tuteurs - calendrier | 00 h 05 | clôtures et ouvertures de phases arrivées à échéance |
| Tuteurs - rappels | 08 h 10 | rappels d'échéance, récapitulatif du responsable, alertes |

Contrôle : Planificateur de tâches › Bibliothèque, clic droit › **Exécuter**, puis colonne « Résultat de la dernière exécution » = `0x0`.

### 2.6 HTTPS de l'API

L'API répond en HTTP. Pour la publier en HTTPS (obligatoire si le front est en HTTPS) :
- **recommandé** : un serveur frontal (IIS + ARR/URL Rewrite, Caddy, nginx) qui reçoit `https://…/api` et transmet à `http://localhost:3000/api` ; le front et l'API ont alors la même adresse et `apiUrl` vaut `/api` ;
- sinon, ouvrir l'API sur son propre nom (`https://api-tuteurs.mon-etablissement.fr`) via ce même serveur frontal.

### 2.7 Mise à jour et retour arrière

Depuis le dossier `binaires\backend\` du nouveau paquet, en administrateur :

```powershell
.\mettre-a-jour-service.ps1 -Dossier C:\tuteurs\api -Nssm C:\outils\nssm\win64\nssm.exe
```

Le script arrête le service, sauvegarde l'installation (`C:\tuteurs\api.avant-<date>`), remplace `dist\`, réinstalle les dépendances, régénère Prisma et redémarre. Appliquer d'abord les nouvelles migrations SQL (§ 1.2). Retour arrière : arrêter le service, remettre le dossier sauvegardé, redémarrer.

### 2.8 Dépannage

| Symptôme | Cause / solution |
|---|---|
| `Variable d'environnement manquante : SUPABASE_URL…` | chemin `--config` erroné ou variable absente de `api.env` |
| `Fichier de configuration introuvable` | le fichier indiqué par `--config` n'existe pas |
| `EPERM … query_engine-windows.dll.node` | le service tourne encore : `Stop-Service TuteursAPI` avant `npx prisma generate` |
| `P1001 Can't reach database server` | pare-feu sortant, mot de passe ou hôte du pooler incorrects |
| Le front affiche « non autorisé » partout | clé service_role erronée (vérification des jetons impossible) |
| Erreur CORS dans le navigateur | `FRONTEND_URL` ne contient pas l'adresse exacte du front (schéma, nom, port) |

---

### 2.9 Port de l'API

L'API est une **application Node.js autonome** : son serveur HTTP (Express) est intégré, comme un microservice ou une application Spring Boot avec serveur embarqué. Elle ne se déploie pas dans Tomcat ; le service Windows lance simplement `node dist\src\index.js`, qui écoute sur son propre port.

- **Port par défaut : 3000**, utilisé si la variable `PORT` n'est pas définie.
- **Le port est configurable** par la variable `PORT` de `C:\tuteurs\conf\api.env`.

Pour changer de port (exemple : 8081) :

1. modifier `PORT=8081` dans `api.env` ;
2. `Restart-Service TuteursAPI`, puis vérifier `http://localhost:8081/api/sante`.

Une variable `PORT` définie dans l'environnement du système l'emporte sur le fichier.

À adapter en même temps :

- **front** : `apiUrl` de `webapps\ROOT\config.json` s'il contient le port (ex. `http://mon-serveur:8081/api`) ; avec un serveur frontal (`apiUrl` = `/api`), modifier sa règle de transmission vers `http://localhost:8081` ;
- **pare-feu** : `.\installer-service.ps1 -Config C:\tuteurs\conf\api.env -Port 8081` recrée la règle sur le nouveau port, ou modifier la règle « Tuteurs API » à la main ;
- **tâches planifiées** : `.\installer-taches.ps1 -Api http://localhost:8081/api` (ajouter `-Secret` si `CRON_SECRET` est défini) ;
- **recette** : utiliser le nouveau port dans les contrôles (§ recette).

## 3. Frontend dans Apache Tomcat

### 3.1 Installer Java et Tomcat

1. Installer un JDK 17 ou 21 (Temurin, Microsoft Build of OpenJDK…).
2. Télécharger **Tomcat 10.1** › *32-bit/64-bit Windows Service Installer* et l'installer (service **Tomcat10**, port HTTP **8080**).
3. Vérifier `http://localhost:8080` (page d'accueil de Tomcat).

### 3.2 Déployer l'application

Depuis le dossier `binaires\frontend\` du paquet, PowerShell en administrateur :

```powershell
cd C:\tuteurs\livrables\livrables_sources_v0-1-0\binaires\frontend
.\installer-frontend.ps1 -Tomcat "C:\Program Files\Apache Software Foundation\Tomcat 10.1"
```

Le script sauvegarde l'application précédente (`webapps-sauvegarde\`), copie `ROOT\` (avec `WEB-INF\web.xml`), **conserve le `config.json` déjà présent** et redémarre Tomcat. L'application doit rester à la racine (`ROOT`) : l'application installable (PWA) en dépend.

### 3.3 Configuration du front

Éditer `webapps\ROOT\config.json` (valeurs publiques uniquement) :

```json
{
  "apiUrl": "https://tuteurs.mon-etablissement.fr/api",
  "supabaseUrl": "https://<ref>.supabase.co",
  "supabasePublishableKey": "<clé publishable>"
}
```

- `apiUrl` : adresse de l'API **vue par le navigateur** (`/api` si un serveur frontal la publie sur la même adresse que le front).
- Pas besoin de redémarrer Tomcat : recharger la page (le fichier n'est jamais mis en cache).
- Reporter l'adresse du front dans `FRONTEND_URL` de `api.env` puis `Restart-Service TuteursAPI`.

### 3.4 HTTPS sur Tomcat

Avec un certificat au format PKCS12 (`tuteurs.p12`), ajouter dans `conf\server.xml` :

```xml
<Connector port="8443" protocol="org.apache.coyote.http11.Http11NioProtocol"
           maxThreads="150" SSLEnabled="true">
  <SSLHostConfig>
    <Certificate certificateKeystoreFile="conf/tuteurs.p12"
                 certificateKeystorePassword="<mot-de-passe-du-certificat>" type="RSA" />
  </SSLHostConfig>
</Connector>
```

Puis `Restart-Service Tomcat10` et vérifier `https://<serveur>:8443`. Sans HTTPS, l'application fonctionne mais ne peut être ni installée ni recevoir de notifications push.

### 3.5 Mise à jour

Relancer `installer-frontend.ps1` depuis le nouveau livrable : `config.json` est conservé, l'ancienne version est sauvegardée. Les utilisateurs reçoivent la nouvelle version au prochain chargement (le numéro est affiché en bas du menu et de l'écran de connexion).

### 3.6 Dépannage

| Symptôme | Cause / solution |
|---|---|
| Erreur 404 en rechargeant une page (ex. `/pilotage/campagnes`) | `WEB-INF\web.xml` absent de `ROOT` |
| Page blanche, erreur réseau vers `/api` | `apiUrl` incorrecte dans `config.json` |
| « Mixed content » dans la console | front en HTTPS mais `apiUrl` en HTTP : publier l'API en HTTPS |
| Lien d'invitation qui ouvre la mauvaise adresse | `FRONTEND_URL` (API) et *Site URL / Redirect URLs* (Supabase) |
| L'ancienne version reste affichée | recharger deux fois (service worker) ou vider le cache du site |

---

## 4. Recette après installation

| # | Vérification | Attendu |
|---|---|---|
| 1 | `Invoke-RestMethod http://localhost:3000/api/sante` | réponse OK |
| 2 | Ouvrir l'adresse du front | écran de connexion, version **0.1.0 · (voir VERSION.txt)** en bas |
| 3 | Connexion de l'administrateur | accueil et menu Administration |
| 4 | Administration › Paramètres › envoi d'un e-mail de test | e-mail reçu |
| 5 | Formations et référents | formations de référence présentes |
| 6 | Mon compte › Notifications sur cet appareil (en HTTPS) | notification de test reçue |
| 7 | `schtasks /Query /TN "Tuteurs - rappels"` | tâche planifiée présente |

## 5. Récapitulatif

| Composant | Emplacement | Configuration | Service |
|---|---|---|---|
| Base | projet Supabase | Supabase › Settings | hébergé |
| API | `C:\tuteurs\api` | `C:\tuteurs\conf\api.env` | `TuteursAPI` (port 3000) |
| Front | `Tomcat\webapps\ROOT` | `webapps\ROOT\config.json` | `Tomcat10` (8080 / 8443) |
| Tâches | Planificateur de tâches | `CRON_SECRET` (facultatif) | 00 h 05 et 08 h 10 |
