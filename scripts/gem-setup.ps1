# Run once: saves the inbox passphrase for the daily GeM search. Windows encrypts it for your account on this PC.
# Copy the passphrase first; this reads it from the clipboard and never shows it.
$folder = Join-Path $env:USERPROFILE '.durlin'
New-Item -ItemType Directory -Force $folder | Out-Null
$file = Join-Path $folder 'inbox-passphrase.txt'
# Copying often picks up the setting's name, or a space or quote mark at the ends.
$clean = ("$(Get-Clipboard -Raw)".Trim() -replace '^(export\s+)?DURLIN_INBOX_PASSPHRASE\s*[=:]\s*', '').Trim(" `t`r`n'`"")
if ($clean.Length -lt 32 -or $clean -match '\s') {
  Write-Output "The clipboard does not hold a passphrase: found $($clean.Length) characters, expected at least 32 with no spaces. Copy it and run this again."
  exit 1
}
ConvertTo-SecureString $clean -AsPlainText -Force | ConvertFrom-SecureString | Set-Content $file -Encoding utf8
& (Join-Path $PSScriptRoot 'gem-daily.ps1') -Check 2>$null
if ($LASTEXITCODE -eq 0) {
  Set-Clipboard -Value ' '
  Write-Output 'Saved. The clipboard was cleared.'
} else {
  Remove-Item $file
  Write-Output "Refused, so not saved. The clipboard held $($clean.Length) characters. Check that it is the whole passphrase, and that you are online."
}
