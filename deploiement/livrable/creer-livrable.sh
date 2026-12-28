#!/usr/bin/env bash
# Construit un livrable versionné :
#   docs/livrables/<version>/        sql, backend (binaire + config), frontend (binaire + config)
#   docs/guides/livrables/<version>/ guide d'installation (service Windows, Tomcat, base)
# Usage : deploiement/livrable/creer-livrable.sh [nom-du-dossier]   (défaut : v<version>_<AAAA-MM-JJ>)
set -euo pipefail
RACINE="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$RACINE"
VERSION_PKG="$(node -p "require('./src/frontend/package.json').version")"
COMMIT="$(git rev-parse --short=7 HEAD)"
DATE="$(date +%Y-%m-%d)"
NOM="${1:-v${VERSION_PKG}_${DATE}}"
[ -n "$NOM" ] || NOM="v${VERSION_PKG}_${DATE}"
CIBLE="docs/livrables/$NOM"; GUIDE="docs/guides/livrables/$NOM"
if [ -e "$CIBLE" ]; then n=2; while [ -e "${CIBLE}_$n" ]; do n=$((n+1)); done; NOM="${NOM}_$n"; CIBLE="docs/livrables/$NOM"; GUIDE="docs/guides/livrables/$NOM"; fi
echo "Livrable $NOM (commit $COMMIT)"

# --- Backend : compilation
( cd src/backend && npm install --no-audit --no-fund && npm run build )
# --- Frontend : compilation (config.json et version générés)
( cd src/frontend && npm install --no-audit --no-fund && npm run build )

mkdir -p "$CIBLE"/{sql,backend,frontend} "$GUIDE"

# --- SQL
cp -r src/database/migrations "$CIBLE/sql/"
cp -r src/database/donnees "$CIBLE/sql/"
cp src/database/installer-base.ps1 "$CIBLE/sql/"

# --- Backend : binaire (JavaScript compilé) + dépendances déclarées + config
cp -r src/backend/dist "$CIBLE/backend/"
cp src/backend/package.json "$CIBLE/backend/"
[ -f src/backend/package-lock.json ] && cp src/backend/package-lock.json "$CIBLE/backend/"
mkdir -p "$CIBLE/backend/prisma" "$CIBLE/backend/config"
cp src/backend/prisma/schema.prisma "$CIBLE/backend/prisma/"
cp src/backend/config/api.env.example "$CIBLE/backend/config/"
cp deploiement/livrable/installer-service.ps1 deploiement/livrable/mettre-a-jour-service.ps1 deploiement/livrable/installer-taches.ps1 "$CIBLE/backend/"

# --- Frontend : binaire (fichiers statiques) + config Tomcat
cp -r src/frontend/dist/tuteurs-stage/browser "$CIBLE/frontend/ROOT"
mkdir -p "$CIBLE/frontend/ROOT/WEB-INF" "$CIBLE/frontend/config"
cp src/frontend/config/web.xml "$CIBLE/frontend/ROOT/WEB-INF/web.xml"
cp src/frontend/config/config.json.example "$CIBLE/frontend/config/"
cp deploiement/livrable/installer-frontend.ps1 "$CIBLE/frontend/"

# --- Fiche de version, empreintes, archives
cat > "$CIBLE/VERSION.txt" <<TXT
Livrable      : $NOM
Version       : $VERSION_PKG
Commit        : $COMMIT ($(git rev-parse HEAD))
Branche       : $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")
Date          : $(date -u +"%Y-%m-%d %H:%M UTC")
Node.js       : $(node -v) (exécution : Node.js 22 LTS)
Contenu       : sql/ (schéma + données de référence), backend/ (API Node.js + config), frontend/ (fichiers Tomcat + config)
Guide         : docs/guides/livrables/$NOM/Guide-installation.md
TXT
( cd "$CIBLE" && (cd backend && zip -qr ../backend.zip .) && (cd frontend && zip -qr ../frontend.zip .) && (cd sql && zip -qr ../sql.zip .) )
( cd "$CIBLE" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt )

# --- Guide de cette version
sed -e "s/{{LIVRABLE}}/$NOM/g" -e "s/{{VERSION}}/$VERSION_PKG/g" -e "s/{{COMMIT}}/$COMMIT/g" -e "s/{{DATE}}/$DATE/g" \
  deploiement/livrable/guide-installation.md > "$GUIDE/Guide-installation.md"

# Index des livraisons
{ echo "# Livrables"; echo; echo "| Livrable | Version | Commit | Guide |"; echo "|---|---|---|---|";
  for d in $(ls -1 docs/livrables | grep -v '\.md$' | sort -r); do
    v=$(sed -n 's/^Version *: //p' "docs/livrables/$d/VERSION.txt"); c=$(sed -n 's/^Commit *: \([0-9a-f]*\).*/\1/p' "docs/livrables/$d/VERSION.txt")
    echo "| [$d]($d/VERSION.txt) | $v | $c | [Guide](../guides/livrables/$d/Guide-installation.md) |"; done; } > docs/livrables/LISEZMOI.md
echo "OK : $CIBLE et $GUIDE"
