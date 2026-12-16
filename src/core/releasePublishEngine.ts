export type PublishChannelId = 'github' | 'winget' | 'pad' | 'msstore';

export interface PublishChannelSpec {
  id: PublishChannelId;
  nameDe: string;
  nameEn: string;
  subtitleDe: string;
  subtitleEn: string;
  scriptPath: string;
  requiredCli: string;
  installHint: string;
  requiredEnvVars: string[];
  artifacts: string[];
  order: number;
}

export interface PublishLogEntry {
  id: string;
  timestamp: string;
  channel: PublishChannelId | 'all' | 'gate';
  level: 'info' | 'success' | 'warning' | 'error';
  messageDe: string;
  messageEn: string;
}

export interface PublishStepSpec {
  stepNumber: number;
  channel: PublishChannelId | 'gate';
  labelDe: string;
  labelEn: string;
  scriptPath: string;
  command: string;
}

export const RELEASE_VERSION = '1.0.0';

export const PUBLISH_CHANNELS: PublishChannelSpec[] = [
  {
    id: 'github',
    nameDe: 'GitHub Releases',
    nameEn: 'GitHub Releases',
    subtitleDe: 'Tag v1.0.0, Portable/Setup/Native EXEs, ZIP, SHA256SUMS & SBOM',
    subtitleEn: 'Tag v1.0.0, Portable/Setup/Native EXEs, ZIP, SHA256SUMS & SBOM',
    scriptPath: 'release/publish/publish_github.ps1',
    requiredCli: 'gh (GitHub CLI)',
    installHint: 'winget install GitHub.cli',
    requiredEnvVars: ['GITHUB_TOKEN (oder gh auth login)'],
    artifacts: [
      'dist/AegisHorizon_v1.0.0_Portable_x64.exe',
      'dist/AegisHorizon_v1.0.0_NativeWPF_x64.exe',
      'dist/AegisHorizon_v1.0.0_Setup_x64.exe',
      'dist/AegisHorizon_v1.0.0_Portable_Bundle.zip',
      'dist/SHA256SUMS.txt',
      'dist/sbom.cdx.json',
    ],
    order: 2,
  },
  {
    id: 'pad',
    nameDe: 'Software-Portale (PAD 4.0)',
    nameEn: 'Software Portals (PAD 4.0)',
    subtitleDe: 'Heise, CHIP, ComputerBase, MajorGeeks, Softpedia, FossHub',
    subtitleEn: 'Heise, CHIP, ComputerBase, MajorGeeks, Softpedia, FossHub',
    scriptPath: 'release/publish/publish_pad.ps1',
    requiredCli: 'PowerShell 5.1 / 7+ (integriert)',
    installHint: 'Vorinstalliert auf Windows 10/11',
    requiredEnvVars: [],
    artifacts: [
      'dist/upload-ready/portals/pad_file.xml',
      'dist/AegisHorizon_v1.0.0_Portals_PAD4_Kit.zip',
    ],
    order: 3,
  },
  {
    id: 'winget',
    nameDe: 'WinGet (Microsoft Package Manager)',
    nameEn: 'WinGet (Microsoft Package Manager)',
    subtitleDe: 'Synchronisierte 1.6-Manifeste + PR an microsoft/winget-pkgs',
    subtitleEn: 'Synced 1.6 manifests + PR to microsoft/winget-pkgs',
    scriptPath: 'release/publish/publish_winget.ps1',
    requiredCli: 'wingetcreate + winget',
    installHint: 'winget install Microsoft.WingetCreate',
    requiredEnvVars: ['GITHUB_TOKEN (für PR-Einreichung)'],
    artifacts: [
      'dist/upload-ready/winget/AegisHorizon.Suite.yaml',
      'dist/upload-ready/winget/AegisHorizon.Suite.installer.yaml',
    ],
    order: 4,
  },
  {
    id: 'msstore',
    nameDe: 'Microsoft Store (Partner Center)',
    nameEn: 'Microsoft Store (Partner Center)',
    subtitleDe: 'MSIX / Win32 Silent-Installer via offizieller msstore CLI',
    subtitleEn: 'MSIX / Win32 silent installer via official msstore CLI',
    scriptPath: 'release/publish/publish_msstore.ps1',
    requiredCli: 'msstore (Microsoft Store Developer CLI)',
    installHint: 'winget install Microsoft.StoreDeveloperCLI',
    requiredEnvVars: [
      'MSSTORE_TENANT_ID',
      'MSSTORE_CLIENT_ID',
      'MSSTORE_CLIENT_SECRET',
      'MSSTORE_APP_ID',
    ],
    artifacts: [
      'release/msstore/AppxManifest.xml',
      'dist/upload-ready/msstore/Assets/StoreLogo.png',
      'dist/AegisHorizon_v1.0.0_Setup_x64.exe',
    ],
    order: 5,
  },
];

/**
 * Redacts tokens, secrets, and sensitive credential assignments from any log output.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/\b(gh[pousr]_[A-Za-z0-9_]{12,}|github_pat_[A-Za-z0-9_]{12,})\b/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/(Bearer\s+)[A-Za-z0-9._\-~+/]+=*/gi, '$1[REDACTED_TOKEN]')
    .replace(
      /((?:MSSTORE_CLIENT_SECRET|GITHUB_TOKEN|CLIENT_SECRET|API_KEY|PASSWORD)\s*[=:]\s*["']?)[^\s"';]+/gi,
      '$1[REDACTED]'
    );
}

export function buildPublishCommand(
  channel: PublishChannelId | 'all',
  version: string = RELEASE_VERSION,
  dryRun: boolean = true
): string {
  const safeVer = version.replace(/[^0-9A-Za-z.\-_]/g, '') || RELEASE_VERSION;
  const flag = dryRun ? ' -DryRun' : '';
  if (channel === 'all') {
    return `powershell -NoProfile -ExecutionPolicy Bypass -File release\\publish\\publish_all.ps1 -Version ${safeVer}${flag}`;
  }
  const spec = PUBLISH_CHANNELS.find((c) => c.id === channel);
  const script = (spec?.scriptPath ?? 'release/publish/publish_all.ps1').replace(/\//g, '\\');
  return `powershell -NoProfile -ExecutionPolicy Bypass -File ${script} -Version ${safeVer}${flag}`;
}

export function buildMasterPublishSequence(
  version: string = RELEASE_VERSION,
  dryRun: boolean = true
): PublishStepSpec[] {
  const safeVer = version.replace(/[^0-9A-Za-z.\-_]/g, '') || RELEASE_VERSION;
  return [
    {
      stepNumber: 1,
      channel: 'gate',
      labelDe: 'Strict Release Gate (verify_release.ps1 -StrictRelease)',
      labelEn: 'Strict Release Gate (verify_release.ps1 -StrictRelease)',
      scriptPath: 'release/verify_release.ps1',
      command: 'powershell -NoProfile -ExecutionPolicy Bypass -File release\\verify_release.ps1 -StrictRelease',
    },
    {
      stepNumber: 2,
      channel: 'github',
      labelDe: 'GitHub Releases (EXEs, ZIP, SHA256SUMS, SBOM)',
      labelEn: 'GitHub Releases (EXEs, ZIP, SHA256SUMS, SBOM)',
      scriptPath: 'release/publish/publish_github.ps1',
      command: buildPublishCommand('github', safeVer, dryRun),
    },
    {
      stepNumber: 3,
      channel: 'pad',
      labelDe: 'Software-Portale PAD 4.0 Validierung & Kit-Export',
      labelEn: 'Software Portals PAD 4.0 Validation & Kit Export',
      scriptPath: 'release/publish/publish_pad.ps1',
      command: buildPublishCommand('pad', safeVer, dryRun),
    },
    {
      stepNumber: 4,
      channel: 'winget',
      labelDe: 'WinGet Manifest-Validierung & PR (wingetcreate)',
      labelEn: 'WinGet Manifest Validation & PR (wingetcreate)',
      scriptPath: 'release/publish/publish_winget.ps1',
      command: buildPublishCommand('winget', safeVer, dryRun),
    },
    {
      stepNumber: 5,
      channel: 'msstore',
      labelDe: 'Microsoft Store Submission (msstore Developer CLI)',
      labelEn: 'Microsoft Store Submission (msstore Developer CLI)',
      scriptPath: 'release/publish/publish_msstore.ps1',
      command: buildPublishCommand('msstore', safeVer, dryRun),
    },
  ];
}

export function generatePublishRunnerScript(
  channel: PublishChannelId | 'all',
  version: string = RELEASE_VERSION,
  dryRun: boolean = true
): string {
  const cmd = buildPublishCommand(channel, version, dryRun);
  return [
    '# AegisHorizon 1-Click Publish Runner (Zero Hardcoded Secrets)',
    '# Credentials are loaded exclusively from local .env.local (gitignored) or Windows Environment / DPAPI.',
    'Set-StrictMode -Version Latest',
    '$ErrorActionPreference = "Stop"',
    `Write-Host "Starting AegisHorizon Publish Runner (channel=${channel}, version=${version}, dryRun=${dryRun})..." -ForegroundColor Cyan`,
    cmd,
    'if ($LASTEXITCODE -ne 0) { Write-Error "Publish failed with exit code $LASTEXITCODE"; exit $LASTEXITCODE }',
    'Write-Host "Completed successfully." -ForegroundColor Green',
    '',
  ].join('\r\n');
}
