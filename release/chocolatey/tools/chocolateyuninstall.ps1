$ErrorActionPreference = 'Stop'

$uninstaller = "$env:LOCALAPPDATA\Programs\AegisHorizon\unins000.exe"
if (-not (Test-Path $uninstaller)) {
  $uninstaller = "$env:ProgramFiles\AegisHorizon\unins000.exe"
}

if (Test-Path $uninstaller) {
  Uninstall-ChocolateyPackage -PackageName 'aegishorizon' -FileType 'exe' -SilentArgs '/VERYSILENT /NORESTART' -File $uninstaller
}
