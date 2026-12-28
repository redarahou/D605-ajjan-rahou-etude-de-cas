# Construit un livrable versionné sur un poste Windows (équivalent de creer-livrable.sh) :
#   docs\livrables\<version>\         sql, backend (binaire + config), frontend (binaire + config)
#   docs\guides\livrables\<version>\  guide d'installation
# Depuis la racine du dépôt :  .\deploiement\livrable\creer-livrable.ps1 [-Nom v1.0.0_2026-12-28]
# Arrêter auparavant le backend lancé en local (sinon EPERM sur Prisma).
param([string]$Nom = '')
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path "$PSScriptRoot\..\.."
Set-Location $racine
$version = (Get-Content src\frontend\package.json -Raw | ConvertFrom-Json).version
$commit = (git rev-parse --short=7 HEAD).Trim()
$date = Get-Date -Format 'yyyy-MM-dd'
if (-not $Nom) { $Nom = "v${version}_$date" }
$base = $Nom; $n = 2
while (Test-Path "docs\livrables\$Nom") { $Nom = "${base}_$n"; $n++ }
$cible = "docs\livrables\$Nom"; $guide = "docs\guides\livrables\$Nom"
Write-Host "Livrable $Nom (commit $commit)"

Push-Location src\backend;  npm install --no-audit --no-fund; npm run build; if ($LASTEXITCODE) { throw 'Échec de la compilation du backend' }; Pop-Location
Push-Location src\frontend; npm install --no-audit --no-fund; npm run build; if ($LASTEXITCODE) { throw 'Échec de la compilation du frontend' }; Pop-Location

New-Item -ItemType Directory -Force "$cible\sql", "$cible\backend\prisma", "$cible\backend\config", "$cible\frontend\config", $guide | Out-Null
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
# Fiche de version, archives, empreintes
@"
Livrable      : $Nom
Version       : $version
Commit        : $commit ($((git rev-parse HEAD).Trim()))
Branche       : $((git rev-parse --abbrev-ref HEAD).Trim())
Date          : $(Get-Date -Format 'yyyy-MM-dd HH:mm')
Node.js       : $(node -v) (exécution : Node.js 22 LTS)
Contenu       : sql/ (schéma + données de référence), backend/ (API Node.js + config), frontend/ (fichiers Tomcat + config)
Guide         : docs/guides/livrables/$Nom/Guide-installation.md
"@ | Set-Content "$cible\VERSION.txt" -Encoding UTF8
foreach ($d in 'sql', 'backend', 'frontend') { Compress-Archive -Path "$cible\$d\*" -DestinationPath "$cible\$d.zip" -Force }
Get-ChildItem $cible -Recurse -File | Where-Object Name -ne 'SHA256SUMS.txt' | ForEach-Object {
  "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower())  ./$($_.FullName.Substring((Resolve-Path $cible).Path.Length + 1).Replace('\', '/'))"
} | Set-Content "$cible\SHA256SUMS.txt" -Encoding UTF8
# Guide
(Get-Content deploiement\livrable\guide-installation.md -Raw -Encoding UTF8).Replace('{{LIVRABLE}}', $Nom).Replace('{{VERSION}}', $version).Replace('{{COMMIT}}', $commit).Replace('{{DATE}}', $date) |
  Set-Content "$guide\Guide-installation.md" -Encoding UTF8
# Index des livraisons
$lignes = @('# Livrables', '', '| Livrable | Version | Commit | Guide |', '|---|---|---|---|')
Get-ChildItem docs\livrables -Directory | Sort-Object Name -Descending | ForEach-Object {
  $v = Get-Content "$($_.FullName)\VERSION.txt" -Encoding UTF8
  $ver = (($v | Select-String '^Version').Line -split ':\s*', 2)[1]; $com = ((($v | Select-String '^Commit').Line -split ':\s*', 2)[1] -split ' ')[0]
  $lignes += "| [$($_.Name)]($($_.Name)/VERSION.txt) | $ver | $com | [Guide](../guides/livrables/$($_.Name)/Guide-installation.md) |"
}
$lignes | Set-Content docs\livrables\LISEZMOI.md -Encoding UTF8
Write-Host "OK : $cible et $guide — puis : git add docs\livrables docs\guides\livrables ; git commit ; git push"
