# Installe le front dans Tomcat (webapps\ROOT) en conservant le config.json du serveur.
# Depuis le dossier frontend du livrable :  .\installer-frontend.ps1 -Tomcat "C:\Program Files\Apache Software Foundation\Tomcat 10.1"
param([Parameter(Mandatory = $true)][string]$Tomcat, [string]$Service = 'Tomcat10')
$ErrorActionPreference = 'Stop'
$root = Join-Path $Tomcat 'webapps\ROOT'
$conf = Join-Path $root 'config.json'
$garde = $null
if (Test-Path $conf) { $garde = Get-Content $conf -Raw }
if (Test-Path $root) {
  $sauvegarde = Join-Path $Tomcat "webapps-sauvegarde\ROOT-$(Get-Date -Format yyyyMMdd-HHmm)"
  New-Item -ItemType Directory -Force -Path (Split-Path $sauvegarde) | Out-Null
  Move-Item $root $sauvegarde
  Write-Host "Ancienne version sauvegardée dans $sauvegarde"
}
Copy-Item (Join-Path $PSScriptRoot 'ROOT') $root -Recurse
if ($garde) { Set-Content -Path $conf -Value $garde -NoNewline -Encoding UTF8; Write-Host "config.json du serveur conservé." }
else { Copy-Item (Join-Path $PSScriptRoot 'config\config.json.example') $conf -Force; Write-Warning "Premier déploiement : complétez $conf (apiUrl, supabaseUrl, supabasePublishableKey)." }
if (Get-Service $Service -ErrorAction SilentlyContinue) { Restart-Service $Service; Write-Host "Service $Service redémarré." }
Write-Host "Front installé dans $root"
