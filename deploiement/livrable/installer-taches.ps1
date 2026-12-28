# Crée les tâches planifiées Windows qui remplacent les crons Vercel.
# PowerShell administrateur :  .\installer-taches.ps1 [-Api http://localhost:3000/api] [-Secret <valeur de CRON_SECRET>]
param([string]$Api = 'http://localhost:3000/api', [string]$Secret = '')
$ErrorActionPreference = 'Stop'
$entete = if ($Secret) { " -Headers @{Authorization='Bearer $Secret'}" } else { '' }
$taches = @(
  @{ Nom = 'Tuteurs - calendrier'; Url = "$Api/cron/calendrier"; Heure = '00:05' },
  @{ Nom = 'Tuteurs - rappels';    Url = "$Api/cron/rappels";    Heure = '08:10' }
)
foreach ($t in $taches) {
  $cmd = "Invoke-RestMethod -Uri '$($t.Url)'$entete -TimeoutSec 120"
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -NonInteractive -Command `"$cmd`""
  $declencheur = New-ScheduledTaskTrigger -Daily -At $t.Heure
  Register-ScheduledTask -TaskName $t.Nom -Action $action -Trigger $declencheur -User 'SYSTEM' -RunLevel Highest -Force | Out-Null
  Write-Host "Tâche « $($t.Nom) » : tous les jours à $($t.Heure) → $($t.Url)"
}
