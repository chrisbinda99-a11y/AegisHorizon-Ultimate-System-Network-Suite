$ErrorActionPreference = 'Stop'

$packageArgs = @{
  packageName    = 'aegishorizon'
  fileType       = 'exe'
  url64bit       = 'https://github.com/chrisbinda99-a11y/AegisHorizon/releases/download/v1.0.0/AegisHorizon_v1.0.0_Setup_x64.exe'
  checksum64     = '0000000000000000000000000000000000000000000000000000000000000000'
  checksumType64 = 'sha256'
  silentArgs     = '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-'
  validExitCodes = @(0)
}

Install-ChocolateyPackage @packageArgs
