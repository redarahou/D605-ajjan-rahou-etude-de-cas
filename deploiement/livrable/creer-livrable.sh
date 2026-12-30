#!/usr/bin/env bash
# Construit le paquet de livraison (équivalent Linux de creer-livrable.ps1) :
#   docs/livrables/<nom>/  sources/sources.zip, binaires/{sql,backend,frontend}, guides/*.pdf, VERSION.txt, SHA256SUMS.txt
#   docs/livrables/<nom>.zip
# Usage : deploiement/livrable/creer-livrable.sh [nom]   (défaut : livrables_sources_v<x-y-z>)
set -euo pipefail
cd "$(dirname "$0")/../.."
VERSION="$(node -p "require('./src/frontend/package.json').version")"
COMMIT="$(git rev-parse --short=7 HEAD)"; DATE="$(date +%Y-%m-%d)"
NOM="${1:-}"; [ -n "$NOM" ] || NOM="livrables_sources_v${VERSION//./-}"
BASE="$NOM"; n=2; while [ -e "docs/livrables/$NOM/VERSION.txt" ]; do NOM="${BASE}_$n"; n=$((n+1)); done
P="docs/livrables/$NOM"; B="$P/binaires"; G="docs/guides/livrables/$NOM"
( cd src/backend && npm install --no-audit --no-fund && npm run build )
( cd src/frontend && npm install --no-audit --no-fund && npm run build )
mkdir -p "$P/sources" "$P/guides" "$B"/{sql,backend/prisma,backend/config,frontend/config} "$G"
cp -r src/database/migrations src/database/donnees src/database/installer-base.ps1 "$B/sql/"
cp -r src/backend/dist src/backend/package.json "$B/backend/"
[ -f src/backend/package-lock.json ] && cp src/backend/package-lock.json "$B/backend/"
cp src/backend/prisma/schema.prisma "$B/backend/prisma/"; cp src/backend/config/api.env.example "$B/backend/config/"
cp deploiement/livrable/{installer-service,mettre-a-jour-service,installer-taches}.ps1 "$B/backend/"
cp -r src/frontend/dist/tuteurs-stage/browser "$B/frontend/ROOT"; mkdir -p "$B/frontend/ROOT/WEB-INF"
cp src/frontend/config/web.xml "$B/frontend/ROOT/WEB-INF/"; cp src/frontend/config/config.json.example "$B/frontend/config/"
cp deploiement/livrable/installer-frontend.ps1 "$B/frontend/"
git archive --format=zip -o "$P/sources/sources.zip" HEAD -- . ':(exclude)docs/livrables' ':(exclude)docs/guides/livrables'
sed -e "s/{{LIVRABLE}}/$NOM/g" -e "s/{{VERSION}}/$VERSION/g" -e "s/{{COMMIT}}/$COMMIT/g" -e "s/{{DATE}}/$DATE/g" deploiement/livrable/guide-installation.md > "$G/Guide-installation-scripts.md"
cp "$G"/*.pdf "$P/guides/" 2>/dev/null || true; cp docs/guides/deploiement-manuel/Guide-deploiement-manuel.pdf "$P/guides/" 2>/dev/null || true
for d in sql backend frontend; do (cd "$B/$d" && zip -qr "../$d.zip" .); done
cat > "$P/VERSION.txt" <<TXT
Livrable      : $NOM
Version       : $VERSION
Commit        : $COMMIT ($(git rev-parse HEAD))
Date          : $(date -u +"%Y-%m-%d %H:%M UTC")
Construit avec: Node.js $(node -v) (exécution : Node.js 22 LTS)

Contenu
  guides/Guide-deploiement-manuel.pdf      installation pas à pas, sans script
  guides/Guide-installation-scripts.pdf    installation avec les scripts PowerShell fournis
  guides/Guide-administration.pdf         utilisation : administrateur
  guides/Guide-responsable-stage.pdf      utilisation : responsable de stage
  guides/Guide-enseignant.pdf             utilisation : enseignant tuteur et référent
  sources/sources.zip                      code source complet
  binaires/sql/                            schéma (24 migrations) et données de référence
  binaires/backend/                        API compilée + configuration + scripts de service
  binaires/frontend/ROOT/                  application à déposer dans Tomcat (webapps/ROOT)
  SHA256SUMS.txt                           empreintes de contrôle
TXT
( cd "$P" && find . -type f ! -name SHA256SUMS.txt -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt )
( cd docs/livrables && rm -f "$NOM.zip" && zip -qr "$NOM.zip" "$NOM" )
echo "OK : $P et docs/livrables/$NOM.zip"
