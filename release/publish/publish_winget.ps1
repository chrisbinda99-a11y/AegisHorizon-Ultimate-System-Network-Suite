<#
.SYNOPSIS
  AegisHorizon 1-Click WinGet Publisher (wingetcreate).
  Validates synced WinGet 1.6 manifests with real SHA-256 and submits PR to microsoft/winget-pkgs.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$SyncedWingetDir = Join-Path $Root "dist\upload-ready\winget"
$InstallerYaml = Join-Path $SyncedWingetDir "AegisHorizon.Suite.installer.yaml"

Write-Host "=== [WinGet / microsoft/winget-pkgs] Preflight (v$Version) [DryRun=$DryRun] ===" -ForegroundColor Cyan

$WgCreate = Get-Command wingetcreate -ErrorAction SilentlyContinue
if (-not $WgCreate) {
  Write-Host "[FEHLT] wingetcreate ist nicht installiert. Installation: winget install Microsoft.WingetCreate" -ForegroundColor Red
  exit 2
}

if (-not (Test-Path $InstallerYaml)) {
  Write-Host "[FEHLT] Synchronisierte WinGet-Manifeste fehlen unter '$SyncedWingetDir'. Bitte zuerst release/sync_release_manifests.ps1 ausfuehren." -ForegroundColor Red
  exit 3
}

$raw = Get-Content -Path $InstallerYaml -Raw
if ($raw -match '0000000000000000000000000000000000000000000000000000000000000000') {
  Write-Host "[FEHLT] InstallerSha256 enthaelt noch Null-Hash. Bitte zuerst 1-CLICK_BUILD_ALL.bat ausfuehren." -ForegroundColor Red
  exit 4
}

$WingetCmd = Get-Command winget -ErrorAction SilentlyContinue
if ($WingetCmd) {
  Write-Host "Validiere Manifeste mit 'winget validate'..." -ForegroundColor Cyan
  & winget validate --manifest $SyncedWingetDir
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[FEHLER] winget validate fehlgeschlagen (ExitCode $LASTEXITCODE)." -ForegroundColor Red
    exit 5
  }
}

if ($DryRun) {
  Write-Host "[DRY-RUN] Wuerde ausfuehren: wingetcreate submit `"$SyncedWingetDir`"" -ForegroundColor Yellow
  exit 0
}

& wingetcreate submit $SyncedWingetDir
if ($LASTEXITCODE -ne 0) { Write-Error "wingetcreate submit fehlgeschlagen (ExitCode $LASTEXITCODE)." }
Write-Host "[PASS] WinGet Pull Request erfolgreich eingereicht." -ForegroundColor Green
