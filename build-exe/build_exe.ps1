<#
.SYNOPSIS
  AegisHorizon v1.0.0 Universal 1-Click Windows EXE Generator.
  Builds React SPA + Native .NET 8 WebView2 Single-File Portable EXE + Inno Setup 6 Installer.
  Strictly prohibits UPX/obfuscation, embeds full PE metadata, generates SHA256SUMS.txt and CycloneDX/SPDX SBOMs.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [ValidateSet("public", "internal-dev")]
  [string]$BuildChannel = "public",
  [string]$SignCertThumbprint = "",
  [string]$TimestampUrl = "http://timestamp.digicert.com",
  [switch]$ApproveEsbuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $Root "dist"
$LauncherDir = Join-Path $PSScriptRoot "WebView2Launcher"
$PublishDir = Join-Path $DistDir "launcher_publish"
$PortableExe = Join-Path $DistDir "AegisHorizon_v${Version}_Portable_x64.exe"
$SetupExe = Join-Path $DistDir "AegisHorizon_v${Version}_Setup_x64.exe"

Write-Host "[1/6] Preflight Toolchain & Path Hygiene Check (Channel: $BuildChannel)..." -ForegroundColor Cyan
$env:AEGIS_BUILD_CHANNEL = $BuildChannel
$env:VITE_BUILD_CHANNEL = $BuildChannel

# Windows cmd.exe splits unescaped paths at &, ^, %, ! and breaks nested parentheses () in .cmd shims.
$WorkRoot = $Root
$TempJunction = $null
if ($Root -match '[&^%!()]') {
  Write-Warning "Projektpfad enthaelt Windows-cmd.exe-Sonderzeichen (&, ^, %, ! oder Klammern): $Root"
  Write-Warning "Empfehlung: Ordner fuer kuenftige Builds sauber umbenennen (z. B. C:\Dev\aegishorizon-suite)."
  $CandidateJunction = Join-Path ([System.IO.Path]::GetTempPath()) "aegis-build-$PID"
  try {
    if (Test-Path $CandidateJunction) {
      [System.IO.Directory]::Delete($CandidateJunction, $false)
    }
    New-Item -ItemType Junction -Path $CandidateJunction -Target $Root | Out-Null
    $WorkRoot = $CandidateJunction
    $TempJunction = $CandidateJunction
    Write-Host "  -> Sicherer temporaerer Build-Pfad (NTFS-Junction) aktiviert: $WorkRoot" -ForegroundColor Yellow
  } catch {
    if ($Root -match '[&^%!]') {
      Write-Error "Pfad enthaelt '&', '^', '%' oder '!' ('$Root') und temporaere NTFS-Junction konnte nicht erstellt werden ($($_.Exception.Message)). Bitte Ordner umbenennen (z. B. 'aegishorizon-suite') und erneut starten. / Path contains '&' - please rename folder (e.g. 'aegishorizon-suite')."
    }
    Write-Warning "Konnte keine temporaere NTFS-Junction anlegen; nutze direkten Node-Aufruf ohne .cmd-Shims."
  }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js fehlt. Installiere via: winget install OpenJS.NodeJS.LTS"
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Error "npm fehlt. Installiere Node.js LTS via: winget install OpenJS.NodeJS.LTS"
}
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  Write-Error ".NET 8 SDK fehlt. Installiere via: winget install Microsoft.DotNet.SDK.8"
}
$Iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
if (-not (Test-Path $Iscc)) {
  Write-Warning "Inno Setup 6 nicht gefunden unter $Iscc. Installiere via: winget install JRSoftware.InnoSetup"
}

function Test-EsbuildExecutable {
  param([string]$WorkingDir)
  Push-Location $WorkingDir
  try {
    & node --input-type=module -e "import esbuild from 'esbuild'; await esbuild.transform('const a = 1;'); process.exit(0);" 2>$null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  } finally {
    Pop-Location
  }
}

Write-Host "[2/6] Building Frontend Production Bundle & Running Unit Tests..." -ForegroundColor Cyan
$PreservedNativeExes = @()
$NativeTempBackup = $null
if (Test-Path $DistDir) {
  $NativeTempBackup = Join-Path ([System.IO.Path]::GetTempPath()) "aegishorizon_native_preserve"
  if (Test-Path $NativeTempBackup) { Remove-Item -Recurse -Force $NativeTempBackup }
  New-Item -ItemType Directory -Force -Path $NativeTempBackup | Out-Null
  foreach ($nat in (Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*_NativeWPF_x64.exe" -ErrorAction SilentlyContinue)) {
    Copy-Item -Path $nat.FullName -Destination (Join-Path $NativeTempBackup $nat.Name) -Force
    $PreservedNativeExes += $nat.Name
  }
}

Push-Location $WorkRoot
try {
  if (Test-Path (Join-Path $WorkRoot "package-lock.json")) {
    & npm ci
  } else {
    & npm install --legacy-peer-deps
  }
  if ($LASTEXITCODE -ne 0) { Write-Error "npm install fehlgeschlagen (ExitCode $LASTEXITCODE)." }

  # Verify esbuild binary is actually executable (catches npm v11+/Node v26 allowScripts block early)
  if (-not (Test-EsbuildExecutable -WorkingDir $WorkRoot)) {
    if ($ApproveEsbuild) {
      Write-Warning "esbuild-Binary blockiert (npm allowScripts). Fuehre Reparatur via -ApproveEsbuild aus..."
      $prevPref = $ErrorActionPreference
      $ErrorActionPreference = "Continue"
      try {
        & npm install-scripts approve esbuild 2>$null
      } catch {}
      $ErrorActionPreference = $prevPref
      & npm rebuild esbuild
      if ($LASTEXITCODE -ne 0 -or -not (Test-EsbuildExecutable -WorkingDir $WorkRoot)) {
        Write-Error "esbuild konnte trotz -ApproveEsbuild nicht aktiviert werden. Bitte manuell ausfuehren: npm install-scripts approve esbuild && npm rebuild esbuild"
      }
      Write-Host "  -> esbuild erfolgreich freigegeben und verifiziert." -ForegroundColor Green
    } else {
      Write-Error @"
esbuild-Binary ist nicht ausfuehrbar (vermutlich durch 'npm warn install-scripts' / allowScripts in Node.js v26+ blockiert).
Loesung (DE): Fuehre einmalig aus:
  npm install-scripts approve esbuild
  npm rebuild esbuild
Oder starte den Build direkt mit:
  build-exe\BUILD_EXE.bat -ApproveEsbuild
Solution (EN): Approve esbuild install scripts via 'npm install-scripts approve esbuild && npm rebuild esbuild' or pass '-ApproveEsbuild'.
"@
    }
  }

  # Invoke TypeScript, tsx, and Vite directly via node.exe (avoids Windows .cmd shim path-splitting bugs)
  $TscBin = Join-Path $WorkRoot "node_modules\typescript\bin\tsc"
  if (-not (Test-Path $TscBin)) { Write-Error "TypeScript-Compiler nicht gefunden unter '$TscBin'. Bitte 'npm install' pruefen." }
  & node $TscBin --noEmit
  if ($LASTEXITCODE -ne 0) { Write-Error "TypeScript-Check (tsc --noEmit) fehlgeschlagen (ExitCode $LASTEXITCODE)." }

  $TsxBin = Join-Path $WorkRoot "node_modules\tsx\dist\cli.mjs"
  if (Test-Path $TsxBin) {
    & node $TsxBin --test src/core/suite.test.ts src/core/windowsScripts.test.ts
  } else {
    & npx --yes tsx --test src/core/suite.test.ts src/core/windowsScripts.test.ts
  }
  if ($LASTEXITCODE -ne 0) { Write-Error "Unit-Tests fehlgeschlagen (ExitCode $LASTEXITCODE)." }

  $ViteBin = Join-Path $WorkRoot "node_modules\vite\bin\vite.js"
  if (-not (Test-Path $ViteBin)) { Write-Error "Vite-Binary nicht gefunden unter '$ViteBin'. Bitte 'npm install' pruefen." }
  & node $ViteBin build
  if ($LASTEXITCODE -ne 0) { Write-Error "Frontend-Build (vite build) fehlgeschlagen (ExitCode $LASTEXITCODE)." }

  if ($BuildChannel -eq "public") {
    $StaleDebugFiles = @(Get-ChildItem -Path $DistDir -Recurse -File -Include "*.map","*.pdb" -ErrorAction SilentlyContinue)
    foreach ($dbg in $StaleDebugFiles) {
      Remove-Item -Path $dbg.FullName -Force -ErrorAction SilentlyContinue
    }
  }
} finally {
  Pop-Location
  if ($TempJunction -and (Test-Path $TempJunction)) {
    # Directory.Delete($path, $false) removes ONLY the NTFS junction link and never touches target repo files.
    try { [System.IO.Directory]::Delete($TempJunction, $false) } catch {}
  }
}

if (@($PreservedNativeExes).Count -gt 0 -and $NativeTempBackup) {
  foreach ($natName in $PreservedNativeExes) {
    Copy-Item -Path (Join-Path $NativeTempBackup $natName) -Destination (Join-Path $DistDir $natName) -Force
  }
  Remove-Item -Recurse -Force $NativeTempBackup -ErrorAction SilentlyContinue
}

Write-Host "[3/6] Generating Multi-Size Windows App Icon (16..256px)..." -ForegroundColor Cyan
Add-Type -AssemblyName System.Drawing
$IconPath = Join-Path $PSScriptRoot "aegishorizon.ico"
$icoSizes = @(16, 32, 48, 256)
$pngBuffers = New-Object System.Collections.Generic.List[byte[]]
foreach ($sz in $icoSizes) {
  $bmp = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)
  $pad = [float]($sz * 0.08)
  $h = [float]($sz - 2 * $pad)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddPolygon([System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new([float]($sz * 0.50), [float]$pad),
    [System.Drawing.PointF]::new([float]($sz - $pad), [float]($pad + $h * 0.22)),
    [System.Drawing.PointF]::new([float]($sz - $pad * 1.3), [float]($pad + $h * 0.62)),
    [System.Drawing.PointF]::new([float]($sz * 0.50), [float]($sz - $pad)),
    [System.Drawing.PointF]::new([float]($pad * 1.3), [float]($pad + $h * 0.62)),
    [System.Drawing.PointF]::new([float]$pad, [float]($pad + $h * 0.22))
  ))
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    [System.Drawing.RectangleF]::new([float]0, [float]0, [float]$sz, [float]$sz),
    [System.Drawing.Color]::FromArgb(255, 14, 165, 233),
    [System.Drawing.Color]::FromArgb(255, 79, 70, 229),
    [float]45.0
  )
  $g.FillPath($grad, $path)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 224, 242, 254), [float][math]::Max(1.0, $sz * 0.04))
  $g.DrawPath($pen, $path)
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngBuffers.Add($ms.ToArray())
  $ms.Dispose(); $pen.Dispose(); $grad.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose()
}
$fs = [System.IO.File]::Create($IconPath)
$bw = New-Object System.IO.BinaryWriter($fs)
try {
  $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]@($icoSizes).Count)
  $offset = 6 + (16 * @($icoSizes).Count)
  for ($i = 0; $i -lt @($icoSizes).Count; $i++) {
    $dim = if ($icoSizes[$i] -ge 256) { [byte]0 } else { [byte]$icoSizes[$i] }
    $bytes = $pngBuffers[$i]
    $bw.Write($dim); $bw.Write($dim); $bw.Write([byte]0); $bw.Write([byte]0)
    $bw.Write([uint16]1); $bw.Write([uint16]32); $bw.Write([uint32]$bytes.Length); $bw.Write([uint32]$offset)
    $offset += $bytes.Length
  }
  foreach ($bytes in $pngBuffers) { $bw.Write($bytes) }
} finally {
  $bw.Dispose(); $fs.Dispose()
}

Write-Host "[4/6] Publishing Self-Contained .NET 8 WebView2 Single-File Portable EXE (NO UPX)..." -ForegroundColor Cyan
$EmbeddedWebDir = Join-Path $LauncherDir "wwwroot"
if (Test-Path $EmbeddedWebDir) { Remove-Item -Recurse -Force $EmbeddedWebDir }
New-Item -ItemType Directory -Force -Path $EmbeddedWebDir | Out-Null

$BuiltIndex = Join-Path $DistDir "index.html"
if (-not (Test-Path $BuiltIndex)) {
  Write-Error "Frontend index.html wurde nicht unter '$BuiltIndex' erzeugt."
}
Copy-Item -Path $BuiltIndex -Destination $EmbeddedWebDir -Force
if (Test-Path (Join-Path $DistDir "assets")) {
  Copy-Item -Path (Join-Path $DistDir "assets") -Destination (Join-Path $EmbeddedWebDir "assets") -Recurse -Force
}
foreach ($extraDir in @("rules", "docs", "legal")) {
  $srcExtra = Join-Path $Root $extraDir
  if (Test-Path $srcExtra) {
    Copy-Item -Path $srcExtra -Destination (Join-Path $EmbeddedWebDir $extraDir) -Recurse -Force
  }
}

$DotnetDebugType = if ($BuildChannel -eq "internal-dev") { "portable" } else { "none" }
$DotnetDebugSymbols = if ($BuildChannel -eq "internal-dev") { "true" } else { "false" }
$DotnetCiBuild = if ($BuildChannel -eq "internal-dev") { "false" } else { "true" }

dotnet publish (Join-Path $LauncherDir "AegisHorizon.Launcher.csproj") `
  -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true `
  -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:IncludeAllContentForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true `
  -p:AegisBuildChannel=$BuildChannel `
  -p:ContinuousIntegrationBuild=$DotnetCiBuild `
  -p:DebugType=$DotnetDebugType `
  -p:DebugSymbols=$DotnetDebugSymbols `
  -p:Version=$Version `
  -o $PublishDir
if ($LASTEXITCODE -ne 0) { Write-Error "dotnet publish fuer WebView2Launcher fehlgeschlagen (ExitCode $LASTEXITCODE)." }

if ($BuildChannel -eq "public") {
  $PubPdb = @(Get-ChildItem -Path $PublishDir -Recurse -File -Include "*.pdb","*.map" -ErrorAction SilentlyContinue)
  foreach ($f in $PubPdb) {
    Remove-Item -Path $f.FullName -Force -ErrorAction SilentlyContinue
  }
}

Copy-Item -Path (Join-Path $PublishDir "AegisHorizon.exe") -Destination $PortableExe -Force
if (-not (Test-Path $PortableExe) -or ((Get-Item $PortableExe).Length -lt 1MB)) {
  Write-Error "Erzeugte Portable EXE fehlt oder ist unerwartet klein: $PortableExe"
}

if (Test-Path $Iscc) {
  Write-Host "[5/6] Building Inno Setup 6 Windows Installer ($SetupExe)..." -ForegroundColor Cyan
  & $Iscc "/DMyAppVersion=$Version" (Join-Path $PSScriptRoot "setup.iss")
  if ($LASTEXITCODE -ne 0) { Write-Error "Inno Setup Build fehlgeschlagen (ExitCode $LASTEXITCODE)." }
} else {
  Write-Warning "Skipping Setup EXE because Inno Setup 6 is not installed."
}

$EffectiveThumbprint = if ($SignCertThumbprint) { $SignCertThumbprint } elseif ($env:AEGIS_SIGN_THUMBPRINT) { $env:AEGIS_SIGN_THUMBPRINT } else { "" }
if ($EffectiveThumbprint) {
  Write-Host "Signing artifacts via SignTool.exe..." -ForegroundColor Cyan
  foreach ($art in @($PortableExe, $SetupExe)) {
    if (Test-Path $art) {
      & signtool sign /sha1 $EffectiveThumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $art
      if ($LASTEXITCODE -ne 0) { Write-Error "SignTool fehlgeschlagen fuer $art (ExitCode $LASTEXITCODE)." }
    }
  }
}

Write-Host "[6/6] Generating SHA256SUMS.txt, Dynamic CycloneDX 1.5 & SPDX 2.3 SBOMs..." -ForegroundColor Cyan
$HashLines = @()
$DistExes = Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*.exe" -ErrorAction SilentlyContinue | Sort-Object Name
foreach ($art in $DistExes) {
  $h = Get-FileHash -Path $art.FullName -Algorithm SHA256
  $HashLines += "$($h.Hash.ToLowerInvariant())  $($art.Name)"
}
[System.IO.File]::WriteAllLines((Join-Path $DistDir "SHA256SUMS.txt"), $HashLines, [System.Text.UTF8Encoding]::new($false))

$PkgJson = Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json
$CdxComponents = New-Object System.Collections.Generic.List[object]
foreach ($depProp in $PkgJson.dependencies.PSObject.Properties) {
  $cleanVer = ($depProp.Value -replace '^[\^~]', '')
  $CdxComponents.Add(@{
    type = "library"
    name = $depProp.Name
    version = $cleanVer
    purl = "pkg:npm/$($depProp.Name)@$cleanVer"
  })
}
$CdxComponents.Add(@{
  type = "library"
  name = "Microsoft.Web.WebView2"
  version = "1.0.2903.40"
  purl = "pkg:nuget/Microsoft.Web.WebView2@1.0.2903.40"
})

$Cdx = @{
  bomFormat = "CycloneDX"
  specVersion = "1.5"
  version = 1
  metadata = @{
    timestamp = (Get-Date).ToUniversalTime().ToString("o")
    component = @{
      type = "application"
      name = "AegisHorizon"
      version = $Version
      licenses = @(@{ license = @{ name = "Proprietary (All Rights Reserved)" } })
    }
  }
  components = $CdxComponents
} | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText((Join-Path $DistDir "sbom.cdx.json"), $Cdx, [System.Text.UTF8Encoding]::new($false))

$Spdx = @{
  spdxVersion = "SPDX-2.3"
  dataLicense = "CC0-1.0"
  SPDXID = "SPDXRef-DOCUMENT"
  name = "AegisHorizon-$Version"
  documentNamespace = "https://github.com/chrisbinda99-a11y/AegisHorizon/spdx/$Version"
  creationInfo = @{ created = (Get-Date).ToUniversalTime().ToString("o"); creators = @("Tool: AegisHorizon-BuildPipeline") }
  packages = @(
    @{ name = "AegisHorizon"; SPDXID = "SPDXRef-App"; versionInfo = $Version; downloadLocation = "https://github.com/chrisbinda99-a11y/AegisHorizon/releases/tag/v$Version"; licenseConcluded = "LicenseRef-Proprietary-AllRightsReserved" }
  )
} | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText((Join-Path $DistDir "sbom.spdx.json"), $Spdx, [System.Text.UTF8Encoding]::new($false))

Write-Host "Build completed successfully with zero UPX and full verification artifacts." -ForegroundColor Green
