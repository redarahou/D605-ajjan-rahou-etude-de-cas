# Installe l'API comme service Windows (NSSM), depuis le dossier backend du livrable.
# À lancer dans PowerShell en administrateur, depuis ce dossier :
#   .\installer-service.ps1 -Config C:\tuteurs\conf\api.env [-Nssm C:\outils\nssm.exe] [-Nom TuteursAPI] [-Port 3000]
param(
  [Parameter(Mandatory = $true)][string]$Config,
  [string]$Nssm = 'nssm.exe',
  [string]$Nom = 'TuteursAPI',
  [int]$Port = 3000,
  [string]$Journaux = 'C:\tuteurs\logs'
)
$ErrorActionPreference = 'Stop'
$ici = $PSScriptRoot
if (-not (Test-Path $Config)) { throw "Fichier de configuration introuvable : $Config (modèle : config\api.env.example)" }
$node = (Get-Command node -ErrorAction Stop).Source
if (-not ((& $node -v) -match '^v22\.')) { Write-Warning "Node.js 22 LTS est recommandé (version trouvée : $(& $node -v))." }
if (-not (Get-Command $Nssm -ErrorAction SilentlyContinue)) { throw "NSSM introuvable : téléchargez-le sur nssm.cc et indiquez -Nssm <chemin\nssm.exe>." }

Write-Host "1/4 Dépendances (npm ci) et client Prisma…"
Push-Location $ici
if (Test-Path package-lock.json) { npm ci --no-audit --no-fund } else { npm install --no-audit --no-fund }
npx prisma generate
Pop-Location

Write-Host "2/4 Service $Nom…"
New-Item -ItemType Directory -Force -Path $Journaux | Out-Null
& $Nssm stop $Nom 2>$null | Out-Null
& $Nssm remove $Nom confirm 2>$null | Out-Null
& $Nssm install $Nom $node "dist\src\index.js --config=`"$Config`""
& $Nssm set $Nom AppDirectory $ici
& $Nssm set $Nom AppStdout (Join-Path $Journaux 'api.log')
& $Nssm set $Nom AppStderr (Join-Path $Journaux 'api-erreurs.log')
& $Nssm set $Nom AppRotateFiles 1
& $Nssm set $Nom AppRotateBytes 10485760
& $Nssm set $Nom Start SERVICE_AUTO_START
& $Nssm set $Nom DisplayName 'Tuteurs de stage - API'
& $Nssm set $Nom Description 'API Node.js de la plate-forme d''attribution des tuteurs de stage'

Write-Host "3/4 Pare-feu (port $Port)…"
if (-not (Get-NetFirewallRule -DisplayName "Tuteurs API" -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName "Tuteurs API" -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow | Out-Null
}

Write-Host "4/4 Démarrage…"
& $Nssm start $Nom
Start-Sleep -Seconds 5
try { Invoke-WebRequest "http://localhost:$Port/api/sante" -UseBasicParsing -TimeoutSec 10 | Out-Null; Write-Host "API démarrée : http://localhost:$Port/api" }
catch { Write-Warning "L'API ne répond pas encore : consultez $Journaux\api-erreurs.log" }
