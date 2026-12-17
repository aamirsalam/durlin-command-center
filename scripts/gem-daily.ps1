# Runs the daily GeM search with the saved passphrase. Windows Task Scheduler starts this ("Durlin GeM search").
# Last result: %USERPROFILE%\.durlin\gem-daily.log
param([switch]$Check)
$folder = Join-Path $env:USERPROFILE '.durlin'
$log = Join-Path $folder 'gem-daily.log'
Set-Location (Split-Path $PSScriptRoot)
try {
  $saved = Get-Content (Join-Path $folder 'inbox-passphrase.txt') -ErrorAction Stop | ConvertTo-SecureString -ErrorAction Stop
} catch {
  $problem = 'No saved passphrase. Run scripts\gem-setup.ps1 once.'
  if (Test-Path $folder) { $problem | Out-File $log -Encoding utf8 }
  Write-Output $problem
  exit 1
}
$env:DURLIN_INBOX_PASSPHRASE = [System.Net.NetworkCredential]::new('', $saved).Password
if ($Check) {
  node --env-file=.env.local scripts/gem-daily.ts --check
  exit $LASTEXITCODE
}
cmd /c "node --env-file=.env.local scripts/gem-daily.ts > ""$log"" 2>&1"
exit $LASTEXITCODE
