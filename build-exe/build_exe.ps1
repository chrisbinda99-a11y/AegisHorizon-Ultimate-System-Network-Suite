<#
.SYNOPSIS
  AegisHorizon v1.0.0 Universal 1-Click Windows EXE Generator.
  Builds React SPA + Native .NET 8 WebView2 Single-File Portable EXE + Inno Setup 6 Installer.
  Strictly prohibits UPX/obfuscation, embeds full PE metadata, generates SHA256SUMS.txt and CycloneDX/SPDX SBOMs.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [string]$SignCertThumbprint = "",
  [string]$TimestampUrl = "http://timestamp.digicert.com"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $Root "dist"
$LauncherDir = Join-Path $PSScriptRoot "WebView2Launcher"
$PublishDir = Join-Path $DistDir "launcher_publish"
$PortableExe = Join-Path $DistDir "AegisHorizon_v${Version}_Portable_x64.exe"
$SetupExe = Join-Path $DistDir "AegisHorizon_v${Version}_Setup_x64.exe"

Write-Host "[1/6] Preflight Toolchain Check..." -ForegroundColor Cyan
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js / npm fehlt. Installiere via: winget install OpenJS.NodeJS.LTS"
}
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  Write-Error ".NET 8 SDK fehlt. Installiere via: winget install Microsoft.DotNet.SDK.8"
}
$Iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
if (-not (Test-Path $Iscc)) {
  Write-Warning "Inno Setup 6 nicht gefunden unter $Iscc. Installiere via: winget install JRSoftware.InnoSetup"
}

Write-Host "[2/6] Building Frontend Production Bundle & Running Unit Tests..." -ForegroundColor Cyan
$PreservedNativeExes = @()
if (Test-Path $DistDir) {
  $NativeTempBackup = Join-Path ([System.IO.Path]::GetTempPath()) "aegishorizon_native_preserve"
  if (Test-Path $NativeTempBackup) { Remove-Item -Recurse -Force $NativeTempBackup }
  New-Item -ItemType Directory -Force -Path $NativeTempBackup | Out-Null
  foreach ($nat in (Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*_NativeWPF_x64.exe" -ErrorAction SilentlyContinue)) {
    Copy-Item -Path $nat.FullName -Destination (Join-Path $NativeTempBackup $nat.Name) -Force
    $PreservedNativeExes += $nat.Name
  }
}

Push-Location $Root
try {
  if (Test-Path (Join-Path $Root "package-lock.json")) {
    npm ci
  } else {
    npm install --legacy-peer-deps
  }
  if ($LASTEXITCODE -ne 0) { Write-Error "npm install fehlgeschlagen (ExitCode $LASTEXITCODE)." }
  npx --yes tsx --test src/core/suite.test.ts
  if ($LASTEXITCODE -ne 0) { Write-Error "Unit-Tests fehlgeschlagen (ExitCode $LASTEXITCODE)." }
  npm run build
  if ($LASTEXITCODE -ne 0) { Write-Error "Frontend-Build fehlgeschlagen (ExitCode $LASTEXITCODE)." }
} finally {
  Pop-Location
}

if ($PreservedNativeExes.Count -gt 0) {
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
  $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$icoSizes.Count)
  $offset = 6 + (16 * $icoSizes.Count)
  for ($i = 0; $i -lt $icoSizes.Count; $i++) {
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

dotnet publish (Join-Path $LauncherDir "AegisHorizon.Launcher.csproj") `
  -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true `
  -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:IncludeAllContentForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true `
  -p:DebugType=none `
  -p:Version=$Version `
  -o $PublishDir
if ($LASTEXITCODE -ne 0) { Write-Error "dotnet publish für WebView2Launcher fehlgeschlagen (ExitCode $LASTEXITCODE)." }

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

if ($SignCertThumbprint) {
  Write-Host "Signing artifacts via SignTool.exe..." -ForegroundColor Cyan
  foreach ($art in @($PortableExe, $SetupExe)) {
    if (Test-Path $art) {
      signtool sign /sha1 $SignCertThumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $art
    }
  }
}

Write-Host "[6/6] Generating SHA256SUMS.txt, CycloneDX & SPDX SBOMs..." -ForegroundColor Cyan
$HashLines = @()
$DistExes = Get-ChildItem -Path $DistDir -Filter "AegisHorizon_*.exe" -ErrorAction SilentlyContinue | Sort-Object Name
foreach ($art in $DistExes) {
  $h = Get-FileHash -Path $art.FullName -Algorithm SHA256
  $HashLines += "$($h.Hash.ToLowerInvariant())  $($art.Name)"
}
[System.IO.File]::WriteAllLines((Join-Path $DistDir "SHA256SUMS.txt"), $HashLines, [System.Text.UTF8Encoding]::new($false))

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
      licenses = @(@{ license = @{ id = "MIT" } })
    }
  }
  components = @(
    @{ type = "library"; name = "react"; version = "19.0.1"; licenses = @(@{ license = @{ id = "MIT" } }) },
    @{ type = "library"; name = "tailwindcss"; version = "4.3.3"; licenses = @(@{ license = @{ id = "MIT" } }) },
    @{ type = "library"; name = "lucide-react"; version = "0.546.0"; licenses = @(@{ license = @{ id = "ISC" } }) },
    @{ type = "library"; name = "Microsoft.Web.WebView2"; version = "1.0.2903.40" }
  )
} | ConvertTo-Json -Depth 6
$Cdx | Set-Content -Path (Join-Path $DistDir "sbom.cdx.json") -Encoding UTF8

$Spdx = @{
  spdxVersion = "SPDX-2.3"
  dataLicense = "CC0-1.0"
  SPDXID = "SPDXRef-DOCUMENT"
  name = "AegisHorizon-$Version"
  documentNamespace = "https://aegishorizon.local/spdx/$Version"
  creationInfo = @{ created = (Get-Date).ToUniversalTime().ToString("o"); creators = @("Tool: AegisHorizon-BuildPipeline") }
  packages = @(
    @{ name = "AegisHorizon"; SPDXID = "SPDXRef-App"; versionInfo = $Version; downloadLocation = "NOASSERTION"; licenseConcluded = "MIT" }
  )
} | ConvertTo-Json -Depth 5
$Spdx | Set-Content -Path (Join-Path $DistDir "sbom.spdx.json") -Encoding UTF8

Write-Host "Build completed successfully with zero UPX and full verification artifacts." -ForegroundColor Green
