<#
.SYNOPSIS
  AegisHorizon Pre-Upload Release Verification Gate.
  Verifies all mandatory docs, legal files, rules, version parity across all manifests, XML/JSON well-formedness,
  PAD 4.0 character limits, zero placeholders, anti-UPX integrity, and strict release hash readiness (-StrictRelease).
#>
[CmdletBinding()]
param(
  [switch]$StrictRelease
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Failures = @()

$RequiredFiles = @(
  "README.md",
  "LICENSE",
  "SECURITY.md",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  ".gitattributes",
  "1-CLICK_BUILD_ALL.bat",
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
  "native-wpf/src/AegisHorizon/Services/FirmwareEngine.cs",
  "native-wpf/src/AegisHorizon/Services/TrayIconService.cs",
  "release/PLATFORM_DESCRIPTIONS_DE_EN.md",
  "release/GITHUB_REPO_META.md",
  "release/sync_release_manifests.ps1",
  "release/publish/publish_github.ps1",
  "release/publish/publish_winget.ps1",
  "release/publish/publish_pad.ps1",
  "release/publish/publish_msstore.ps1",
  "release/publish/publish_all.ps1",
  "release/publish/PUBLISH_ALL_DRYRUN.bat",
  "release/portals/pad_file.xml",
  "release/portals/SUBMISSION_KIT_DE_EN.md",
  "release/msstore/AppxManifest.xml",
  "release/msstore/STORE_LISTING_DE_EN.md",
  "release/winget/AegisHorizon.Suite.yaml",
  "release/winget/AegisHorizon.Suite.installer.yaml",
  "release/winget/AegisHorizon.Suite.locale.de-DE.yaml",
  "release/winget/AegisHorizon.Suite.locale.en-US.yaml",
  "release/scoop/aegishorizon.json",
  "release/chocolatey/aegishorizon.nuspec"
)

Write-Host "=== AegisHorizon Upload Safety Verification [StrictRelease=$StrictRelease] ===" -ForegroundColor Cyan

foreach ($rel in $RequiredFiles) {
  $full = Join-Path $Root $rel
  if (-not (Test-Path $full)) {
    $Failures += "Missing required file: $rel"
  }
}

# 1. Verify Zero External Font Requests in index.html
$IndexHtml = Get-Content -Path (Join-Path $Root "index.html") -Raw
if ($IndexHtml -match 'fonts\.googleapis\.com|fonts\.gstatic\.com') {
  $Failures += "External Google Fonts link detected in index.html (violates Zero-External-Requests)"
}

# 2. Verify JSON validity & extract authoritative version from package.json
$PkgObj = $null
foreach ($jsonRel in @("package.json", "rules/privacy_os.json", "rules/browser_policies.json", "rules/pc_doctor.json", "rules/zero_breakage_whitelist.json", "release/scoop/aegishorizon.json")) {
  $full = Join-Path $Root $jsonRel
  if (Test-Path $full) {
    try {
      $parsed = Get-Content -Path $full -Raw | ConvertFrom-Json
      if ($jsonRel -eq "package.json") { $PkgObj = $parsed }
    } catch {
      $Failures += "Invalid JSON in ${jsonRel}: $($_.Exception.Message)"
    }
  }
}
$ExpectedVersion = if ($PkgObj) { [string]$PkgObj.version } else { "1.0.0" }

# 3. Verify XML validity, Version Parity & PAD 4.0 character limits
try {
  [xml]$padXml = Get-Content -Path (Join-Path $Root "release/portals/pad_file.xml") -Raw
  if ($padXml.XML_DIZ_INFO.Program_Info.Program_Version -ne $ExpectedVersion) {
    $Failures += "Version mismatch in pad_file.xml ($($padXml.XML_DIZ_INFO.Program_Info.Program_Version) != $ExpectedVersion)"
  }
  $limits = @{ Char_Desc_45 = 45; Char_Desc_80 = 80; Char_Desc_250 = 250; Char_Desc_450 = 450; Char_Desc_2000 = 2000 }
  foreach ($langNode in @($padXml.XML_DIZ_INFO.Program_Descriptions.English, $padXml.XML_DIZ_INFO.Program_Descriptions.German)) {
    if ($null -eq $langNode) {
      $Failures += "PAD XML missing English/German description block"
      continue
    }
    foreach ($kv in $limits.GetEnumerator()) {
      $descNode = $langNode.SelectSingleNode($kv.Key)
      if ($null -eq $descNode) {
        $Failures += "PAD XML missing required node $($kv.Key)"
        continue
      }
      $txt = [string]$descNode.InnerText
      if ($txt.Length -gt $kv.Value) {
        $Failures += "PAD XML $($kv.Key) exceeds limit ($($txt.Length) > $($kv.Value))"
      }
    }
  }
} catch {
  $Failures += "Invalid XML in release/portals/pad_file.xml: $($_.Exception.Message)"
}

try {
  [xml]$appxXml = Get-Content -Path (Join-Path $Root "release/msstore/AppxManifest.xml") -Raw
  if ($appxXml.Package.Identity.Version -ne "$ExpectedVersion.0") {
    $Failures += "Version mismatch in AppxManifest.xml ($($appxXml.Package.Identity.Version) != $ExpectedVersion.0)"
  }
} catch {
  $Failures += "Invalid XML in release/msstore/AppxManifest.xml: $($_.Exception.Message)"
}

try {
  [xml]$nuspecXml = Get-Content -Path (Join-Path $Root "release/chocolatey/aegishorizon.nuspec") -Raw
  if ($nuspecXml.package.metadata.version -ne $ExpectedVersion) {
    $Failures += "Version mismatch in aegishorizon.nuspec ($($nuspecXml.package.metadata.version) != $ExpectedVersion)"
  }
} catch {
  $Failures += "Invalid XML in release/chocolatey/aegishorizon.nuspec: $($_.Exception.Message)"
}

# 3b. Validate strict XML well-formedness across ALL .xaml, .xml, .csproj, .manifest & .nuspec files (prevents WPF MC3000)
$AllXmlFiles = @(Get-ChildItem -Path $Root -Recurse -File -Include *.xaml, *.xml, *.csproj, *.manifest, *.nuspec -ErrorAction SilentlyContinue | Where-Object {
  $_.FullName -notmatch '(\\|/)(node_modules|dist|\.git|bin|obj)(\\|/)'
})
foreach ($xf in $AllXmlFiles) {
  $relXf = $xf.FullName.Substring($Root.Length).TrimStart('\', '/')
  try {
    [void][xml](Get-Content -Path $xf.FullName -Raw)
  } catch {
    $Failures += "XML/XAML syntax error in ${relXf}: $($_.Exception.Message)"
  }
}

$SetupIss = Get-Content -Path (Join-Path $Root "build-exe/setup.iss") -Raw
if ($SetupIss -notmatch [regex]::Escape("#define MyAppVersion `"$ExpectedVersion`"")) {
  $Failures += "Version mismatch in build-exe/setup.iss (expected $ExpectedVersion)"
}

foreach ($wgFile in @("release/winget/AegisHorizon.Suite.yaml", "release/winget/AegisHorizon.Suite.installer.yaml")) {
  $wgRaw = Get-Content -Path (Join-Path $Root $wgFile) -Raw
  if ($wgRaw -notmatch "PackageVersion:\s*$([regex]::Escape($ExpectedVersion))") {
    $Failures += "Version mismatch in $wgFile (expected $ExpectedVersion)"
  }
}

# 4. Placeholder & Secret Hygiene Scan
$CheckPlaceholderFiles = @(
  "README.md",
  "LICENSE",
  "SECURITY.md",
  "docs/MANUAL_DE.md",
  "docs/MANUAL_EN.md",
  "legal/EULA_AND_DISCLAIMER_DE_EN.md",
  "legal/PRIVACY.md",
  "legal/SECURITY.md",
  "legal/IMPRINT_TEMPLATE_DE.md",
  "release/portals/pad_file.xml",
  "release/msstore/STORE_LISTING_DE_EN.md",
  "release/GITHUB_REPO_META.md"
)
$PlaceholderRegex = if ($StrictRelease) {
  '\bTODO\b|\bFIXME\b|\bTBD\b|example\.com|(?<![0-9.])0\.0\.0(?![0-9.])|\[DEIN|\[YOUR|\[PUBLISHER|\[REPO|\[Beschreibung hier|\[Feature 1\]'
} else {
  '\bTODO\b|\bFIXME\b|\[DEIN|\[YOUR|\[PUBLISHER|\[REPO|\[Beschreibung hier|\[Feature 1\]'
}
foreach ($rel in $CheckPlaceholderFiles) {
  $full = Join-Path $Root $rel
  if (Test-Path $full) {
    $docLines = (Get-Content -Path $full -Raw) -split "`r?`n"
    $docLineNo = 0
    foreach ($docLine in $docLines) {
      $docLineNo++
      if ($docLine -match $PlaceholderRegex) {
        $Failures += "Forbidden placeholder detected in $rel (L${docLineNo}: '$($Matches[0])')"
        break
      }
    }
  }
}

# 4b. Windows Build-Hardening, 7-Bit-ASCII, Batch-Escaping & PowerShell 5.1 AST Checks
$BuildPs1 = Get-Content -Path (Join-Path $Root "build-exe/build_exe.ps1") -Raw
if ($BuildPs1 -notmatch '\[\&\^%!\(\)\]') {
  $Failures += "build-exe/build_exe.ps1 missing Windows cmd.exe special-character path check ([&^%!()])"
}
if ($BuildPs1 -notmatch 'Test-EsbuildExecutable' -or $BuildPs1 -notmatch 'ApproveEsbuild') {
  $Failures += "build-exe/build_exe.ps1 missing esbuild allowScripts probe / -ApproveEsbuild handler"
}
if ($BuildPs1 -notmatch 'node_modules\\typescript\\bin\\tsc') {
  $Failures += "build-exe/build_exe.ps1 should invoke TypeScript directly via node (avoiding .cmd shim path bugs)"
}

$AllWinScripts = @(Get-ChildItem -Path $Root -Recurse -File -Include *.ps1, *.bat -ErrorAction SilentlyContinue | Where-Object {
  $_.FullName -notmatch '(\\|/)(node_modules|dist|\.git|bin|obj)(\\|/)'
})
foreach ($scr in $AllWinScripts) {
  $relScr = $scr.FullName.Substring($Root.Length).TrimStart('\', '/')
  $rawBytes = [System.IO.File]::ReadAllBytes($scr.FullName)
  $nonAsciiCount = @($rawBytes | Where-Object { $_ -gt 0x7F }).Count
  if ($nonAsciiCount -gt 0) {
    $Failures += "Non-ASCII byte (>0x7F) detected in $relScr ($nonAsciiCount byte(s) - breaks PowerShell 5.1 / cmd.exe)"
  }

  if ($scr.Extension -ieq ".ps1") {
    $tokens = $null
    $parseErrors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($scr.FullName, [ref]$tokens, [ref]$parseErrors)
    if (@($parseErrors).Count -gt 0) {
      foreach ($pe in @($parseErrors)) {
        $Failures += "PowerShell AST syntax error in ${relScr} (L$($pe.Extent.StartLineNumber)): $($pe.Message)"
      }
    }
  } elseif ($scr.Extension -ieq ".bat") {
    $batRaw = [System.IO.File]::ReadAllText($scr.FullName)
    if ($batRaw -notmatch 'setlocal\s+EnableExtensions') {
      $Failures += "$relScr must use 'setlocal EnableExtensions' (without EnableDelayedExpansion)"
    }
    if ($batRaw -match 'EnableDelayedExpansion') {
      $Failures += "$relScr must NOT use EnableDelayedExpansion (breaks paths containing '!')"
    }
    if ($batRaw -match '(?<!["=])%~dp0') {
      $Failures += "$relScr contains unquoted %~dp0 reference"
    }
    $lineNum = 0
    foreach ($batLine in ($batRaw -split "`r?`n")) {
      $lineNum++
      if ($batLine -match '^\s*(echo|title)\b' -and $batLine -match '(?<!\^)&') {
        $Failures += "Unescaped '&' in echo/title line of $relScr (L$lineNum)"
      }
    }
  }
}

# 5. Check built EXEs & StrictRelease synced hashes if dist exists
$DistDir = Join-Path $Root "dist"
if (Test-Path $DistDir) {
  $Exes = @(Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*.exe" -ErrorAction SilentlyContinue)
  foreach ($exe in $Exes) {
    $bytes = [System.IO.File]::ReadAllBytes($exe.FullName)
    $ascii = [System.Text.Encoding]::ASCII.GetString($bytes)
    if ($ascii.Contains("UPX0") -or $ascii.Contains("UPX1")) {
      $Failures += "UPX packer signature detected in $($exe.Name) - FORBIDDEN!"
    }
  }
}

if ($StrictRelease) {
  $StrictArtifacts = @(
    "dist/SHA256SUMS.txt",
    "dist/sbom.cdx.json",
    "dist/upload-ready/winget/AegisHorizon.Suite.installer.yaml",
    "dist/upload-ready/scoop/aegishorizon.json",
    "dist/upload-ready/chocolatey/tools/chocolateyinstall.ps1",
    "dist/upload-ready/msstore/Assets/StoreLogo.png"
  )
  foreach ($strictRel in $StrictArtifacts) {
    $full = Join-Path $Root $strictRel
    if (-not (Test-Path $full)) {
      $Failures += "StrictRelease missing synced release artifact: $strictRel"
    } elseif ($strictRel -match '\.(yaml|json|ps1)$') {
      $raw = Get-Content -Path $full -Raw
      if ($raw -match '0000000000000000000000000000000000000000000000000000000000000000') {
        $Failures += "StrictRelease zero SHA-256 hash remaining in $strictRel"
      }
    }
  }
}

# 6. IP Protection, Public/Dev Channel, Zero-Debug-Artifacts, Proprietary License & GitHub-Exclude Gates
$ActiveChannel = if ($env:AEGIS_BUILD_CHANNEL) { $env:AEGIS_BUILD_CHANNEL } else { "public" }

# 6a & 6b. Zero-Publish-Leak & Zero-Debug-Artifacts (.map / .pdb) in Public dist/
if ((Test-Path $DistDir) -and ($ActiveChannel -ne "internal-dev")) {
  $DebugLeakFiles = @(Get-ChildItem -Path $DistDir -Recurse -File -Include "*.map","*.pdb" -ErrorAction SilentlyContinue)
  if (@($DebugLeakFiles).Count -gt 0) {
    foreach ($dbg in $DebugLeakFiles) {
      $Failures += "Zero-Debug-Artifacts-Check failed: $($dbg.Name) found in public dist/"
    }
  }

  $AssetsDir = Join-Path $DistDir "assets"
  if (Test-Path $AssetsDir) {
    $ForbiddenPublishTokens = @(
      "publish_all.ps1",
      "publish_msstore.ps1",
      "MSSTORE_CLIENT_SECRET",
      "1-Klick Store-Publish-Engine",
      "Release & Publish"
    )
    $JsBundles = @(Get-ChildItem -Path $AssetsDir -Filter "*.js" -File -ErrorAction SilentlyContinue)
    foreach ($jsFile in $JsBundles) {
      $jsRaw = [System.IO.File]::ReadAllText($jsFile.FullName)
      foreach ($tok in $ForbiddenPublishTokens) {
        if ($jsRaw.Contains($tok)) {
          $Failures += "Zero-Publish-Leak-Check failed: forbidden token '$tok' leaked into public bundle $($jsFile.Name)"
        }
      }
    }
  }
}

# 6c. Proprietary License Consistency Gate (All Rights Reserved)
if ($null -eq $PkgObj -or ($PkgObj.private -ne $true)) {
  $Failures += "License-Check failed: package.json must set private: true"
}
if ($null -eq $PkgObj -or ([string]$PkgObj.license -ne "SEE LICENSE IN LICENSE")) {
  $Failures += "License-Check failed: package.json must set license to 'SEE LICENSE IN LICENSE'"
}
$LicenseTxt = Get-Content -Path (Join-Path $Root "LICENSE") -Raw
if ($LicenseTxt -notmatch 'All Rights Reserved' -or $LicenseTxt -notmatch 'Proprietary') {
  $Failures += "License-Check failed: LICENSE must declare Proprietary License / All Rights Reserved"
}
if ($LicenseTxt -match '(?m)^MIT License\b') {
  $Failures += "License-Check failed: legacy MIT License header still present in LICENSE"
}
$ThirdPartyPath = Join-Path $Root "legal/THIRD_PARTY_NOTICES.md"
if (-not (Test-Path $ThirdPartyPath) -or ((Get-Item $ThirdPartyPath).Length -lt 100)) {
  $Failures += "License-Check failed: legal/THIRD_PARTY_NOTICES.md missing or empty"
}
foreach ($licCheckFile in @(
  "release/portals/pad_file.xml",
  "release/scoop/aegishorizon.json",
  "release/winget/AegisHorizon.Suite.locale.de-DE.yaml",
  "release/winget/AegisHorizon.Suite.locale.en-US.yaml"
)) {
  $licRaw = Get-Content -Path (Join-Path $Root $licCheckFile) -Raw
  if ($licRaw -notmatch 'Proprietary') {
    $Failures += "License-Check failed: $licCheckFile does not specify Proprietary license"
  }
  if ($licRaw -match 'License:\s*MIT|"license":\s*"MIT"|Open Source \(MIT\)') {
    $Failures += "License-Check failed: legacy MIT license string detected in $licCheckFile"
  }
}

# 6d. GitHub Portable Exclude Gate
$PubGithubPs1 = Get-Content -Path (Join-Path $Root "release/publish/publish_github.ps1") -Raw
if ($PubGithubPs1 -notmatch '\[PROTECTED\] Skipping Portable binary for GitHub upload' -or $PubGithubPs1 -notmatch '\*Portable\*\.exe') {
  $Failures += "GitHub-Exclude-Check failed: release/publish/publish_github.ps1 missing Portable binary blocklist guard"
}
$WorkflowYml = Get-Content -Path (Join-Path $Root ".github/workflows/release.yml") -Raw
if ($WorkflowYml -notmatch 'AEGIS_BUILD_CHANNEL:\s*public') {
  $Failures += "GitHub-Exclude-Check failed: .github/workflows/release.yml must enforce AEGIS_BUILD_CHANNEL: public"
}
$GhReleaseIdx = $WorkflowYml.IndexOf("softprops/action-gh-release")
if ($GhReleaseIdx -lt 0) {
  $Failures += "GitHub-Exclude-Check failed: .github/workflows/release.yml missing action-gh-release step"
} else {
  $GhReleaseBlock = $WorkflowYml.Substring($GhReleaseIdx)
  if ($GhReleaseBlock -match 'Portable|NativeWPF') {
    $Failures += "GitHub-Exclude-Check failed: .github/workflows/release.yml uploads protected Portable/Native binary in action-gh-release"
  }
}
foreach ($pubManifest in @(
  "release/portals/pad_file.xml",
  "release/scoop/aegishorizon.json",
  "release/winget/AegisHorizon.Suite.installer.yaml",
  "release/chocolatey/tools/chocolateyinstall.ps1"
)) {
  $mFull = Join-Path $Root $pubManifest
  if (Test-Path $mFull) {
    $mRaw = Get-Content -Path $mFull -Raw
    if ($mRaw -match 'releases/download/[^"''\s]*Portable') {
      $Failures += "GitHub-Exclude-Check failed: public manifest $pubManifest contains GitHub Portable EXE download URL"
    }
  }
}

# 6e. Clean-Room EXE Path-Scrubbing, Uninstall Hygiene & Zero-Trace Gate
foreach ($csprojRel in @(
  "build-exe/WebView2Launcher/AegisHorizon.Launcher.csproj",
  "native-wpf/src/AegisHorizon/AegisHorizon.csproj"
)) {
  $csRaw = Get-Content -Path (Join-Path $Root $csprojRel) -Raw
  if ($csRaw -notmatch '<Deterministic>true</Deterministic>' -or $csRaw -notmatch '<ContinuousIntegrationBuild\b[^>]*>true</ContinuousIntegrationBuild>' -or $csRaw -notmatch '<PathMap\b') {
    $Failures += "Clean-Room-Check failed: $csprojRel missing Deterministic/ContinuousIntegrationBuild/PathMap EXE path scrubbing"
  }
}
if ($SetupIss -notmatch '\[UninstallDelete\]' -or $SetupIss -notmatch '\{localappdata\}\\AegisHorizon') {
  $Failures += "Clean-Room-Check failed: build-exe/setup.iss missing [UninstallDelete] cleanup for {localappdata}\AegisHorizon"
}
if ($SetupIss -notmatch 'CloseApplications=yes' -or $SetupIss -notmatch 'RestartApplications=no') {
  $Failures += "Clean-Room-Check failed: build-exe/setup.iss must set CloseApplications=yes and RestartApplications=no"
}
$ImprintRaw = Get-Content -Path (Join-Path $Root "legal/IMPRINT_TEMPLATE_DE.md") -Raw
if ($ImprintRaw -match 'MIT-Lizenz|Open-Source-Projekt \(MIT\)') {
  $Failures += "Clean-Room-Check failed: legal/IMPRINT_TEMPLATE_DE.md still contains legacy MIT wording"
}
$StrayPromptDir = Join-Path $Root "public/assets/aistudio"
if (Test-Path $StrayPromptDir) {
  $StrayFiles = @(Get-ChildItem -Path $StrayPromptDir -Recurse -File -ErrorAction SilentlyContinue)
  if (@($StrayFiles).Count -gt 0) {
    $Failures += "Clean-Room-Check failed: stray uploaded attachment(s) remain under public/assets/aistudio/"
  }
}
$StrayEnv = Join-Path $Root ".env"
if (Test-Path $StrayEnv) {
  $Failures += "Clean-Room-Check failed: private .env file found in repository root"
}

if (@($Failures).Count -gt 0) {
  Write-Host "[FAIL] Release verification found $(@($Failures).Count) issue(s):" -ForegroundColor Red
  $Failures | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
  exit 1
}

Write-Host "[PASS] All docs, legal notices, rules, XML/JSON schemas, version parity ($ExpectedVersion), PAD limits, IP protection, Clean-Room, license & anti-UPX checks passed." -ForegroundColor Green
exit 0
