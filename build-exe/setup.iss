#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif

[Setup]
AppId={{8F4E3C2B-6A12-49E1-A9D0-AE6154071201}
AppName=AegisHorizon — Ultimate System & Network Suite
AppVersion={#MyAppVersion}
AppVerName=AegisHorizon {#MyAppVersion}
AppPublisher=Tiktakticus (@chrisbinda99-a11y)
AppPublisherURL=https://github.com/chrisbinda99-a11y/AegisHorizon
AppSupportURL=https://github.com/chrisbinda99-a11y/AegisHorizon/issues
AppUpdatesURL=https://github.com/chrisbinda99-a11y/AegisHorizon/releases
DefaultDirName={autopf}\AegisHorizon
DefaultGroupName=AegisHorizon
LicenseFile=..\LICENSE
OutputDir=..\dist
OutputBaseFilename=AegisHorizon_v{#MyAppVersion}_Setup_x64
SetupIconFile=aegishorizon.ico
Compression=lzma2/max
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no
WizardStyle=modern
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayName=AegisHorizon — Ultimate System & Network Suite
UninstallDisplayIcon={app}\AegisHorizon.exe

[Languages]
Name: "german"; MessagesFile: "compiler:Languages\German.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\dist\AegisHorizon_v{#MyAppVersion}_Portable_x64.exe"; DestDir: "{app}"; DestName: "AegisHorizon.exe"; Flags: ignoreversion
Source: "..\docs\MANUAL_DE.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\docs\MANUAL_EN.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\legal\*"; DestDir: "{app}\legal"; Excludes: "*.map,*.pdb,*.log,.env*"; Flags: ignoreversion recursesubdirs
Source: "..\rules\*"; DestDir: "{app}\rules"; Excludes: "*.map,*.pdb,*.log,.env*"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\AegisHorizon"; Filename: "{app}\AegisHorizon.exe"
Name: "{group}\{cm:UninstallProgram,AegisHorizon}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\AegisHorizon"; Filename: "{app}\AegisHorizon.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\AegisHorizon.exe"; Description: "{cm:LaunchProgram,AegisHorizon}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
; Guaranteed DNS, network & autostart reset rollback on uninstall so Windows never loses connectivity or keeps leftover Run keys
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -Command ""Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'AegisHorizonNative' -ErrorAction SilentlyContinue; Get-NetAdapter | Where-Object {{ $_.Status -eq 'Up' }} | ForEach-Object {{ Set-DnsClientServerAddress -InterfaceIndex $_.InterfaceIndex -ResetServerAddresses -ErrorAction SilentlyContinue }}; ipconfig /flushdns | Out-Null"""; Flags: runhidden; RunOnceId: "AegisHorizonDnsRollback"

[UninstallDelete]
; Remove extracted WebView2 UI cache, crash logs, backups and residual app directories cleanly
Type: filesandordirs; Name: "{localappdata}\AegisHorizon"
Type: filesandordirs; Name: "{app}\docs"
Type: filesandordirs; Name: "{app}\legal"
Type: filesandordirs; Name: "{app}\rules"
Type: dirifempty; Name: "{app}"
