# Met à jour l'API avec ce livrable : arrête le service, remplace dist\, réinstalle les dépendances, redémarre.
# À lancer en administrateur depuis le dossier backend du NOUVEAU livrable :
#   .\mettre-a-jour-service.ps1 -Dossier C:\tuteurs\api [-Nssm nssm.exe] [-Nom TuteursAPI]
param([Parameter(Mandatory = $true)][string]$Dossier, [string]$Nssm = 'nssm.exe', [string]$Nom = 'TuteursAPI')
$ErrorActionPreference = 'Stop'
& $Nssm stop $Nom
$sauvegarde = "$Dossier.avant-$(Get-Date -Format yyyyMMdd-HHmm)"
Copy-Item $Dossier $sauvegarde -Recurse
Write-Host "Ancienne version sauvegardée dans $sauvegarde"
Remove-Item "$Dossier\dist" -Recurse -Force -ErrorAction SilentlyContinue
foreach ($e in 'dist', 'prisma', 'package.json', 'package-lock.json', 'installer-service.ps1', 'mettre-a-jour-service.ps1') {
  if (Test-Path "$PSScriptRoot\$e") { Copy-Item "$PSScriptRoot\$e" $Dossier -Recurse -Force }
}
Push-Location $Dossier
if (Test-Path package-lock.json) { npm ci --no-audit --no-fund } else { npm install --no-audit --no-fund }
npx prisma generate
Pop-Location
& $Nssm start $Nom
Write-Host "API mise à jour et redémarrée. Retour arrière : arrêter le service, remettre $sauvegarde à la place de $Dossier, redémarrer."
