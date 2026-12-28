# Déploiement sur un serveur Tomcat (Windows)

Tomcat sert le **front** (fichiers statiques Angular). L'**API** est une application Node.js : elle tourne à côté, avec Node 22.
Les deux configurations sont externalisées : on les modifie sur le serveur, sans recompiler.

| Partie | Où | Configuration |
|---|---|---|
| Front | `TOMCAT\webapps\ROOT` | `TOMCAT\webapps\ROOT\config.json` (valeurs publiques uniquement) |
| API | dossier `src\backend` compilé (`dist\`) | fichier `.env` externe, ex. `C:\tuteurs\conf\api.env` |

Prérequis : JDK 17 ou 21, Apache Tomcat 10.1 (ou 11), Node.js 22 LTS.

## 1. Front

```powershell
.\deploiement\tomcat\deployer-front.ps1 -Tomcat "C:\apache-tomcat-10.1"
```

Le script compile le front, le copie dans `webapps\ROOT`, ajoute `WEB-INF\web.xml` (rechargement des pages sur index.html)
et conserve le `config.json` déjà présent sur le serveur. Au premier déploiement, adapter `config.json`
(modèle : `config.json.example`) :

- `apiUrl` : adresse de l'API vue par le navigateur, par ex. `http://mon-serveur:3000/api`, ou `/api` si un serveur frontal (IIS, Apache, nginx) renvoie `/api` vers Node ;
- `supabaseUrl`, `supabasePublishableKey` : projet Supabase (clé publique).

Le front doit être déployé à la racine (`ROOT`) : l'application installable (PWA) et ses notifications en dépendent.

## 2. API

```powershell
cd src\backend
npm install
npm run build
node dist\index.js --config=C:\tuteurs\conf\api.env
```

`api.env` (modèle : `api.env.example`) contient l'accès à la base, la clé service_role et `FRONTEND_URL`
(adresse du front servi par Tomcat, pour les liens des e-mails et l'autorisation CORS). On peut aussi définir
la variable d'environnement `API_CONFIG` au lieu de `--config`. Pour un fonctionnement permanent, installer l'API
comme service Windows (NSSM, pm2…).

## 3. Ce que Vercel faisait automatiquement

- Tâches planifiées (Planificateur de tâches Windows) : appeler chaque jour `GET http://mon-serveur:3000/api/cron/calendrier` (vers 0 h 05) et `/api/cron/rappels` (vers 8 h 10) ; si `CRON_SECRET` est défini dans `api.env`, ajouter l'en-tête `Authorization: Bearer <CRON_SECRET>`.
- HTTPS : obligatoire pour l'application installable et les notifications push (certificat sur Tomcat ou sur le serveur frontal).
