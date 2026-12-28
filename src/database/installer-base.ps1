# Installe le schéma et les données de référence dans un projet Supabase (PostgreSQL) avec psql.
# Usage : .\installer-base.ps1 -Connexion "postgresql://postgres.<ref>:<mot-de-passe>@<hote-pooler>:5432/postgres"
# (chaîne « Session pooler » ou « Direct connection » de Supabase > Connect ; jamais le port 6543 pour ce script).
param([Parameter(Mandatory = $true)][string]$Connexion, [switch]$SansDonnees)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) { throw "psql introuvable : installez le client PostgreSQL 17 (ou utilisez le SQL Editor de Supabase)." }
$fichiers = Get-ChildItem "$PSScriptRoot\migrations\*.sql" | Sort-Object Name
if (-not $SansDonnees) { $fichiers += Get-ChildItem "$PSScriptRoot\donnees\donnees_*.sql" | Sort-Object Name }
foreach ($f in $fichiers) {
  Write-Host "→ $($f.Name)"
  psql $Connexion -v ON_ERROR_STOP=1 -q -f $f.FullName
  if ($LASTEXITCODE -ne 0) { throw "Échec sur $($f.Name) : installation arrêtée." }
}
Write-Host "Base installée. Créez ensuite le premier administrateur (donnees\premier_administrateur.sql)."
