<#
.SYNOPSIS
  AegisHorizon Master "Publish All" Orchestrator.
  Safe execution order:
    1. verify_release.ps1 -StrictRelease
    2. publish_github.ps1
    3. publish_winget.ps1 & publish_pad.ps1
    4. publish_msstore.ps1
  Aborts immediately on any failure. Supports -DryRun for zero-risk preflight verification.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [switch]$DryRun,
  [switch]$SkipMsStore,
  [switch]$SkipWinGet
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

function Invoke-PublishStep([string]$Label, [string]$ScriptPath, [string[]]$ExtraArgs) {
  Write-Host "`n>>> $Label" -ForegroundColor Cyan
  $pwshArgs = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $ScriptPath) + $ExtraArgs
  & powershell @pwshArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[ABBRUCH] Schritt '$Label' fehlgeschlagen (ExitCode $LASTEXITCODE)." -ForegroundColor Red
    exit $LASTEXITCODE
  }
}

$CommonArgs = @("-Version", $Version)
if ($DryRun) { $CommonArgs += "-DryRun" }

Write-Host "============================================================================" -ForegroundColor Cyan
Write-Host " AegisHorizon Master Publish All (v$Version) [DryRun=$DryRun]" -ForegroundColor Cyan
Write-Host "============================================================================" -ForegroundColor Cyan

Invoke-PublishStep "1/5 Strict Release Gate (verify_release.ps1)" (Join-Path $Root "release\verify_release.ps1") @("-StrictRelease")
Invoke-PublishStep "2/5 GitHub Releases (publish_github.ps1)" (Join-Path $PSScriptRoot "publish_github.ps1") $CommonArgs
Invoke-PublishStep "3/5 Software-Portale PAD 4.0 (publish_pad.ps1)" (Join-Path $PSScriptRoot "publish_pad.ps1") $CommonArgs

if (-not $SkipWinGet) {
  Invoke-PublishStep "4/5 WinGet Package Manager (publish_winget.ps1)" (Join-Path $PSScriptRoot "publish_winget.ps1") $CommonArgs
}
if (-not $SkipMsStore) {
  Invoke-PublishStep "5/5 Microsoft Store (publish_msstore.ps1)" (Join-Path $PSScriptRoot "publish_msstore.ps1") $CommonArgs
}

Write-Host "`n[PASS] Master Publish All abgeschlossen (DryRun=$DryRun)." -ForegroundColor Green
exit 0
