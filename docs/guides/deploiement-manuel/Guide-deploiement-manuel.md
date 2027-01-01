## Présentation

Ce guide décrit l'installation **pas à pas, sans script** : chaque fichier est copié et chaque réglage est fait à la main. Il accompagne le paquet `livrables_sources_v0-1-0` ; le second guide, `Guide-installation-scripts.pdf`, automatise les mêmes étapes avec des scripts PowerShell.

| Étape | Composant | Résultat |
|---|---|---|
| 1 | Préparation du poste de construction | binaires du backend et du frontend |
| 2 | Base de données Supabase | schéma, données de référence, premier administrateur |
| 3 | Backend (API Node.js) | service Windows **TuteursAPI**, port 3000 |
| 4 | Frontend (Angular) | application dans **Apache Tomcat 10.1** |
| 5 | Tâches planifiées | calendrier (00 h 05) et rappels (08 h 10) |
| 6 | Recette | contrôle de bout en bout |

## 1. Architecture cible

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

## 2. Prérequis

### 2.1 Poste de construction (PC de développement)

| Logiciel | Version | Vérification |
|---|---|---|
| Git | récent | `git --version` |
| Node.js | **22 LTS** | `node -v` → `v22.x` |
| npm | **10** | `npm -v` → `10.x` |
| Accès au dépôt | `redarahou/D605-ajjan-rahou-etude-de-cas` | — |

### 2.2 Serveur Windows

| Logiciel | Version | Rôle |
|---|---|---|
| Windows Server 2019/2022 ou Windows 10/11 | — | hébergement |
| Node.js | **22 LTS** (installeur .msi, option « Add to PATH ») | exécution de l'API |
| NSSM | 2.24 (nssm.cc, dossier `win64`) | transformer l'API en service Windows |
| JDK | **17 ou 21** (Temurin ou Microsoft OpenJDK) | exécution de Tomcat |
| Apache Tomcat | **10.1** — *Windows Service Installer* | serveur du frontend |
| Nom DNS + certificat | — | HTTPS (obligatoire pour la PWA et les notifications push) |

Flux réseau sortants du serveur : HTTPS 443 vers `*.supabase.co`, PostgreSQL 5432 et 6543 vers le pooler Supabase (`aws-0-eu-west-3.pooler.supabase.com`), et 443 vers `registry.npmjs.org` si les dépendances sont installées sur le serveur.

### 2.3 Informations à réunir

| Information | Où la trouver |
|---|---|
| Identifiant du projet (`<ref>`) | Supabase › Project Settings › General |
| Mot de passe de la base | Supabase › Project Settings › Database |
| Chaînes de connexion 6543 et 5432 | Supabase › **Connect** › ORMs › Prisma |
| URL du projet et clé **publishable** | Supabase › Project Settings › API Keys |
| Clé **service_role** (secrète) | Supabase › Project Settings › API Keys › Reveal |
| Adresse publique du site | ex. `https://tuteurs.mon-etablissement.fr` |

> **Sécurité** : ne jamais copier la clé service_role ni le mot de passe de la base dans le frontend, dans un courriel, dans une capture d'écran ou dans Git.

## 3. Construire les binaires (poste de construction)

> **Avec le paquet `livrables_sources_v0-1-0`, les binaires sont déjà construits** : cette étape est facultative (elle sert à reconstruire depuis les sources). Correspondance entre le paquet et le dossier `livraison\` utilisé dans la suite du guide :
>
> | Dans la suite du guide | Dans le paquet |
> |---|---|
> | `livraison\sql\` | `binaires\sql\` |
> | `livraison\api\` (dist, prisma, package.json) | `binaires\backend\` |
> | `livraison\api\api.env.example` | `binaires\backend\config\api.env.example` |
> | `livraison\ROOT\` (avec `WEB-INF\web.xml`) | `binaires\frontend\ROOT\` |
> | `livraison\config.json.example` | `binaires\frontend\config\config.json.example` |
>
> Les sources complètes sont dans `sources\sources.zip` (à décompresser à la place du `git clone` ci-dessous).

### 3.1 Récupérer la version à livrer

```powershell
git clone https://github.com/redarahou/D605-ajjan-rahou-etude-de-cas.git
cd D605-ajjan-rahou-etude-de-cas
git checkout develop        # ou main pour la version de production
git pull
git log --oneline -1        # noter le numéro de commit livré
```

### 3.2 Backend

```powershell
cd src\backend
npm install
npm run build               # prisma generate + compilation TypeScript
```

Résultat : `src\backend\dist\` ; le point d'entrée est **`dist\src\index.js`**.

> Si `npm run build` échoue avec `EPERM … query_engine-windows.dll.node`, un backend tourne encore : l'arrêter (Ctrl + C dans son terminal) et relancer.

### 3.3 Frontend

```powershell
cd ..\frontend
npm install
npm run build
```

Résultat : `src\frontend\dist\tuteurs-stage\browser\` (index.html, fichiers JS/CSS, `config.json`, `sw.js`, `manifest.webmanifest`, icônes). Le numéro de version et le commit sont intégrés à la construction et s'affichent en bas de l'écran.

### 3.4 Préparer le dossier à transférer

Créer sur le poste un dossier `livraison\` contenant :

| Dossier de livraison | À copier depuis le dépôt |
|---|---|
| `livraison\sql\migrations\` | `src\database\migrations\*.sql` (01 à 24) |
| `livraison\sql\donnees\` | `src\database\donnees\*.sql` |
| `livraison\api\dist\` | `src\backend\dist\` |
| `livraison\api\prisma\schema.prisma` | `src\backend\prisma\schema.prisma` |
| `livraison\api\package.json` | `src\backend\package.json` (+ `package-lock.json` s'il existe) |
| `livraison\api\node_modules\` | *facultatif* : `src\backend\node_modules\` (serveur sans accès npm, voir § 5.2) |
| `livraison\api\api.env.example` | `src\backend\config\api.env.example` |
| `livraison\ROOT\` | **contenu** de `src\frontend\dist\tuteurs-stage\browser\` |
| `livraison\ROOT\WEB-INF\web.xml` | `src\frontend\config\web.xml` |
| `livraison\config.json.example` | `src\frontend\config\config.json.example` |

Compresser `livraison\` en zip et le copier sur le serveur, par exemple dans `C:\tuteurs\livraisons\v0.1.0\`.

## 4. Base de données (Supabase)

### 4.1 Nouvelle installation

1. Créer le projet sur supabase.com (région **eu-west-3 Paris**) et noter le mot de passe de la base.
2. Ouvrir **SQL Editor › New query**.
3. Pour chaque fichier de `sql\migrations\`, **dans l'ordre des numéros** (01, 02, … 24) : ouvrir le fichier dans un éditeur de texte, tout copier, coller dans l'éditeur SQL, cliquer **Run**, vérifier le message *Success*. En cas d'erreur, s'arrêter et corriger avant de passer au fichier suivant.
4. Exécuter de la même façon `sql\donnees\donnees_formations_upjv.sql`, puis `sql\donnees\donnees_secteurs_activite.sql`.

> Alternative en ligne de commande, avec le client PostgreSQL 17 : `psql "postgresql://postgres.<ref>:<mot-de-passe>@aws-0-eu-west-3.pooler.supabase.com:5432/postgres" -v ON_ERROR_STOP=1 -f 01_….sql` (un fichier à la fois, port **5432**, jamais 6543).

### 4.2 Authentification

Dans **Authentication › URL Configuration** :

- **Site URL** : `https://tuteurs.mon-etablissement.fr`
- **Redirect URLs** : ajouter `https://tuteurs.mon-etablissement.fr/**`

Ces adresses servent aux liens des invitations et de réinitialisation du mot de passe.

### 4.3 Premier administrateur

1. **Authentication › Users › Add user** : saisir l'e-mail de l'administrateur et choisir *Send invitation* (ou un mot de passe provisoire qu'il changera).
2. Ouvrir `sql\donnees\premier_administrateur.sql`, remplacer `admin@exemple.fr` par cet e-mail (et le prénom / nom), puis l'exécuter dans le SQL Editor. La dernière requête affiche l'utilisateur avec le rôle `ADMIN`.

### 4.4 Mise à jour d'une base existante

1. Faire une sauvegarde (**Database › Backups**).
2. Identifier la dernière migration appliquée :
   ```sql
   select version, name from supabase_migrations.schema_migrations order by version desc limit 5;
   ```
3. Exécuter uniquement les fichiers dont le numéro de version (`AAAAMMJJhhmmss` dans le nom) est **supérieur**, dans l'ordre. Ne jamais rejouer une migration déjà appliquée.

### 4.5 Contrôles

```sql
select code from public.role order by id_role;   -- ADMIN, RESPONSABLE_STAGE, TUTEUR, REFERENT_FORMATION, ETUDIANT
select count(*) from public.formation;           -- > 0
select count(*) from public.secteur_activite;    -- > 0
```

## 5. Backend : service Windows

### 5.1 Copier les fichiers

1. Créer les dossiers `C:\tuteurs\api`, `C:\tuteurs\conf` et `C:\tuteurs\logs`.
2. Copier le contenu de `livraison\api\` dans `C:\tuteurs\api\` (on doit obtenir `C:\tuteurs\api\dist\src\index.js`).

### 5.2 Installer les dépendances

**Cas A — le serveur a accès à npm** (invite de commandes ou PowerShell) :

```powershell
cd C:\tuteurs\api
npm install
npx prisma generate
```

**Cas B — pas d'accès Internet vers npm** : copier `node_modules\` depuis le poste de construction (§ 3.4). Le poste et le serveur doivent être tous deux sous Windows 64 bits avec la même version majeure de Node.js : le client Prisma généré y est déjà.

### 5.3 Fichier de configuration

Copier `api.env.example` en `C:\tuteurs\conf\api.env` et l'éditer (Bloc-notes) :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | chaîne pooler **6543**, terminée par `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | chaîne pooler **5432** |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | clé service_role |
| `FRONTEND_URL` | `https://tuteurs.mon-etablissement.fr` (plusieurs adresses séparées par des virgules ; la première sert aux liens des e-mails) |
| `PORT` | `3000` |
| `CRON_SECRET` | facultatif : chaîne aléatoire exigée par les tâches planifiées |

Restreindre ensuite l'accès au fichier : clic droit › **Propriétés › Sécurité › Avancé** › *Désactiver l'héritage* › ne garder que **Administrateurs** et **SYSTEM**.

### 5.4 Test en console

```powershell
cd C:\tuteurs\api
node dist\src\index.js --config=C:\tuteurs\conf\api.env
```

Message attendu : `API tuteurs de stage : http://localhost:3000/api`. Dans un navigateur du serveur, `http://localhost:3000/api/sante` doit répondre. Arrêter avec **Ctrl + C**.

### 5.5 Créer le service avec NSSM

PowerShell **en administrateur** (adapter le chemin de `nssm.exe` et de `node.exe`, donné par `where node`) :

```powershell
$nssm = 'C:\outils\nssm\win64\nssm.exe'
& $nssm install TuteursAPI "C:\Program Files\nodejs\node.exe" "dist\src\index.js --config=C:\tuteurs\conf\api.env"
& $nssm set TuteursAPI AppDirectory C:\tuteurs\api
& $nssm set TuteursAPI DisplayName "Tuteurs de stage - API"
& $nssm set TuteursAPI Start SERVICE_AUTO_START
& $nssm set TuteursAPI AppStdout C:\tuteurs\logs\api.log
& $nssm set TuteursAPI AppStderr C:\tuteurs\logs\api-erreurs.log
& $nssm set TuteursAPI AppRotateFiles 1
& $nssm set TuteursAPI AppRotateBytes 10485760
& $nssm start TuteursAPI
```

Variante graphique : `nssm install TuteursAPI` ouvre une fenêtre ; onglet **Application** : *Path* = `node.exe`, *Startup directory* = `C:\tuteurs\api`, *Arguments* = `dist\src\index.js --config=C:\tuteurs\conf\api.env` ; onglet **I/O** : fichiers de journaux ; bouton **Install service**.

Contrôler dans **services.msc** : *Tuteurs de stage - API*, état *En cours d'exécution*, démarrage *Automatique*. NSSM redémarre le service automatiquement s'il s'arrête.

### 5.6 Pare-feu

Si l'API est appelée directement depuis d'autres postes (sans serveur frontal) :

```powershell
New-NetFirewallRule -DisplayName "Tuteurs API" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

### 5.7 Publication en HTTPS

Le front étant en HTTPS, l'API doit l'être aussi (sinon le navigateur bloque les appels : *mixed content*). Deux possibilités :

- **même adresse** (recommandé) : un serveur frontal (IIS avec ARR + URL Rewrite, Caddy ou nginx) reçoit `https://tuteurs.mon-etablissement.fr/api/…` et le transmet à `http://localhost:3000/api/…` ; `apiUrl` du front vaut alors `/api` ;
- **adresse dédiée** : `https://api-tuteurs.mon-etablissement.fr` via le même serveur frontal ; `apiUrl` vaut `https://api-tuteurs.mon-etablissement.fr/api`.

### 5.8 Commandes d'exploitation

| Action | Commande (administrateur) |
|---|---|
| État | `Get-Service TuteursAPI` |
| Arrêt / démarrage | `Stop-Service TuteursAPI` / `Start-Service TuteursAPI` |
| Après modification de `api.env` | `Restart-Service TuteursAPI` |
| Journaux en direct | `Get-Content C:\tuteurs\logs\api-erreurs.log -Tail 50 -Wait` |
| Suppression du service | `nssm remove TuteursAPI confirm` |

### 5.9 Port de l'API

L'API est une **application Node.js autonome** : son serveur HTTP (Express) est intégré, comme un microservice ou une application Spring Boot avec serveur embarqué. Elle ne se déploie pas dans Tomcat ; le service Windows lance simplement `node dist\src\index.js`, qui écoute sur son propre port.

- **Port par défaut : 3000**, utilisé si la variable `PORT` n'est pas définie.
- **Le port est configurable** par la variable `PORT` de `C:\tuteurs\conf\api.env`.

Pour changer de port (exemple : 8081) :

1. modifier `PORT=8081` dans `api.env` ;
2. `Restart-Service TuteursAPI`, puis vérifier `http://localhost:8081/api/sante`.

Une variable `PORT` définie dans l'environnement du système l'emporte sur le fichier.

À adapter en même temps :

- **front** : `apiUrl` de `webapps\ROOT\config.json` s'il contient le port (ex. `http://mon-serveur:8081/api`) ; avec un serveur frontal (`apiUrl` = `/api`), modifier sa règle de transmission vers `http://localhost:8081` ;
- **pare-feu** : modifier la règle « Tuteurs API » (ou la recréer avec `-LocalPort 8081`) ;
- **tâches planifiées** : dans chaque tâche, remplacer `localhost:3000` par `localhost:8081` (onglet Actions) ;
- **recette** : utiliser le nouveau port dans les contrôles (§ recette).

## 6. Frontend : Apache Tomcat

### 6.1 Installer Tomcat

1. Installer le JDK 17 ou 21.
2. Lancer l'installeur *Tomcat 10.1 Windows Service Installer* : port HTTP **8080**, service **Tomcat10**, chemin du JDK.
3. Vérifier `http://localhost:8080` : la page d'accueil de Tomcat s'affiche.

### 6.2 Déployer l'application

1. Arrêter Tomcat : `Stop-Service Tomcat10`.
2. Dans `C:\Program Files\Apache Software Foundation\Tomcat 10.1\webapps\`, renommer le dossier `ROOT` existant (ex. `ROOT-ancien`) et le déplacer hors de `webapps` (sinon Tomcat le publie aussi).
3. Copier `livraison\ROOT\` dans `webapps\ROOT\`. Vérifier la présence de `webapps\ROOT\index.html` et de `webapps\ROOT\WEB-INF\web.xml`.
4. L'application doit être à la **racine** (`ROOT`) et non dans un sous-dossier : l'application installable (PWA) et le service worker en dépendent.

Le fichier `web.xml` renvoie toute adresse inconnue (ex. `/pilotage/campagnes`) vers `index.html` : sans lui, le rechargement d'une page donne une erreur 404.

### 6.3 Configurer `config.json`

Éditer `webapps\ROOT\config.json` (modèle : `config.json.example`) :

```json
{
  "apiUrl": "/api",
  "supabaseUrl": "https://<ref>.supabase.co",
  "supabasePublishableKey": "<clé publishable>"
}
```

- `apiUrl` : adresse de l'API **vue par le navigateur** (`/api` derrière un serveur frontal, sinon l'adresse complète, ex. `https://api-tuteurs.mon-etablissement.fr/api`).
- Ce fichier est relu à chaque chargement de page (jamais mis en cache) : pas besoin de reconstruire l'application pour changer d'environnement.
- Lors d'une mise à jour, **conserver le `config.json` du serveur** : le recopier depuis `ROOT-ancien` après l'étape 6.2.

### 6.4 HTTPS sur Tomcat

Si Tomcat est exposé directement (sans serveur frontal), placer le certificat PKCS12 dans `conf\tuteurs.p12` et ajouter dans `conf\server.xml` :

```xml
<Connector port="8443" protocol="org.apache.coyote.http11.Http11NioProtocol"
           maxThreads="150" SSLEnabled="true">
  <SSLHostConfig>
    <Certificate certificateKeystoreFile="conf/tuteurs.p12"
                 certificateKeystorePassword="<mot-de-passe-du-certificat>" type="RSA" />
  </SSLHostConfig>
</Connector>
```

Ouvrir le port dans le pare-feu, puis redémarrer : `Start-Service Tomcat10`.

### 6.5 Relier front et API

Reporter l'adresse exacte du front (schéma, nom, port) dans `FRONTEND_URL` de `C:\tuteurs\conf\api.env`, puis `Restart-Service TuteursAPI`. Sinon le navigateur affiche une erreur CORS.

## 7. Tâches planifiées

Sur Vercel, deux tâches tournaient automatiquement ; sur Windows, les créer dans le **Planificateur de tâches** :

1. **Créer une tâche…** (pas « tâche de base »).
2. Onglet **Général** : nom `Tuteurs - rappels` ; *Exécuter même si l'utilisateur n'est pas connecté* ; compte `SYSTEM`.
3. Onglet **Déclencheurs** › Nouveau : *Chaque jour*, **08:10**.
4. Onglet **Actions** › Nouveau : *Programme* = `powershell.exe` ; *Arguments* :
   `-NoProfile -Command "Invoke-RestMethod -Uri 'http://localhost:3000/api/cron/rappels' -TimeoutSec 120"`
   (si `CRON_SECRET` est défini, ajouter `-Headers @{Authorization='Bearer <secret>'}` à l'intérieur des guillemets).
5. Recommencer pour `Tuteurs - calendrier`, à **00:05**, avec l'adresse `…/api/cron/calendrier`.
6. Tester : clic droit › **Exécuter** ; la colonne *Résultat de la dernière exécution* doit afficher `0x0`.

| Tâche | Heure | Rôle |
|---|---|---|
| Tuteurs - calendrier | 00 h 05 | ouverture et clôture des phases arrivées à échéance |
| Tuteurs - rappels | 08 h 10 | rappels d'échéance, récapitulatif du responsable de stage, alertes |

## 8. Recette

| # | Contrôle | Résultat attendu |
|---|---|---|
| 1 | `http://localhost:3000/api/sante` sur le serveur | réponse OK |
| 2 | `services.msc` | TuteursAPI et Tomcat10 en cours d'exécution, démarrage automatique |
| 3 | Adresse publique du site | écran de connexion, version et commit affichés en bas |
| 4 | Connexion de l'administrateur | accueil et menu Administration |
| 5 | Rechargement (F5) sur une page interne | la page s'affiche (pas de 404) |
| 6 | Administration › Paramètres › e-mail de test | e-mail reçu |
| 7 | Formations et référents | formations de référence présentes |
| 8 | Mon compte › Notifications sur cet appareil (HTTPS) | notification de test reçue |
| 9 | Planificateur › exécuter « Tuteurs - rappels » | résultat `0x0` |

## 9. Mise à jour d'une version

1. Construire la nouvelle version (§ 3) et la copier sur le serveur.
2. Base : appliquer **uniquement les nouvelles migrations** (§ 4.4).
3. API : `Stop-Service TuteursAPI` ; copier `C:\tuteurs\api` en `C:\tuteurs\api.avant-<date>` (sauvegarde) ; remplacer `dist\`, `prisma\`, `package.json` ; relancer `npm install` puis `npx prisma generate` (ou recopier `node_modules\`) ; `Start-Service TuteursAPI`. Le fichier `C:\tuteurs\conf\api.env` n'est pas touché.
4. Front : § 6.2, en **conservant `config.json`**.
5. Refaire la recette (§ 8). Les utilisateurs reçoivent la nouvelle version au chargement suivant (recharger deux fois si l'ancienne reste affichée).

**Retour arrière** : arrêter les services, remettre `C:\tuteurs\api.avant-<date>` et `ROOT-ancien` à leur place, redémarrer. Une migration de base appliquée ne s'annule pas : restaurer la sauvegarde Supabase si nécessaire.

## 10. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Variable d'environnement manquante : SUPABASE_URL` | `--config` erroné ou variable absente | vérifier le chemin et le contenu de `api.env` |
| Le service s'arrête aussitôt | erreur au démarrage | lire `C:\tuteurs\logs\api-erreurs.log` |
| `EPERM … query_engine-windows.dll.node` | API en cours d'exécution | `Stop-Service TuteursAPI` puis `npx prisma generate` |
| `P1001 Can't reach database server` | pare-feu sortant, hôte ou mot de passe | tester les ports 5432/6543, revoir `DATABASE_URL` |
| Erreur 404 après F5 | `WEB-INF\web.xml` absent | le recopier dans `webapps\ROOT\WEB-INF\` |
| Page blanche, erreurs réseau | `apiUrl` incorrecte | corriger `config.json` |
| Erreur CORS | `FRONTEND_URL` ne correspond pas | corriger `api.env`, redémarrer le service |
| *Mixed content* | front HTTPS, API HTTP | publier l'API en HTTPS (§ 5.7) |
| Lien d'invitation vers une mauvaise adresse | URL Supabase Auth ou `FRONTEND_URL` | § 4.2 et § 5.3 |
| PWA non installable, pas de push | site en HTTP | activer HTTPS |

## 11. Récapitulatif

| Composant | Emplacement | Configuration | Service / port |
|---|---|---|---|
| Base | projet Supabase | Supabase › Settings | hébergé |
| API | `C:\tuteurs\api` | `C:\tuteurs\conf\api.env` | `TuteursAPI` / 3000 |
| Front | `Tomcat 10.1\webapps\ROOT` | `webapps\ROOT\config.json` | `Tomcat10` / 8080 – 8443 |
| Tâches | Planificateur de tâches | `CRON_SECRET` (facultatif) | 00 h 05 et 08 h 10 |
| Journaux | `C:\tuteurs\logs` | rotation à 10 Mo | — |
