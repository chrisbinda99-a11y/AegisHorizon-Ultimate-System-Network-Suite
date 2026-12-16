export type Language = 'de' | 'en';
export type ThemeMode = 'dark' | 'light';
export type WindowsEdition = 'Home' | 'Pro' | 'Enterprise';

export type NavSection =
  | 'overview'
  | 'privacy'
  | 'pcdoctor'
  | 'browsers'
  | 'dns'
  | 'network'
  | 'recovery'
  | 'fusion'
  | 'release';

export interface PrivacyRule {
  id: string;
  category: 'telemetry' | 'advertising' | 'ai_recall' | 'search' | 'permissions' | 'sync';
  titleDe: string;
  titleEn: string;
  descriptionDe: string;
  descriptionEn: string;
  registryPath: string;
  valueName: string;
  targetValue: string;
  defaultValue: string;
  editions: WindowsEdition[];
  source: string;
  risk: 'low' | 'medium';
  reversible: boolean;
  enabled: boolean;
}

export interface BrowserPolicyItem {
  key: string;
  value: string | number | boolean;
  purposeDe: string;
  purposeEn: string;
}

export interface BrowserEntry {
  id: string;
  name: string;
  engine: string;
  installed: boolean;
  policyTarget: string;
  torProtected: boolean;
  hardened: boolean;
  policies: BrowserPolicyItem[];
}

export type DnsVerdict =
  | 'whitelisted'
  | 'allowed'
  | 'blackholed_tracker'
  | 'blackholed_cname'
  | 'blackholed_dga';

export interface DnsAnalysisResult {
  id: string;
  domain: string;
  normalizedLabel: string;
  timestamp: string;
  entropy: number;
  ngramScore: number;
  digitRatio: number;
  cnameTarget?: string;
  verdict: DnsVerdict;
  actionTarget: string;
  latencyMs: number;
  reasonDe: string;
  reasonEn: string;
}

export interface WhitelistEntry {
  domain: string;
  category: string;
  reasonDe: string;
  reasonEn: string;
}

export interface StorageDrive {
  id: string;
  model: string;
  mediaType: 'NVMe SSD' | 'SATA SSD' | 'HDD';
  healthPercent: number;
  tempCelsius: number;
  wearPercent: number;
  fragmentationPercent: number;
  trimSupported: boolean;
  lastTrimDate: string;
}

export interface ReliabilityEvent {
  id: string;
  timestamp: string;
  source: string;
  severity: 'info' | 'warning' | 'critical';
  summaryDe: string;
  summaryEn: string;
}

export interface NetworkState {
  wireGuardActive: boolean;
  wireGuardProfile: string;
  wireGuardEndpointLabel: string;
  dnsBlackholeActive: boolean;
  dohUpstream: 'Quad9 (9.9.9.9)' | 'Mullvad DNS' | 'Cloudflare 1.1.1.2' | 'Custom Local Unbound';
  killSwitchEnabled: boolean;
  splitTunnelLanExceptions: boolean;
  llmnrDisabled: boolean;
  netbiosDisabled: boolean;
  wpadDisabled: boolean;
  ipv6LeakGuard: boolean;
  gameModeActive: boolean;
  watchdogActive: boolean;
  driftGuardActive: boolean;
}

export interface RecoveryTransaction {
  id: string;
  timestamp: string;
  domain: 'System Privacy' | 'Browser Guard' | 'Event Horizon DNS' | 'VPN & Firewall' | 'PC Doctor' | 'Auto-Pilot';
  actionDe: string;
  actionEn: string;
  targetPath: string;
  previousState: string;
  newState: string;
  snapshotState: PersistedSuiteSnapshot;
  reverted: boolean;
}

export type HardwareCategory =
  | 'storage_ssd'
  | 'gpu'
  | 'network'
  | 'uefi_bios'
  | 'pnp_device'
  | 'system_critical';

export type FirmwareRiskLevel = 'low' | 'medium' | 'high';

export type FirmwareSearchStatus =
  | 'unchecked'
  | 'up_to_date'
  | 'driver_update_whql'
  | 'pnp_fault_fixable'
  | 'oem_firmware_advisory'
  | 'repaired';

export interface HardwareComponent {
  id: string;
  name: string;
  vendor: string;
  category: HardwareCategory;
  deviceClassLabelDe: string;
  deviceClassLabelEn: string;
  currentVersion: string;
  latestCatalogVersion?: string;
  driverDate: string;
  pnpDeviceId: string;
  configManagerErrorCode: number;
  riskLevel: FirmwareRiskLevel;
  selectable: boolean;
  selected: boolean;
  lockedReasonDe?: string;
  lockedReasonEn?: string;
  officialSource: string;
  officialSupportUrl: string;
  searchStatus: FirmwareSearchStatus;
  findingDe: string;
  findingEn: string;
  recommendedStepDe: string;
  recommendedStepEn: string;
  lastCheckedAt?: string;
}

export interface PowerGuardState {
  isLaptop: boolean;
  onAcPower: boolean;
  batteryPercent: number;
  bitlockerActive: boolean;
  criticalDiskWriteActive: boolean;
}

export interface HardwareLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'success' | 'blocked';
  messageDe: string;
  messageEn: string;
}

export interface PersistedSuiteSnapshot {
  edition: WindowsEdition;
  enabledPrivacyIds: string[];
  hardenedBrowserIds: string[];
  network: NetworkState;
  whitelistDomains: string[];
  dismStatus: 'idle' | 'verified';
  whqlStatus: 'idle' | 'verified';
  repairedHardwareIds?: string[];
}

export interface SuiteState {
  edition: WindowsEdition;
  privacyRules: PrivacyRule[];
  browsers: BrowserEntry[];
  network: NetworkState;
  whitelist: WhitelistEntry[];
  dnsLog: DnsAnalysisResult[];
  drives: StorageDrive[];
  hardwareComponents: HardwareComponent[];
  powerGuard: PowerGuardState;
  hardwareLog: HardwareLogEntry[];
  reliabilityEvents: ReliabilityEvent[];
  reliabilityIndex: number;
  batteryHealthPercent: number;
  dismStatus: 'idle' | 'verified';
  whqlStatus: 'idle' | 'verified';
  transactions: RecoveryTransaction[];
  crashRecoveryGuardArmed: boolean;
  restorePointCreated: boolean;
}

export interface ScoreBreakdown {
  overall: number;
  privacy: number;
  browsers: number;
  networkDns: number;
  pcDoctor: number;
  port53ConflictFree: boolean;
  dnsLeakProtected: boolean;
  torFingerprintPreserved: boolean;
}

export interface FusionMatrixRow {
  id: string;
  sourceWorld: 'Network Domain' | 'System Domain' | 'Cross-Domain Core';
  legacyModule: string;
  targetModule: string;
  conflictResolutionDe: string;
  conflictResolutionEn: string;
  status: 'merged' | 'refined' | 'rejected_snake_oil';
}
