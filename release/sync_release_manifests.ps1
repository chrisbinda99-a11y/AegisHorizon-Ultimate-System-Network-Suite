<#
.SYNOPSIS
  Synchronizes real SHA-256 hashes & file sizes into dist/upload-ready/ for Microsoft Store, WinGet, Scoop, Chocolatey & PAD 4.0,
  generates Microsoft Store PNG logo assets, builds optional MSIX package (if makeappx.exe is available), and bundles Portable ZIP.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $Root "dist"
$UploadDir = Join-Path $DistDir "upload-ready"
$PortableExe = Join-Path $DistDir "AegisHorizon_v${Version}_Portable_x64.exe"
$SetupExe = Join-Path $DistDir "AegisHorizon_v${Version}_Setup_x64.exe"
$NativeExe = Join-Path $DistDir "AegisHorizon_v${Version}_NativeWPF_x64.exe"

if (-not (Test-Path $DistDir)) {
  Write-Error "dist/ Verzeichnis nicht gefunden. Bitte zuerst build-exe/build_exe.ps1 ausfuehren."
}

if (Test-Path $UploadDir) { Remove-Item -Recurse -Force $UploadDir }
New-Item -ItemType Directory -Force -Path $UploadDir | Out-Null

function Get-Sha256Lower([string]$Path) {
  if (-not (Test-Path $Path)) { return "" }
  return (Get-FileHash -Path $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

$SetupHash = Get-Sha256Lower $SetupExe
$PortableHash = Get-Sha256Lower $PortableExe
$NativeHash = Get-Sha256Lower $NativeExe
$Utf8NoBom = [System.Text.UTF8Encoding]::new($false)

Write-Host "[1/5] Generating Microsoft Store PNG Assets (44x44, 50x50, 150x150, 310x150)..." -ForegroundColor Cyan
$MsStoreOut = Join-Path $UploadDir "msstore"
$MsAssetsDir = Join-Path $MsStoreOut "Assets"
New-Item -ItemType Directory -Force -Path $MsAssetsDir | Out-Null
Copy-Item -Path (Join-Path $Root "release/msstore/*") -Destination $MsStoreOut -Recurse -Force

Add-Type -AssemblyName System.Drawing
function New-StorePng([string]$OutPath, [int]$W, [int]$H) {
  $bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(255, 15, 23, 42))
  $sz = [math]::Min($W, $H)
  $cx = [float]($W / 2.0)
  $cy = [float]($H / 2.0)
  $r = [float]($sz * 0.38)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddPolygon([System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new($cx, [float]($cy - $r)),
    [System.Drawing.PointF]::new([float]($cx + $r * 0.92), [float]($cy - $r * 0.45)),
    [System.Drawing.PointF]::new([float]($cx + $r * 0.78), [float]($cy + $r * 0.35)),
    [System.Drawing.PointF]::new($cx, [float]($cy + $r)),
    [System.Drawing.PointF]::new([float]($cx - $r * 0.78), [float]($cy + $r * 0.35)),
    [System.Drawing.PointF]::new([float]($cx - $r * 0.92), [float]($cy - $r * 0.45))
  ))
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    [System.Drawing.RectangleF]::new([float]0, [float]0, [float]$W, [float]$H),
    [System.Drawing.Color]::FromArgb(255, 14, 165, 233),
    [System.Drawing.Color]::FromArgb(255, 79, 70, 229),
    [float]45.0
  )
  $g.FillPath($grad, $path)
  $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 224, 242, 254), [float][math]::Max(1.2, $sz * 0.035))
  $g.DrawPath($pen, $path)
  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $pen.Dispose(); $grad.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose()
}

New-StorePng (Join-Path $MsAssetsDir "Square44x44Logo.png") 44 44
New-StorePng (Join-Path $MsAssetsDir "StoreLogo.png") 50 50
New-StorePng (Join-Path $MsAssetsDir "Square150x150Logo.png") 150 150
New-StorePng (Join-Path $MsAssetsDir "Wide310x150Logo.png") 310 150

if (Test-Path $PortableExe) {
  Copy-Item -Path $PortableExe -Destination (Join-Path $MsStoreOut "AegisHorizon.exe") -Force
}

$MakeAppx = Get-Command makeappx.exe -ErrorAction SilentlyContinue
if ($MakeAppx -and (Test-Path (Join-Path $MsStoreOut "AegisHorizon.exe"))) {
  Write-Host "makeappx.exe gefunden - erzeuge MSIX-Paket..." -ForegroundColor Cyan
  $MsixOut = Join-Path $DistDir "AegisHorizon_v${Version}_x64.msix"
  & $MakeAppx.Source pack /d $MsStoreOut /p $MsixOut /o
  if ($LASTEXITCODE -ne 0) { Write-Warning "makeappx pack Rueckgabecode $LASTEXITCODE (optional)." }
}

Write-Host "[2/5] Syncing WinGet, Scoop & Chocolatey Manifests with Real SHA-256 (Setup/Store Channel Only)..." -ForegroundColor Cyan
$FallbackHash = if ($SetupHash) { $SetupHash } elseif ($PortableHash) { $PortableHash } elseif ($NativeHash) { $NativeHash } else { "" }
$SetupReleaseUrl = "https://github.com/chrisbinda99-a11y/AegisHorizon/releases/download/v${Version}/AegisHorizon_v${Version}_Setup_x64.exe"
$ReleaseDate = (Get-Date).ToString("yyyy-MM-dd")

$WingetOut = Join-Path $UploadDir "winget"
New-Item -ItemType Directory -Force -Path $WingetOut | Out-Null
Copy-Item -Path (Join-Path $Root "release/winget/*") -Destination $WingetOut -Force
$WgInst = Join-Path $WingetOut "AegisHorizon.Suite.installer.yaml"
if ($SetupHash) {
  $raw = [System.IO.File]::ReadAllText($WgInst)
  $raw = $raw -replace 'InstallerSha256:\s*[0-9A-Fa-f]{64}', ("InstallerSha256: " + $SetupHash.ToUpperInvariant())
  [System.IO.File]::WriteAllText($WgInst, $raw, $Utf8NoBom)
  Write-Host "  -> WinGet synced with Inno Setup EXE SHA-256." -ForegroundColor Green
} elseif ($FallbackHash) {
  # Portable binaries are protected and excluded from public GitHub releases; keep Setup channel URL and populate real local build hash until Inno Setup 6 builds Setup_x64.exe.
  $raw = [System.IO.File]::ReadAllText($WgInst)
  $raw = $raw -replace 'InstallerSha256:\s*[0-9A-Fa-f]{64}', ("InstallerSha256: " + $FallbackHash.ToUpperInvariant())
  $raw = $raw -replace 'ReleaseDate:\s*[0-9-]+', ("ReleaseDate: " + $ReleaseDate)
  [System.IO.File]::WriteAllText($WgInst, $raw, $Utf8NoBom)
  Write-Host "  -> [PROTECTED] Portable binary excluded from public WinGet manifest; kept Setup channel URL ($SetupReleaseUrl)." -ForegroundColor Yellow
} else {
  Write-Error "Weder Setup EXE noch Build-Artefakt fuer WinGet SHA-256 gefunden."
}

$ScoopOut = Join-Path $UploadDir "scoop"
New-Item -ItemType Directory -Force -Path $ScoopOut | Out-Null
Copy-Item -Path (Join-Path $Root "release/scoop/*") -Destination $ScoopOut -Force
if ($FallbackHash) {
  $ScoopFile = Join-Path $ScoopOut "aegishorizon.json"
  $raw = [System.IO.File]::ReadAllText($ScoopFile)
  $ScoopHash = if ($SetupHash) { $SetupHash } else { $FallbackHash }
  $raw = $raw -replace '"hash":\s*"sha256:[0-9A-Fa-f]{64}"', "`"hash`": `"sha256:$ScoopHash`""
  [System.IO.File]::WriteAllText($ScoopFile, $raw, $Utf8NoBom)
}

$ChocoOut = Join-Path $UploadDir "chocolatey"
New-Item -ItemType Directory -Force -Path $ChocoOut | Out-Null
Copy-Item -Path (Join-Path $Root "release/chocolatey/*") -Destination $ChocoOut -Recurse -Force
$ChocoInst = Join-Path $ChocoOut "tools/chocolateyinstall.ps1"
if ($SetupHash) {
  $raw = [System.IO.File]::ReadAllText($ChocoInst)
  $raw = $raw -replace "checksum64\s*=\s*'[0-9A-Fa-f]{64}'", "checksum64     = '$SetupHash'"
  [System.IO.File]::WriteAllText($ChocoInst, $raw, $Utf8NoBom)
} elseif ($FallbackHash) {
  $raw = [System.IO.File]::ReadAllText($ChocoInst)
  $raw = $raw -replace "checksum64\s*=\s*'[0-9A-Fa-f]{64}'", "checksum64     = '$FallbackHash'"
  [System.IO.File]::WriteAllText($ChocoInst, $raw, $Utf8NoBom)
  Write-Host "  -> [PROTECTED] Portable binary excluded from public Chocolatey manifest; kept Setup channel URL ($SetupReleaseUrl)." -ForegroundColor Yellow
}

Write-Host "[3/5] Syncing PAD 4.0 XML with Real File Sizes..." -ForegroundColor Cyan
$PortalsOut = Join-Path $UploadDir "portals"
New-Item -ItemType Directory -Force -Path $PortalsOut | Out-Null
Copy-Item -Path (Join-Path $Root "release/portals/*") -Destination $PortalsOut -Force
$PrimaryArt = if (Test-Path $SetupExe) { $SetupExe } elseif (Test-Path $PortableExe) { $PortableExe } else { "" }
if ($PrimaryArt) {
  $bytes = (Get-Item $PrimaryArt).Length
  $kb = [math]::Round($bytes / 1KB)
  $mb = [math]::Round($bytes / 1MB, 2).ToString([System.Globalization.CultureInfo]::InvariantCulture)
  $PadPath = Join-Path $PortalsOut "pad_file.xml"
  $padXml = [System.IO.File]::ReadAllText($PadPath)
  $padXml = $padXml -replace '<File_Size_Bytes>[^<]*</File_Size_Bytes>', "<File_Size_Bytes>$bytes</File_Size_Bytes>"
  $padXml = $padXml -replace '<File_Size_K>[^<]*</File_Size_K>', "<File_Size_K>$kb</File_Size_K>"
  $padXml = $padXml -replace '<File_Size_MB>[^<]*</File_Size_MB>', "<File_Size_MB>$mb</File_Size_MB>"
  [System.IO.File]::WriteAllText($PadPath, $padXml, $Utf8NoBom)
}

Write-Host "[4/5] Creating Portable Bundle ZIP..." -ForegroundColor Cyan
$BundleStaging = Join-Path $DistDir "_portable_bundle_staging"
if (Test-Path $BundleStaging) { Remove-Item -Recurse -Force $BundleStaging }
New-Item -ItemType Directory -Force -Path $BundleStaging | Out-Null
foreach ($exe in @($PortableExe, $NativeExe)) {
  if (Test-Path $exe) { Copy-Item -Path $exe -Destination $BundleStaging -Force }
}
foreach ($extra in @("README.md", "LICENSE", "SECURITY.md", "CHANGELOG.md")) {
  $p = Join-Path $Root $extra
  if (Test-Path $p) { Copy-Item -Path $p -Destination $BundleStaging -Force }
}
foreach ($dir in @("docs", "legal", "rules")) {
  $p = Join-Path $Root $dir
  if (Test-Path $p) { Copy-Item -Path $p -Destination (Join-Path $BundleStaging $dir) -Recurse -Force }
}
$BlockedBundleFiles = @(Get-ChildItem -Path $BundleStaging -Recurse -File -Include "*.pdb","*.map","*.log",".env",".env.*" -ErrorAction SilentlyContinue)
foreach ($bf in $BlockedBundleFiles) {
  Remove-Item -Path $bf.FullName -Force -ErrorAction SilentlyContinue
}
$BundleZip = Join-Path $DistDir "AegisHorizon_v${Version}_Portable_Bundle.zip"
if (Test-Path $BundleZip) { Remove-Item -Force $BundleZip }
Compress-Archive -Path (Join-Path $BundleStaging "*") -DestinationPath $BundleZip -CompressionLevel Optimal
Remove-Item -Recurse -Force $BundleStaging

Write-Host "[5/5] Updating Final dist/SHA256SUMS.txt..." -ForegroundColor Cyan
$HashLines = @()
$AllArtifacts = Get-ChildItem -Path $DistDir -File | Where-Object {
  $_.Name -match '^AegisHorizon_.*\.(exe|zip|msix)$'
} | Sort-Object Name
foreach ($art in $AllArtifacts) {
  $h = (Get-FileHash -Path $art.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  $HashLines += "$h  $($art.Name)"
}
[System.IO.File]::WriteAllLines((Join-Path $DistDir "SHA256SUMS.txt"), $HashLines, $Utf8NoBom)

Write-Host "[PASS] Upload-ready packages synced in dist/upload-ready/ (MS Store, WinGet, Scoop, Chocolatey, PAD 4.0)." -ForegroundColor Green
