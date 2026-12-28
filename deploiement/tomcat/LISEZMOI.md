# Déploiement sur un serveur Tomcat (Windows)

Tomcat sert le **front** (fichiers statiques Angular). L'**API** est une application Node.js : elle tourne à côté, avec Node 22.
Les deux configurations sont externalisées : on les modifie sur le serveur, sans recompiler.

| Partie | Où | Configuration |
|---|---|---|
| Front | `TOMCAT\webapps\ROOT` | `TOMCAT\webapps\ROOT\config.json` (valeurs publiques uniquement ; modèles dans `src\frontend\config\`) |
| API | dossier `src\backend` compilé (`dist\`) | fichier `.env` externe, ex. `C:\tuteurs\conf\api.env` (modèles dans `src\backend\config\`) |

Prérequis : JDK 17 ou 21, Apache Tomcat 10.1 (ou 11), Node.js 22 LTS.

## 1. Front

```powershell
.\deploiement\tomcat\deployer-front.ps1 -Tomcat "C:\apache-tomcat-10.1"
```

Le script compile le front, le copie dans `webapps\ROOT`, ajoute `WEB-INF\web.xml` (source : `src\frontend\config\web.xml`) (rechargement des pages sur index.html)
et conserve le `config.json` déjà présent sur le serveur. Au premier déploiement, adapter `config.json`
(modèle : `src\frontend\config\config.json.example`) :

- `apiUrl` : adresse de l'API vue par le navigateur, par ex. `http://mon-serveur:3000/api`, ou `/api` si un serveur frontal (IIS, Apache, nginx) renvoie `/api` vers Node ;
- `supabaseUrl`, `supabasePublishableKey` : projet Supabase (clé publique).

Le front doit être déployé à la racine (`ROOT`) : l'application installable (PWA) et ses notifications en dépendent.

## 2. API

```powershell
cd src\backend
npm install
npm run build
node dist\src\index.js --config=C:\tuteurs\conf\api.env
```

`api.env` (modèle : `src\backend\config\api.env.example`) contient l'accès à la base, la clé service_role et `FRONTEND_URL`
(adresse du front servi par Tomcat, pour les liens des e-mails et l'autorisation CORS). On peut aussi définir
la variable d'environnement `API_CONFIG` au lieu de `--config`. Pour un fonctionnement permanent, installer l'API
comme service Windows (NSSM, pm2…).

## 3. Ce que Vercel faisait automatiquement

- Tâches planifiées (Planificateur de tâches Windows) : appeler chaque jour `GET http://mon-serveur:3000/api/cron/calendrier` (vers 0 h 05) et `/api/cron/rappels` (vers 8 h 10) ; si `CRON_SECRET` est défini dans `api.env`, ajouter l'en-tête `Authorization: Bearer <CRON_SECRET>`.
- HTTPS : obligatoire pour l'application installable et les notifications push (certificat sur Tomcat ou sur le serveur frontal).

## Fichiers de configuration du projet

| Dossier | Fichier | Usage |
|---|---|---|
| `src\frontend\config\` | `config.json` | configuration du front copiée dans `dist\…\browser\config.json` (Vercel : `/api`) |
| | `config.json.example` | modèle pour Tomcat (`apiUrl` absolue) |
| | `web.xml` | copié dans `webapps\ROOT\WEB-INF\` |
| `src\backend\config\` | `.env.development.example` | à copier en `config\.env.development` (`npm run dev`) |
| | `.env.main.example` | à copier en `config\.env.main` (`npm run dev:main`) |
| | `api.env.example` | modèle du fichier externe du serveur (`--config=`) |
| | `.env.example` | modèle générique (`config\.env`) |

Les fichiers remplis (`config\.env*`, `api.env`) ne sont jamais commités.
