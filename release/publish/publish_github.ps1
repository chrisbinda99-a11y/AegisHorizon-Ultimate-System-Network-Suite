<#
.SYNOPSIS
  AegisHorizon 1-Click GitHub Release Publisher (gh CLI).
  Creates tag v<Version> and uploads Portable EXE, Native WPF EXE, Setup EXE, Portable Bundle ZIP, SHA256SUMS.txt & SBOMs.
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
$Tag = "v$Version"
$Repo = "chrisbinda99-a11y/AegisHorizon"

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

Write-Host "=== [GitHub Releases] Preflight ($Tag) [DryRun=$DryRun] ===" -ForegroundColor Cyan

$GhCmd = Get-Command gh -ErrorAction SilentlyContinue
if (-not $GhCmd) {
  Write-Host "[FEHLT] GitHub CLI (gh) ist nicht installiert. Installation: winget install GitHub.cli" -ForegroundColor Red
  exit 2
}

# Hard IP-Protection Blocklist: Portable/Native binaries are strictly excluded from public GitHub releases.
$ProtectedPortablePatterns = @('*Portable*.exe', '*Native*.exe', '*Portable*.zip')

function Test-IsProtectedPortableAsset([string]$FilePath) {
  $name = [System.IO.Path]::GetFileName($FilePath)
  foreach ($pat in $ProtectedPortablePatterns) {
    if ($name -like $pat) { return $true }
  }
  return $false
}

$CandidateArtifacts = @(
  (Join-Path $DistDir "AegisHorizon_v${Version}_Portable_x64.exe"),
  (Join-Path $DistDir "AegisHorizon_v${Version}_NativeWPF_x64.exe"),
  (Join-Path $DistDir "AegisHorizon_v${Version}_Portable_Bundle.zip"),
  (Join-Path $DistDir "AegisHorizon_v${Version}_Setup_x64.exe"),
  (Join-Path $DistDir "SHA256SUMS.txt"),
  (Join-Path $DistDir "sbom.cdx.json"),
  (Join-Path $DistDir "sbom.spdx.json")
)

$AllowedArtifacts = @()
foreach ($cand in $CandidateArtifacts) {
  if (Test-IsProtectedPortableAsset $cand) {
    Write-Host "[PROTECTED] Skipping Portable binary for GitHub upload: $([System.IO.Path]::GetFileName($cand))" -ForegroundColor Magenta
    continue
  }
  if (Test-Path $cand) {
    $AllowedArtifacts += $cand
  }
}

$RequiredNonPortable = @(
  (Join-Path $DistDir "SHA256SUMS.txt"),
  (Join-Path $DistDir "sbom.cdx.json"),
  (Join-Path $DistDir "sbom.spdx.json")
)
$Missing = @($RequiredNonPortable | Where-Object { -not (Test-Path $_) })
if (@($Missing).Count -gt 0) {
  Write-Host "[FEHLT] Release-Artefakte fehlen (bitte zuerst 1-CLICK_BUILD_ALL.bat ausfuehren):" -ForegroundColor Red
  $Missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
  exit 3
}

$HasToken = -not [string]::IsNullOrWhiteSpace($env:GITHUB_TOKEN)
if (-not $HasToken) {
  & gh auth status 2>$null
  if ($LASTEXITCODE -ne 0) {
    Write-Host "[FEHLT] Keine GitHub-Authentifizierung aktiv. Fuehre 'gh auth login' aus oder hinterlege GITHUB_TOKEN in .env.local." -ForegroundColor Red
    exit 4
  }
}

Write-Host "[OK] gh CLI & $(@($AllowedArtifacts).Count) erlaubte Nicht-Portable-Artefakte verifiziert (Portable-Binaries geschuetzt, Token redigiert)." -ForegroundColor Green

if ($DryRun) {
  Write-Host "[DRY-RUN] Wuerde ausfuehren: gh release create $Tag --repo $Repo --title `"AegisHorizon $Tag`" --notes-file CHANGELOG.md <$(@($AllowedArtifacts).Count) Dateien>" -ForegroundColor Yellow
  exit 0
}

Push-Location $Root
try {
  $ghArgs = @("release", "create", $Tag, "--repo", $Repo, "--title", "AegisHorizon - Ultimate System & Network Suite $Tag", "--notes-file", (Join-Path $Root "CHANGELOG.md")) + $AllowedArtifacts
  & gh @ghArgs
  if ($LASTEXITCODE -ne 0) { Write-Error "gh release create fehlgeschlagen (ExitCode $LASTEXITCODE)." }
  Write-Host "[PASS] GitHub Release $Tag erfolgreich veroeffentlicht (ohne geschuetzte Portable-Binaries)." -ForegroundColor Green
} finally {
  Pop-Location
}
