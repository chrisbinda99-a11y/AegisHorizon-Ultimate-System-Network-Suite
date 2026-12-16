<#
.SYNOPSIS
  100% Native .NET 8 WPF Single-File Portable EXE Generator for AegisHorizon
  (0% Browser, 0% WebView2, 0% Node.js runtime, 0% UPX).
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [ValidateSet("public", "internal-dev")]
  [string]$BuildChannel = "public"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$RepoRoot = (Resolve-Path (Join-Path $RootDir "..")).Path
$SrcDir = Join-Path $RootDir "src\AegisHorizon"
$AssetsDir = Join-Path $SrcDir "Assets"
$DistDir = Join-Path $RepoRoot "dist"
$PublishTmp = Join-Path $DistDir "_publish_native_wpf"

function New-AppIconFile([string]$IcoPath) {
    Add-Type -AssemblyName System.Drawing
    $sizes = @(16, 32, 48, 256)
    $pngBuffers = New-Object System.Collections.Generic.List[byte[]]

    foreach ($sz in $sizes) {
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

        $coreR = [float]($sz * 0.20)
        $cx = [float]($sz * 0.50)
        $cy = [float]($sz * 0.48)
        $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 52, 211, 153), [float][math]::Max(1.0, $sz * 0.045))
        $g.DrawEllipse($ringPen, [float]($cx - $coreR), [float]($cy - $coreR), [float]($coreR * 2), [float]($coreR * 2))
        $g.FillEllipse([System.Drawing.Brushes]::Black, [float]($cx - $coreR * 0.65), [float]($cy - $coreR * 0.65), [float]($coreR * 1.3), [float]($coreR * 1.3))

        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngBuffers.Add($ms.ToArray())
        $ms.Dispose(); $ringPen.Dispose(); $pen.Dispose(); $grad.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose()
    }

    $icoDir = Split-Path -Parent $IcoPath
    if (-not (Test-Path -LiteralPath $icoDir)) { New-Item -ItemType Directory -Path $icoDir -Force | Out-Null }

    $fs = [System.IO.File]::Create($IcoPath)
    $bw = New-Object System.IO.BinaryWriter($fs)
    try {
        $bw.Write([uint16]0)
        $bw.Write([uint16]1)
        $bw.Write([uint16]@($sizes).Count)

        $offset = 6 + (16 * @($sizes).Count)
        for ($i = 0; $i -lt @($sizes).Count; $i++) {
            $dim = if ($sizes[$i] -ge 256) { [byte]0 } else { [byte]$sizes[$i] }
            $bytes = $pngBuffers[$i]
            $bw.Write($dim)
            $bw.Write($dim)
            $bw.Write([byte]0)
            $bw.Write([byte]0)
            $bw.Write([uint16]1)
            $bw.Write([uint16]32)
            $bw.Write([uint32]$bytes.Length)
            $bw.Write([uint32]$offset)
            $offset += $bytes.Length
        }
        foreach ($bytes in $pngBuffers) { $bw.Write($bytes) }
    } finally {
        $bw.Dispose(); $fs.Dispose()
    }
}

Write-Host "=== AegisHorizon 100% Native WPF EXE Builder (0% Browser / 0% UPX) ===" -ForegroundColor Cyan
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    Write-Error ".NET 8 SDK fehlt. Installiere via: winget install Microsoft.DotNet.SDK.8"
}

New-Item -ItemType Directory -Path $AssetsDir, $DistDir -Force | Out-Null
New-AppIconFile -IcoPath (Join-Path $AssetsDir "app.ico")

if (Test-Path -LiteralPath $PublishTmp) { Remove-Item -LiteralPath $PublishTmp -Recurse -Force }

$DotnetCiBuild = if ($BuildChannel -eq "internal-dev") { "false" } else { "true" }
$DotnetDebugType = if ($BuildChannel -eq "internal-dev") { "portable" } else { "none" }
$DotnetDebugSymbols = if ($BuildChannel -eq "internal-dev") { "true" } else { "false" }

& dotnet publish (Join-Path $SrcDir "AegisHorizon.csproj") `
    -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true `
    -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:IncludeAllContentForSelfExtract=true `
    -p:EnableCompressionInSingleFile=true `
    -p:AegisBuildChannel=$BuildChannel `
    -p:ContinuousIntegrationBuild=$DotnetCiBuild `
    -p:DebugType=$DotnetDebugType -p:DebugSymbols=$DotnetDebugSymbols `
    -p:Version=$Version `
    -o $PublishTmp
if ($LASTEXITCODE -ne 0) { Write-Error "dotnet publish fuer Native WPF fehlgeschlagen (ExitCode $LASTEXITCODE)." }

if ($BuildChannel -eq "public") {
    Get-ChildItem -LiteralPath $PublishTmp -Filter "*.pdb" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

$SourceExe = Join-Path $PublishTmp "AegisHorizon.exe"
$NativeExe = Join-Path $DistDir "AegisHorizon_v${Version}_NativeWPF_x64.exe"
Copy-Item -LiteralPath $SourceExe -Destination $NativeExe -Force

$Hash = (Get-FileHash -LiteralPath $NativeExe -Algorithm SHA256).Hash.ToLowerInvariant()
$SumFile = Join-Path $DistDir "SHA256SUMS.txt"
$ExeFileName = "AegisHorizon_v${Version}_NativeWPF_x64.exe"
$Existing = if (Test-Path -LiteralPath $SumFile) { Get-Content -LiteralPath $SumFile | Where-Object { $_ -and ($_ -notmatch [regex]::Escape($ExeFileName)) } } else { @() }
$Updated = @($Existing) + @("$Hash  $ExeFileName")
[System.IO.File]::WriteAllLines($SumFile, $Updated, [System.Text.UTF8Encoding]::new($false))

Write-Host "[DONE] Native WPF EXE created: $NativeExe" -ForegroundColor Green
Write-Host "SHA-256: $Hash" -ForegroundColor Gray
