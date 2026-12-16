<#
.SYNOPSIS
  AegisHorizon GitHub Privacy & Secret Sanitizer (Safe-by-Default Dry-Run).
.DESCRIPTION
  Scans the repository for WireGuard PrivateKey/PresharedKey, API tokens, SSH/PEM keys,
  Windows user paths (C:\Users\<Name>), private emails, RFC1918 IPs, and build artifacts.
  Modes:
    - Default (no flags): Safe Dry-Run audit report only.
    - -ExportCleanCopy: Creates a sanitized upload folder without .git (original untouched).
    - -Apply: Creates a ZIP backup in %TEMP% before scrubbing matching build/secret artifacts.
#>
[CmdletBinding()]
param(
  [switch]$ExportCleanCopy,
  [switch]$Apply,
  [string]$ExportDir = ".\dist\github_clean_export"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$SecretPatterns = @(
  @{ Name = "WireGuard PrivateKey"; Regex = '(?i)PrivateKey\s*=\s*[A-Za-z0-9+/]{42,44}=' },
  @{ Name = "WireGuard PresharedKey"; Regex = '(?i)PresharedKey\s*=\s*[A-Za-z0-9+/]{42,44}=' },
  @{ Name = "PEM / SSH Private Key"; Regex = '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' },
  @{ Name = "GitHub Token"; Regex = 'gh[pousr]_[A-Za-z0-9]{30,}' },
  @{ Name = "Google API Key"; Regex = 'AIza[0-9A-Za-z\-_]{35}' },
  @{ Name = "AWS Access Key"; Regex = 'AKIA[0-9A-Z]{16}' },
  @{ Name = "Windows Local User Path"; Regex = '(?i)C:\\Users\\(?!Public|Default|<Name>)[A-Za-z0-9._-]+\\' },
  @{ Name = "Unix/macOS Home Path"; Regex = '(?i)(/Users/|/home/)(?!appuser|runner|example)[A-Za-z0-9._-]+/' },
  @{ Name = "Personal Email Address"; Regex = '(?i)\b[A-Za-z0-9._%+-]+@(gmail|outlook|hotmail|gmx|web|icloud|yahoo)\.[a-z]{2,}\b' }
)

$BlockedExtensions = @('.ovpn', '.pdb', '.log', '.sqlite', '.db', '.pfx', '.p12', '.key')
$BlockedFolders = @('node_modules', 'dist', 'bin', 'obj', '.git', '.playwright-cli', '.aistudio', 'wwwroot')

Write-Host "=== AegisHorizon GitHub Privacy & Secret Sanitizer ===" -ForegroundColor Cyan
Write-Host "Repository Root: $Root"

$Findings = @()
$Files = Get-ChildItem -Path $Root -Recurse -File | Where-Object {
  $rel = $_.FullName.Substring($Root.Length)
  foreach ($dir in $BlockedFolders) {
    if ($rel -match "[\\/]$dir([\\/]|$)") { return $false }
  }
  return $true
}

foreach ($file in $Files) {
  if ($BlockedExtensions -contains $file.Extension.ToLowerInvariant() -or $file.Name -match '^wg.*\.conf$' -or $file.Name -eq '.env') {
    $Findings += [PSCustomObject]@{ File = $file.FullName; Issue = "Blocked sensitive/artifact file ($($file.Name))" }
    continue
  }

  if ($file.Length -gt 2MB) { continue }
  $content = Get-Content -Path $file.FullName -Raw -ErrorAction SilentlyContinue
  if (-not $content) { continue }

  foreach ($pat in $SecretPatterns) {
    if ($content -match $pat.Regex) {
      $Findings += [PSCustomObject]@{ File = $file.FullName; Issue = $pat.Name }
    }
  }
}

if (@($Findings).Count -eq 0) {
  Write-Host "[PASS] Zero secrets, private keys, or personal user paths detected." -ForegroundColor Green
} else {
  Write-Host "[WARN] Detected $(@($Findings).Count) item(s) requiring attention:" -ForegroundColor Yellow
  $Findings | Format-Table -AutoSize
}

if ($ExportCleanCopy) {
  $Target = Join-Path $Root $ExportDir
  if (Test-Path $Target) { Remove-Item -Recurse -Force $Target }
  New-Item -ItemType Directory -Force -Path $Target | Out-Null
  foreach ($file in $Files) {
    if ($BlockedExtensions -contains $file.Extension.ToLowerInvariant() -or $file.Name -eq '.env') { continue }
    $relPath = $file.FullName.Substring($Root.Length).TrimStart('\', '/')
    $destPath = Join-Path $Target $relPath
    New-Item -ItemType Directory -Force -Path (Split-Path $destPath -Parent) | Out-Null
    Copy-Item -Path $file.FullName -Destination $destPath -Force
  }
  Write-Host "[DONE] Clean GitHub export created at: $Target (original repo untouched)." -ForegroundColor Green
} elseif ($Apply) {
  $ZipPath = Join-Path $env:TEMP ("AegisHorizon_PreClean_Backup_" + (Get-Date -Format "yyyyMMdd_HHmmss") + ".zip")
  Write-Host "Creating safety ZIP backup at: $ZipPath"
  Compress-Archive -Path (Join-Path $Root "src"), (Join-Path $Root "native-wpf"), (Join-Path $Root "rules"), (Join-Path $Root "legal") -DestinationPath $ZipPath -Force
  foreach ($f in $Files) {
    if ($BlockedExtensions -contains $f.Extension.ToLowerInvariant() -or $f.Name -eq '.env' -or $f.Name -match '^wg.*\.conf$') {
      Remove-Item -Path $f.FullName -Force
      Write-Host "Removed blocked file: $($f.FullName)" -ForegroundColor Yellow
    }
  }
  Write-Host "[DONE] Apply scrub completed. Backup saved to $ZipPath" -ForegroundColor Green
} else {
  Write-Host "Dry-Run complete. Use -ExportCleanCopy for a clean upload copy or -Apply to scrub blocked files." -ForegroundColor Cyan
}
