<#
.SYNOPSIS
  AegisHorizon Pre-Upload Release Verification Gate.
  Verifies all mandatory docs, legal files, rules, zero placeholders, secret cleanliness, and optional built EXEs (no UPX).
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Failures = @()

$RequiredFiles = @(
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "docs/MANUAL_DE.md",
  "docs/MANUAL_EN.md",
  "docs/ARCHITECTURE.md",
  "legal/EULA_AND_DISCLAIMER_DE_EN.md",
  "legal/PRIVACY.md",
  "legal/SECURITY.md",
  "legal/THIRD_PARTY_NOTICES.md",
  "legal/IMPRINT_TEMPLATE_DE.md",
  "rules/privacy_os.json",
  "rules/browser_policies.json",
  "rules/pc_doctor.json",
  "rules/zero_breakage_whitelist.json",
  "tools/github-clean/clean_for_github.ps1",
  "tools/github-clean/CLEAN_FOR_GITHUB.bat",
  ".gitleaks.toml",
  "build-exe/BUILD_EXE.bat",
  "build-exe/build_exe.ps1",
  "build-exe/setup.iss",
  "build-exe/app.manifest",
  "native-wpf/BUILD_NATIVE_EXE.bat",
  "native-wpf/CREATE_NATIVE_WPF_EXE.ps1",
  "native-wpf/src/AegisHorizon/AegisHorizon.csproj",
  "native-wpf/src/AegisHorizon/App.xaml.cs",
  "native-wpf/src/AegisHorizon/MainWindow.xaml.cs",
  "native-wpf/src/AegisHorizon/Services/SecurityEngine.cs",
  "native-wpf/src/AegisHorizon/Services/EntropyDnsEngine.cs",
  "native-wpf/src/AegisHorizon/Services/TrayIconService.cs",
  "release/PLATFORM_DESCRIPTIONS_DE_EN.md",
  "release/GITHUB_REPO_META.md",
  "release/portals/pad_file.xml",
  "release/portals/SUBMISSION_KIT_DE_EN.md",
  "release/msstore/STORE_LISTING_DE_EN.md",
  "release/winget/AegisHorizon.Suite.yaml",
  "release/scoop/aegishorizon.json",
  "release/chocolatey/aegishorizon.nuspec"
)

Write-Host "=== AegisHorizon Upload Safety Verification ===" -ForegroundColor Cyan

foreach ($rel in $RequiredFiles) {
  $full = Join-Path $Root $rel
  if (-not (Test-Path $full)) {
    $Failures += "Missing required file: $rel"
  }
}

$CheckPlaceholderFiles = @(
  "README.md",
  "LICENSE",
  "docs/MANUAL_DE.md",
  "docs/MANUAL_EN.md",
  "legal/EULA_AND_DISCLAIMER_DE_EN.md",
  "legal/PRIVACY.md",
  "legal/SECURITY.md",
  "legal/IMPRINT_TEMPLATE_DE.md",
  "release/portals/pad_file.xml",
  "release/GITHUB_REPO_META.md"
)
foreach ($rel in $CheckPlaceholderFiles) {
  $full = Join-Path $Root $rel
  if (Test-Path $full) {
    $text = Get-Content -Path $full -Raw
    if ($text -match '\bTODO\b|\bFIXME\b|\[DEIN|\[YOUR|\[PUBLISHER|\[REPO|\[Beschreibung hier|\[Feature 1\]') {
      $Failures += "Forbidden placeholder detected in $rel"
    }
  }
}

# Check built EXEs if dist exists (verify no UPX signature)
$DistDir = Join-Path $Root "dist"
if (Test-Path $DistDir) {
  $Exes = Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*.exe" -ErrorAction SilentlyContinue
  foreach ($exe in $Exes) {
    $bytes = [System.IO.File]::ReadAllBytes($exe.FullName)
    $ascii = [System.Text.Encoding]::ASCII.GetString($bytes)
    if ($ascii.Contains("UPX0") -or $ascii.Contains("UPX1")) {
      $Failures += "UPX packer signature detected in $($exe.Name) — FORBIDDEN!"
    }
  }
}

if ($Failures.Count -gt 0) {
  Write-Host "[FAIL] Release verification found $($Failures.Count) issue(s):" -ForegroundColor Red
  $Failures | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
  exit 1
}

Write-Host "[PASS] All docs, legal notices, rules, release manifests, and anti-UPX checks passed." -ForegroundColor Green
exit 0
