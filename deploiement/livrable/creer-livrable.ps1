# Construit un livrable versionné sur un poste Windows (équivalent de creer-livrable.sh) :
#   docs\livrables\<nom>\  sources\ (sources.zip), binaires\ (sql, backend, frontend), guides\ (PDF)
#   (nom par défaut : livrables_sources_v<x-y-z>, ex. livrables_sources_v0-1-0)
# Depuis la racine du dépôt :  .\deploiement\livrable\creer-livrable.ps1 [-Nom livrables_sources_v0-1-0]
# Arrêter auparavant le backend lancé en local (sinon EPERM sur Prisma).
param([string]$Nom = '')
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path "$PSScriptRoot\..\.."
Set-Location $racine
$version = (Get-Content src\frontend\package.json -Raw | ConvertFrom-Json).version
$commit = (git rev-parse --short=7 HEAD).Trim()
$date = Get-Date -Format 'yyyy-MM-dd'
if (-not $Nom) { $Nom = "livrables_sources_v$($version.Replace('.', '-'))" }
$base = $Nom; $n = 2
while (Test-Path "docs\livrables\$Nom\VERSION.txt") { $Nom = "${base}_$n"; $n++ }
$paquet = "docs\livrables\$Nom"; $cible = "$paquet\binaires"; $guide = "docs\guides\livrables\$Nom"
Write-Host "Livrable $Nom (commit $commit)"

Push-Location src\backend;  npm install --no-audit --no-fund; npm run build; if ($LASTEXITCODE) { throw 'Échec de la compilation du backend' }; Pop-Location
Push-Location src\frontend; npm install --no-audit --no-fund; npm run build; if ($LASTEXITCODE) { throw 'Échec de la compilation du frontend' }; Pop-Location

New-Item -ItemType Directory -Force "$paquet\sources", "$paquet\guides", "$cible\sql", "$cible\backend\prisma", "$cible\backend\config", "$cible\frontend\config", $guide | Out-Null
# SQL
Copy-Item src\database\migrations, src\database\donnees "$cible\sql" -Recurse
Copy-Item src\database\installer-base.ps1 "$cible\sql"
# Backend
Copy-Item src\backend\dist "$cible\backend" -Recurse
Copy-Item src\backend\package.json "$cible\backend"
if (Test-Path src\backend\package-lock.json) { Copy-Item src\backend\package-lock.json "$cible\backend" }
Copy-Item src\backend\prisma\schema.prisma "$cible\backend\prisma"
Copy-Item src\backend\config\api.env.example "$cible\backend\config"
Copy-Item deploiement\livrable\installer-service.ps1, deploiement\livrable\mettre-a-jour-service.ps1, deploiement\livrable\installer-taches.ps1 "$cible\backend"
# Frontend
Copy-Item src\frontend\dist\tuteurs-stage\browser "$cible\frontend\ROOT" -Recurse
New-Item -ItemType Directory -Force "$cible\frontend\ROOT\WEB-INF" | Out-Null
Copy-Item src\frontend\config\web.xml "$cible\frontend\ROOT\WEB-INF\web.xml"
Copy-Item src\frontend\config\config.json.example "$cible\frontend\config"
Copy-Item deploiement\livrable\installer-frontend.ps1 "$cible\frontend"
# Sources (contenu du dépôt au commit livré, sans la documentation générée)
git archive --format=zip -o "$paquet\sources\sources.zip" HEAD -- . ':(exclude)docs/livrables' ':(exclude)docs/guides/livrables'
# Guides : Markdown de cette version + PDF (préparés dans docs\guides\livrables\<nom>\)
(Get-Content deploiement\livrable\guide-installation.md -Raw -Encoding UTF8).Replace('{{LIVRABLE}}', $Nom).Replace('{{VERSION}}', $version).Replace('{{COMMIT}}', $commit).Replace('{{DATE}}', $date) |
  Set-Content "$guide\Guide-installation-scripts.md" -Encoding UTF8
Get-ChildItem "$guide\*.pdf" -ErrorAction SilentlyContinue | Copy-Item -Destination "$paquet\guides"
Copy-Item docs\guides\deploiement-manuel\Guide-deploiement-manuel.pdf "$paquet\guides" -ErrorAction SilentlyContinue
# Archives des binaires
foreach ($d in 'sql', 'backend', 'frontend') { Compress-Archive -Path "$cible\$d\*" -DestinationPath "$cible\$d.zip" -Force }
# Fiche de version
@"
Livrable      : $Nom
Version       : $version
Commit        : $commit ($((git rev-parse HEAD).Trim()))
Branche       : $((git rev-parse --abbrev-ref HEAD).Trim())
Date          : $(Get-Date -Format 'yyyy-MM-dd HH:mm')
Construit avec: Node.js $(node -v) (exécution : Node.js 22 LTS)

Contenu
  guides\Guide-deploiement-manuel.pdf      installation pas à pas, sans script
  guides\Guide-installation-scripts.pdf    installation avec les scripts PowerShell fournis
  guides\Guide-administration.pdf         utilisation : administrateur
  guides\Guide-responsable-stage.pdf      utilisation : responsable de stage
  guides\Guide-enseignant.pdf             utilisation : enseignant tuteur et référent
  sources\sources.zip                      code source complet (frontend Angular, backend Node.js, SQL, scripts)
  binaires\sql\                            schéma (24 migrations) et données de référence
  binaires\backend\                        API compilée (dist\src\index.js) + configuration + scripts de service
  binaires\frontend\ROOT\                  application à déposer dans Tomcat (webapps\ROOT)
  SHA256SUMS.txt                           empreintes de contrôle
"@ | Set-Content "$paquet\VERSION.txt" -Encoding UTF8
Get-ChildItem $paquet -Recurse -File | Where-Object Name -ne 'SHA256SUMS.txt' | ForEach-Object {
  "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  ./$($_.FullName.Substring((Resolve-Path $paquet).Path.Length + 1).Replace('\', '/'))"
} | Set-Content "$paquet\SHA256SUMS.txt" -Encoding UTF8
# Archive unique à transmettre
Compress-Archive -Path $paquet -DestinationPath "docs\livrables\$Nom.zip" -Force
Write-Host "OK : $paquet et docs\livrables\$Nom.zip — puis : git add docs\livrables docs\guides\livrables ; git commit ; git push"
