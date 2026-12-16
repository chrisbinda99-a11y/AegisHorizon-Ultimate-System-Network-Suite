<#
.SYNOPSIS
  AegisHorizon 1-Click Microsoft Store Publisher (Microsoft Store Developer CLI 'msstore').
  Reads Partner Center / Entra ID credentials strictly from Environment / .env.local / Windows Credential Manager (zero hardcoded secrets).
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$DistDir = Join-Path $Root "dist"
$MsixPath = Join-Path $DistDir "AegisHorizon_v${Version}_x64.msix"
$SetupExe = Join-Path $DistDir "AegisHorizon_v${Version}_Setup_x64.exe"
$AppxManifest = Join-Path $Root "release\msstore\AppxManifest.xml"

function Import-LocalEnvIfPresent([string]$EnvPath) {
  if (-not (Test-Path $EnvPath)) { return }
  foreach ($line in (Get-Content -Path $EnvPath)) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith("#")) { continue }
    $idx = $trimmed.IndexOf("=")
    if ($idx -gt 0) {
      $k = $trimmed.Substring(0, $idx).Trim()
      $v = $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
      if ($v -and -not (Get-Item -Path "Env:$k" -ErrorAction SilentlyContinue)) {
        Set-Item -Path "Env:$k" -Value $v
      }
    }
  }
}

Import-LocalEnvIfPresent (Join-Path $Root ".env.local")

Write-Host "=== [Microsoft Store / Partner Center] Preflight (v$Version) [DryRun=$DryRun] ===" -ForegroundColor Cyan

# 1. Verify AppxManifest XML & version parity
if (-not (Test-Path $AppxManifest)) {
  Write-Host "[FEHLT] AppxManifest.xml fehlt unter '$AppxManifest'." -ForegroundColor Red
  exit 2
}
[xml]$xml = Get-Content -Path $AppxManifest -Raw
$expectedAppxVer = "$Version.0"
$actualAppxVer = $xml.Package.Identity.Version
if ($actualAppxVer -ne $expectedAppxVer) {
  Write-Host "[FEHLER] AppxManifest Version ($actualAppxVer) != erwartet ($expectedAppxVer)." -ForegroundColor Red
  exit 3
}

# 2. Check Microsoft Store Developer CLI ('msstore')
$MsStoreCli = Get-Command msstore -ErrorAction SilentlyContinue
if (-not $MsStoreCli) {
  Write-Host "[FEHLT] Microsoft Store Developer CLI ('msstore') ist nicht installiert." -ForegroundColor Red
  Write-Host "  1-Klick-Installation: winget install Microsoft.StoreDeveloperCLI" -ForegroundColor Yellow
  exit 4
}

# 3. Check required Partner Center / Entra ID credentials (never print secret values!)
$RequiredVars = @("MSSTORE_TENANT_ID", "MSSTORE_CLIENT_ID", "MSSTORE_CLIENT_SECRET", "MSSTORE_APP_ID")
$MissingVars = @()
foreach ($v in $RequiredVars) {
  $envItem = Get-Item -Path "Env:$v" -ErrorAction SilentlyContinue
  $val = if ($null -ne $envItem) { $envItem.Value } else { "" }
  if ([string]::IsNullOrWhiteSpace($val)) {
    $MissingVars += $v
  }
}
if (@($MissingVars).Count -gt 0) {
  Write-Host "[FEHLT] Partner-Center-/Entra-ID-Zugangsdaten fehlen in Umgebung/.env.local:" -ForegroundColor Red
  $MissingVars | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
  Write-Host "  Anleitung: Siehe release/msstore/STORE_LISTING_DE_EN.md (einmalige Einrichtung)." -ForegroundColor Yellow
  exit 5
}

# 4. Determine package artifact (MSIX preferred, else Win32 Setup EXE)
$TargetArtifact = if (Test-Path $MsixPath) { $MsixPath } elseif (Test-Path $SetupExe) { $SetupExe } else { "" }
if (-not $TargetArtifact) {
  Write-Host "[FEHLT] Weder MSIX ($MsixPath) noch Setup EXE ($SetupExe) vorhanden. Bitte zuerst 1-CLICK_BUILD_ALL.bat ausfuehren." -ForegroundColor Red
  exit 6
}

Write-Host "[OK] AppxManifest ($actualAppxVer), msstore CLI, Credentials (redigiert) & Paket ($TargetArtifact) bereit." -ForegroundColor Green

if ($DryRun) {
  Write-Host "[DRY-RUN] Wuerde msstore reconfigure (Tenant/Client/Secret redigiert) & msstore publish `"$TargetArtifact`" --appId <MSSTORE_APP_ID> ausfuehren." -ForegroundColor Yellow
  exit 0
}

& msstore reconfigure --tenantId $env:MSSTORE_TENANT_ID --clientId $env:MSSTORE_CLIENT_ID --clientSecret $env:MSSTORE_CLIENT_SECRET
if ($LASTEXITCODE -ne 0) { Write-Error "msstore reconfigure fehlgeschlagen (ExitCode $LASTEXITCODE)." }

& msstore publish $TargetArtifact --appId $env:MSSTORE_APP_ID
if ($LASTEXITCODE -ne 0) { Write-Error "msstore publish fehlgeschlagen (ExitCode $LASTEXITCODE)." }

Write-Host "[PASS] Microsoft Store Submission erfolgreich uebermittelt." -ForegroundColor Green
