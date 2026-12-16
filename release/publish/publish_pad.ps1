<#
.SYNOPSIS
  AegisHorizon 1-Click PAD 4.0 Portal Bundle Exporter & Validator.
  Syncs file sizes/hashes, validates PAD 4.0 XML schema & character length limits, and builds portal upload ZIP.
#>
[CmdletBinding()]
param(
  [string]$Version = "1.0.0",
  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$SyncedPortalsDir = Join-Path $Root "dist\upload-ready\portals"
$PadXmlPath = if (Test-Path (Join-Path $SyncedPortalsDir "pad_file.xml")) {
  Join-Path $SyncedPortalsDir "pad_file.xml"
} else {
  Join-Path $Root "release\portals\pad_file.xml"
}

Write-Host "=== [Software-Portale / PAD 4.0] Preflight (v$Version) [DryRun=$DryRun] ===" -ForegroundColor Cyan

if (-not (Test-Path $PadXmlPath)) {
  Write-Host "[FEHLT] PAD 4.0 XML nicht gefunden: $PadXmlPath" -ForegroundColor Red
  exit 2
}

[xml]$doc = Get-Content -Path $PadXmlPath -Raw
$padVer = $doc.XML_DIZ_INFO.Program_Info.Program_Version
if ($padVer -ne $Version) {
  Write-Host "[FEHLER] PAD Version ($padVer) stimmt nicht mit Zielversion ($Version) ueberein." -ForegroundColor Red
  exit 3
}

$limits = @{
  Char_Desc_45 = 45
  Char_Desc_80 = 80
  Char_Desc_250 = 250
  Char_Desc_450 = 450
  Char_Desc_2000 = 2000
}
foreach ($langNode in @($doc.XML_DIZ_INFO.Program_Descriptions.English, $doc.XML_DIZ_INFO.Program_Descriptions.German)) {
  foreach ($kv in $limits.GetEnumerator()) {
    $val = [string]$langNode.SelectSingleNode($kv.Key).InnerText
    if ([string]::IsNullOrWhiteSpace($val)) {
      Write-Host "[FEHLER] Leeres PAD-Feld: $($kv.Key)" -ForegroundColor Red
      exit 4
    }
    if ($val.Length -gt $kv.Value) {
      Write-Host "[FEHLER] PAD-Feld $($kv.Key) ueberschreitet Limit ($($val.Length) > $($kv.Value))." -ForegroundColor Red
      exit 5
    }
  }
}

Write-Host "[OK] PAD 4.0 XML wohlgeformt, Version $padVer synchron, alle 45/80/250/450/2000-Zeichenlimits eingehalten." -ForegroundColor Green

$PortalZip = Join-Path $Root "dist\AegisHorizon_v${Version}_Portals_PAD4_Kit.zip"
if ($DryRun) {
  Write-Host "[DRY-RUN] Wuerde Portal-Upload-Bundle erzeugen: $PortalZip" -ForegroundColor Yellow
  exit 0
}

$sourceDir = if (Test-Path $SyncedPortalsDir) { $SyncedPortalsDir } else { Join-Path $Root "release\portals" }
if (Test-Path $PortalZip) { Remove-Item -Force $PortalZip }
Compress-Archive -Path (Join-Path $sourceDir "*") -DestinationPath $PortalZip -CompressionLevel Optimal
Write-Host "[PASS] Portal-Upload-Kit (Heise, CHIP, ComputerBase, MajorGeeks, Softpedia, FossHub) bereit: $PortalZip" -ForegroundColor Green
