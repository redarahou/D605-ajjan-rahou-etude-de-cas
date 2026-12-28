# Compile le front et le copie dans Tomcat (webapps\ROOT) en conservant le config.json du serveur.
# Usage : .\deploiement\tomcat\deployer-front.ps1 -Tomcat "C:\apache-tomcat-10.1"
param([Parameter(Mandatory = $true)][string]$Tomcat)
$ErrorActionPreference = 'Stop'
$racine = Resolve-Path "$PSScriptRoot\..\.."
$root = Join-Path $Tomcat 'webapps\ROOT'

Push-Location (Join-Path $racine 'src\frontend')
npm install
npm run build
Pop-Location

# Garder la configuration du serveur (sinon : modèle à compléter)
$conf = Join-Path $root 'config.json'
$sauvegarde = $null
if (Test-Path $conf) { $sauvegarde = Get-Content $conf -Raw }

if (Test-Path $root) { Remove-Item "$root\*" -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $root 'WEB-INF') | Out-Null
Copy-Item (Join-Path $racine 'src\frontend\dist\tuteurs-stage\browser\*') $root -Recurse -Force
Copy-Item (Join-Path $racine 'src\frontend\config\web.xml') (Join-Path $root 'WEB-INF\web.xml') -Force

if ($sauvegarde) { Set-Content -Path $conf -Value $sauvegarde -NoNewline; Write-Host "config.json du serveur conservé." }
else { Write-Host "Premier déploiement : adaptez $conf (apiUrl : adresse de l'API)." }
Write-Host "Front déployé dans $root"
