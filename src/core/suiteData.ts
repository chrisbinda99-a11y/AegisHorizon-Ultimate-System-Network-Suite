import type { FusionMatrixRow, PersistedSuiteSnapshot, SuiteState } from './types';
import { analyzeDomainLocally } from './entropyAi';
import { captureSnapshot } from './recoveryEngine';

export const STORAGE_KEY = 'aegishorizon_suite_state_v1';

export function createInitialSuiteState(): SuiteState {
  const whitelist = [
    {
      domain: 'fritz.box',
      category: 'local_lan',
      reasonDe: 'Lokaler Router (AVM FRITZ!Box)',
      reasonEn: 'Local router (AVM FRITZ!Box)',
    },
    {
      domain: 'local',
      category: 'local_lan',
      reasonDe: 'mDNS / Lokale Geräte & Drucker',
      reasonEn: 'mDNS / Local devices & printers',
    },
    {
      domain: 'time.windows.com',
      category: 'ntp',
      reasonDe: 'System- & Zertifikatszeit (NTP)',
      reasonEn: 'System & certificate time (NTP)',
    },
    {
      domain: 'ocsp.digicert.com',
      category: 'ocsp',
      reasonDe: 'TLS-Zertifikatsprüfung (OCSP)',
      reasonEn: 'TLS certificate revocation check (OCSP)',
    },
    {
      domain: 'windowsupdate.microsoft.com',
      category: 'os_security',
      reasonDe: 'Windows-Sicherheitsupdates',
      reasonEn: 'Windows security updates',
    },
    {
      domain: 'login.microsoftonline.com',
      category: 'auth',
      reasonDe: 'Single Sign-On Authentifizierung',
      reasonEn: 'Single Sign-On authentication',
    },
  ];

  const network = {
    wireGuardActive: false,
    wireGuardProfile: 'DE-Frankfurt-WireGuard-Template',
    wireGuardEndpointLabel: 'Configured Locally (Zero Hardcoded Keys)',
    dnsBlackholeActive: true,
    dohUpstream: 'Quad9 (9.9.9.9)' as const,
    killSwitchEnabled: false,
    splitTunnelLanExceptions: true,
    llmnrDisabled: true,
    netbiosDisabled: false,
    wpadDisabled: false,
    ipv6LeakGuard: true,
    gameModeActive: false,
    watchdogActive: true,
    driftGuardActive: true,
  };

  const seedDomains = [
    'x9k2m8q7p4z1.top',
    'telemetry.microsoft.com',
    'metrics.shop-example.de',
    'fritz.box',
    'github.com',
    'adservice.google.com',
    'wikipedia.org',
  ];

  const dnsLog = seedDomains.map((d) =>
    analyzeDomainLocally(d, whitelist, {
      wireGuardActive: network.wireGuardActive,
      dohUpstream: network.dohUpstream,
    })
  );

  return {
    edition: 'Pro',
    privacyRules: [
      {
        id: 'PRIV-001',
        category: 'telemetry',
        titleDe: 'Diagnosedaten auf Minimum (Security/Required) begrenzen',
        titleEn: 'Limit Diagnostic Data to Minimum (Security/Required)',
        descriptionDe:
          'Reduziert Windows-Diagnosedaten auf das niedrigste technisch unterstützte Niveau der Edition, ohne Windows Update oder Defender zu beschädigen.',
        descriptionEn:
          'Reduces Windows diagnostic data to the lowest edition-supported level without breaking Windows Update or Defender.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection',
        valueName: 'AllowTelemetry',
        targetValue: '0 (Enterprise) / 1 (Home & Pro)',
        defaultValue: '3 (Full)',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI SiSyPHuS §4.1 · CIS 18.10.16.1',
        risk: 'low',
        reversible: true,
        enabled: true,
      },
      {
        id: 'PRIV-002',
        category: 'advertising',
        titleDe: 'Windows Werbe-ID & personalisierte Tipps deaktivieren',
        titleEn: 'Disable Windows Advertising ID & Personalized Tips',
        descriptionDe:
          'Deaktiviert die geräteweite Advertising ID sowie maßgeschneiderte Vorschläge im Startmenü und in den Einstellungen.',
        descriptionEn:
          'Disables device-wide Advertising ID and tailored recommendations across Start menu and Settings.',
        registryPath: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo',
        valueName: 'Enabled',
        targetValue: '0',
        defaultValue: '1',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI SiSyPHuS §4.3 · CIS 18.1.2.2',
        risk: 'low',
        reversible: true,
        enabled: true,
      },
      {
        id: 'PRIV-003',
        category: 'ai_recall',
        titleDe: 'Windows KI-Recall & Aktivitätsverlauf-Snapshots sperren',
        titleEn: 'Disable Windows AI Recall & Activity History Snapshots',
        descriptionDe:
          'Verhindert automatische Bildschirm-Snapshots durch Windows AI Recall und den Cloud-Upload des Aktivitätsverlaufs.',
        descriptionEn:
          'Prevents automated screen snapshots by Windows AI Recall and cloud upload of Activity History.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI',
        valueName: 'DisableAIDataAnalysis',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI KI-Datenschutz · Microsoft Learn Policy CSP',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-004',
        category: 'search',
        titleDe: 'Bing-Websuche im lokalen Startmenü abschalten',
        titleEn: 'Disable Bing Web Search in Local Start Menu',
        descriptionDe:
          'Verhindert, dass lokale Datei- und Programmsuchen im Startmenü an externe Web-Endpunkte gesendet werden.',
        descriptionEn:
          'Prevents local Start menu file and app searches from being sent to external web endpoints.',
        registryPath: 'HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer',
        valueName: 'DisableSearchBoxSuggestions',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI SiSyPHuS §5.2',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-005',
        category: 'permissions',
        titleDe: 'Hintergrundzugriff auf Kamera, Mikrofon & Standort sperren',
        titleEn: 'Restrict Background Camera, Microphone & Location Access',
        descriptionDe:
          'Entzieht nicht benötigten Store-Apps den stillen Hintergrundzugriff auf sensible Sensoren (Pro/Enterprise Policy).',
        descriptionEn:
          'Revokes silent background access to sensitive sensors for non-essential apps (Pro/Enterprise Policy).',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy',
        valueName: 'LetAppsAccessLocation',
        targetValue: '2 (Force Deny Background)',
        defaultValue: '0 (User Control)',
        editions: ['Pro', 'Enterprise'],
        source: 'CIS Benchmark 18.10.5.1',
        risk: 'medium',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-006',
        category: 'sync',
        titleDe: 'Cloud-Zwischenablage & geräteübergreifenden Sync abschalten',
        titleEn: 'Disable Cloud Clipboard & Cross-Device Sync',
        descriptionDe:
          'Hält kopierte Passwörter und Texte strikt im lokalen Arbeitsspeicher ohne Synchronisation über Cloud-Server.',
        descriptionEn:
          'Keeps copied passwords and snippets strictly in local memory without cloud server synchronization.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System',
        valueName: 'AllowCrossDeviceClipboard',
        targetValue: '0',
        defaultValue: '1',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'CIS Benchmark 18.10.56.3.10.2',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-007',
        category: 'telemetry',
        titleDe: 'Upload von Speicherabbildern (Dumps) begrenzen',
        titleEn: 'Limit Crash Dump Uploads',
        descriptionDe:
          'Verhindert das automatische Übertragen vollständiger Speicherabbilder über die Windows-Diagnose.',
        descriptionEn:
          'Prevents automatic transmission of full memory dumps via Windows diagnostics.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection',
        valueName: 'LimitDumpCollection',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'Microsoft Learn · BSI SiSyPHuS',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-008',
        category: 'telemetry',
        titleDe: 'Windows Feedback-Aufforderungen abschalten',
        titleEn: 'Disable Windows Feedback Prompts',
        descriptionDe:
          'Unterbindet periodische Bewertungs- und Feedback-Abfragen des Betriebssystems.',
        descriptionEn:
          'Suppresses periodic operating system rating and feedback prompts.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection',
        valueName: 'DoNotShowFeedbackNotifications',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI SiSyPHuS AP11',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-009',
        category: 'advertising',
        titleDe: 'Gesponserte Consumer-Apps & Startmenü-Werbung deaktivieren',
        titleEn: 'Disable Sponsored Consumer Apps & Start Menu Promotions',
        descriptionDe:
          'Stoppt die stille Installation vorgeschlagener Drittanbieter-Apps und Kachelwerbung im Startmenü.',
        descriptionEn:
          'Stops silent installation of promoted third-party apps and Start menu tile suggestions.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent',
        valueName: 'DisableWindowsConsumerFeatures',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'CIS Windows 11 Benchmark L1',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
      {
        id: 'PRIV-010',
        category: 'telemetry',
        titleDe: 'Windows-Fehlerberichterstattung (WER) deaktivieren',
        titleEn: 'Disable Windows Error Reporting (WER)',
        descriptionDe:
          'Verhindert den automatischen Versand von Anwendungsabsturz-Berichten an externe Server.',
        descriptionEn:
          'Prevents automatic submission of application crash reports to external servers.',
        registryPath: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting',
        valueName: 'Disabled',
        targetValue: '1',
        defaultValue: '0',
        editions: ['Home', 'Pro', 'Enterprise'],
        source: 'BSI SiSyPHuS AP11',
        risk: 'low',
        reversible: true,
        enabled: false,
      },
    ],
    browsers: [
      {
        id: 'chrome',
        name: 'Google Chrome',
        engine: 'Chromium',
        installed: true,
        policyTarget: 'HKLM\\SOFTWARE\\Policies\\Google\\Chrome',
        torProtected: false,
        hardened: true,
        policies: [
          { key: 'RemoteDebuggingAllowed', value: 0, purposeDe: 'Anti-Infostealer: Remote-Debug aus', purposeEn: 'Anti-Infostealer: Block remote debug' },
          { key: 'ApplicationBoundEncryptionEnabled', value: 1, purposeDe: 'App-Bound Cookie-Schutz', purposeEn: 'App-Bound cookie encryption' },
          { key: 'SitePerProcess', value: 1, purposeDe: 'Site-Isolation & Sandbox', purposeEn: 'Site Isolation & Sandbox' },
          { key: 'HighEfficiencyModeEnabled', value: 1, purposeDe: 'Zero-RAM Memory Saver', purposeEn: 'Zero-RAM Memory Saver' },
          { key: 'WebRtcIPHandling', value: 'disable_non_proxied_udp', purposeDe: 'WebRTC-IP-Leak-Schutz', purposeEn: 'WebRTC IP leak guard' },
          { key: 'DnsOverHttpsMode', value: 'off', purposeDe: 'Delegation an Event Horizon DNS', purposeEn: 'Delegate to Event Horizon DNS' },
        ],
      },
      {
        id: 'edge',
        name: 'Microsoft Edge',
        engine: 'Chromium',
        installed: true,
        policyTarget: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge',
        torProtected: false,
        hardened: false,
        policies: [
          { key: 'RemoteDebuggingAllowed', value: 0, purposeDe: 'Anti-Infostealer: Remote-Debug aus', purposeEn: 'Anti-Infostealer: Block remote debug' },
          { key: 'ApplicationBoundEncryptionEnabled', value: 1, purposeDe: 'App-Bound Cookie-Schutz', purposeEn: 'App-Bound cookie encryption' },
          { key: 'EnhanceSecurityMode', value: 1, purposeDe: 'Enhanced Security (JIT-Härtung)', purposeEn: 'Enhanced Security (JIT hardening)' },
          { key: 'SleepingTabsEnabled', value: 1, purposeDe: 'Zero-RAM Sleeping Tabs', purposeEn: 'Zero-RAM Sleeping Tabs' },
          { key: 'WebRtcLocalhostIpHandling', value: 'default_public_interface_only', purposeDe: 'WebRTC-IP-Leak-Schutz', purposeEn: 'WebRTC IP leak guard' },
          { key: 'DnsOverHttpsMode', value: 'off', purposeDe: 'Delegation an Event Horizon DNS', purposeEn: 'Delegate to Event Horizon DNS' },
        ],
      },
      {
        id: 'firefox',
        name: 'Mozilla Firefox',
        engine: 'Gecko',
        installed: true,
        policyTarget: '%ProgramFiles%\\Mozilla Firefox\\distribution\\policies.json',
        torProtected: false,
        hardened: true,
        policies: [
          { key: 'DisableTelemetry', value: true, purposeDe: 'Telemetrie aus', purposeEn: 'Disable telemetry' },
          { key: 'DisableFirefoxStudies', value: true, purposeDe: 'Normandy-Studien aus', purposeEn: 'Disable Normandy studies' },
          { key: 'HTTPSOnlyMode', value: 'force_enabled', purposeDe: 'HTTPS-Only erzwingen', purposeEn: 'Force HTTPS-Only mode' },
          { key: 'browser.tabs.unloadOnLowMemory', value: true, purposeDe: 'Zero-RAM Tab-Entladung', purposeEn: 'Zero-RAM tab unloading' },
          { key: 'DNSOverHTTPS.Enabled', value: false, purposeDe: 'Delegation an Event Horizon DNS', purposeEn: 'Delegate to Event Horizon DNS' },
        ],
      },
      {
        id: 'brave',
        name: 'Brave Browser',
        engine: 'Chromium',
        installed: true,
        policyTarget: 'HKLM\\SOFTWARE\\Policies\\BraveSoftware\\Brave',
        torProtected: false,
        hardened: false,
        policies: [
          { key: 'RemoteDebuggingAllowed', value: 0, purposeDe: 'Anti-Infostealer: Remote-Debug aus', purposeEn: 'Anti-Infostealer: Block remote debug' },
          { key: 'ApplicationBoundEncryptionEnabled', value: 1, purposeDe: 'App-Bound Cookie-Schutz', purposeEn: 'App-Bound cookie encryption' },
          { key: 'DefaultJavaScriptJitSetting', value: 2, purposeDe: 'JIT-Angriffsfläche reduzieren', purposeEn: 'Reduce JS JIT attack surface' },
          { key: 'WebRtcIPHandling', value: 'disable_non_proxied_udp', purposeDe: 'WebRTC-IP-Leak-Schutz', purposeEn: 'WebRTC IP leak guard' },
          { key: 'DnsOverHttpsMode', value: 'off', purposeDe: 'Kein Umgehen des Blackholes', purposeEn: 'Prevent bypassing Blackhole' },
        ],
      },
      {
        id: 'vivaldi',
        name: 'Vivaldi',
        engine: 'Chromium',
        installed: false,
        policyTarget: 'HKLM\\SOFTWARE\\Policies\\Vivaldi',
        torProtected: false,
        hardened: false,
        policies: [
          { key: 'RemoteDebuggingAllowed', value: 0, purposeDe: 'Remote-Debug sperren', purposeEn: 'Block remote debugging' },
          { key: 'SitePerProcess', value: 1, purposeDe: 'Site-Isolation', purposeEn: 'Site Isolation' },
          { key: 'WebRtcIPHandling', value: 'disable_non_proxied_udp', purposeDe: 'WebRTC-IP-Leak-Schutz', purposeEn: 'WebRTC IP leak guard' },
          { key: 'HttpsOnlyMode', value: 'force_enabled', purposeDe: 'HTTPS-First', purposeEn: 'HTTPS-First' },
        ],
      },
      {
        id: 'opera',
        name: 'Opera',
        engine: 'Chromium',
        installed: false,
        policyTarget: 'HKLM\\SOFTWARE\\Policies\\Opera Software',
        torProtected: false,
        hardened: false,
        policies: [
          { key: 'RemoteDebuggingAllowed', value: 0, purposeDe: 'Remote-Debug sperren', purposeEn: 'Block remote debugging' },
          { key: 'MetricsReportingEnabled', value: false, purposeDe: 'Nutzungsstatistiken aus', purposeEn: 'Disable usage stats' },
          { key: 'WebRtcIPHandling', value: 'disable_non_proxied_udp', purposeDe: 'WebRTC-IP-Leak-Schutz', purposeEn: 'WebRTC IP leak guard' },
        ],
      },
      {
        id: 'tor',
        name: 'Tor Browser',
        engine: 'Gecko (Hardened Tor)',
        installed: true,
        policyTarget: 'UNTOUCHED — Uniform Fingerprint Preserved',
        torProtected: true,
        hardened: false,
        policies: [],
      },
    ],
    network,
    whitelist,
    dnsLog,
    drives: [
      {
        id: 'nvme-0',
        model: 'NVMe PCIe 4.0 System Drive (C:)',
        mediaType: 'NVMe SSD',
        healthPercent: 97,
        tempCelsius: 38,
        wearPercent: 3,
        fragmentationPercent: 0,
        trimSupported: true,
        lastTrimDate: '2026-12-14',
      },
      {
        id: 'hdd-1',
        model: 'SATA Archive Drive (D:)',
        mediaType: 'HDD',
        healthPercent: 94,
        tempCelsius: 33,
        wearPercent: 6,
        fragmentationPercent: 7,
        trimSupported: false,
        lastTrimDate: 'N/A (HDD < 10% Frag)',
      },
    ],
    reliabilityEvents: [
      {
        id: 'ev-1',
        timestamp: '2026-12-14 19:42',
        source: 'Win32_ReliabilityStabilityMetrics',
        severity: 'info',
        summaryDe: 'Stabilitätsindex 9.2 / 10 — Keine BSOD- oder WHEA-Hardwarefehler in den letzten 14 Tagen.',
        summaryEn: 'Stability Index 9.2 / 10 — Zero BSOD or WHEA hardware faults in the past 14 days.',
      },
      {
        id: 'ev-2',
        timestamp: '2026-12-13 11:15',
        source: 'Windows Update Agent (WHQL)',
        severity: 'info',
        summaryDe: 'Alle aktiven Kernel-Treiber sind WHQL-signiert. Windows Defender & OCSP-Prüfung intakt.',
        summaryEn: 'All active kernel drivers are WHQL-signed. Windows Defender & OCSP validation intact.',
      },
      {
        id: 'ev-3',
        timestamp: '2026-12-12 08:20',
        source: 'AegisHorizon Drift Guard',
        severity: 'warning',
        summaryDe: 'Windows-Kumulativupdate prüfte Telemetrie-Richtlinien — BSI-Minimum automatisch verifiziert.',
        summaryEn: 'Windows cumulative update touched telemetry policy — BSI minimum verified automatically.',
      },
    ],
    reliabilityIndex: 9.2,
    batteryHealthPercent: 91,
    dismStatus: 'idle',
    whqlStatus: 'idle',
    transactions: [],
    crashRecoveryGuardArmed: true,
    restorePointCreated: true,
  };
}

export const BASELINE_SNAPSHOT: PersistedSuiteSnapshot = captureSnapshot(
  createInitialSuiteState()
);

export const ARCHIVE_FUSION_MATRIX: FusionMatrixRow[] = [
  {
    id: 'FUS-01',
    sourceWorld: 'Cross-Domain Core',
    legacyModule: 'OS DoH Tweaker + Browser DoH + Local DNS Proxy + WireGuard DNS',
    targetModule: 'NetworkDnsCoordinator (Single Port-53 Arbiter)',
    conflictResolutionDe:
      'Aufgelöst: Browser-DoH wird per Enterprise-Policy an 127.0.0.1:53 delegiert; bei aktivem WireGuard laufen erlaubte Queries zwingend durch den Tunnel (0 Port-Kollisionen, 0 DNS-Leaks).',
    conflictResolutionEn:
      'Resolved: Browser DoH delegates to 127.0.0.1:53 via Enterprise Policy; when WireGuard is active, allowed queries route strictly inside the tunnel (0 port collisions, 0 DNS leaks).',
    status: 'merged',
  },
  {
    id: 'FUS-02',
    sourceWorld: 'Cross-Domain Core',
    legacyModule: 'Privacy Drift Monitor + PC Doctor Tray + VPN Health Daemon',
    targetModule: 'Suite.Watchdog.Agent (Single 24/7 Watchdog)',
    conflictResolutionDe:
      '3 getrennte Hintergrundprozesse zu einem einzigen sparsamen Wächter verschmolzen (System-Health, S.M.A.R.T., Privacy-Drift, WireGuard & Blackhole).',
    conflictResolutionEn:
      'Consolidated 3 competing background daemons into one lightweight watchdog covering system health, S.M.A.R.T., privacy drift, WireGuard, and Blackhole.',
    status: 'merged',
  },
  {
    id: 'FUS-03',
    sourceWorld: 'Cross-Domain Core',
    legacyModule: 'Separate Registry Backup + Firewall Reset + DNS Restore',
    targetModule: 'UnifiedRecoveryCoordinator (Atomic Snapshot & Crash-Guard)',
    conflictResolutionDe:
      'Jede Änderung erzeugt einen atomaren Snapshot (%ProgramData%\\AegisHorizon\\recovery_snapshot.json) inkl. 1-Klick-Rollback & Uninstaller-Garantie.',
    conflictResolutionEn:
      'Every mutation writes an atomic snapshot (%ProgramData%\\AegisHorizon\\recovery_snapshot.json) with 1-click rollback and uninstaller guarantee.',
    status: 'merged',
  },
  {
    id: 'FUS-04',
    sourceWorld: 'Network Domain',
    legacyModule: 'Event Horizon AI DNS-Blackhole + CNAME-Cloaking Filter',
    targetModule: 'Suite.Network.DnsBlackhole (Shannon Entropy + N-Gram Local AI)',
    conflictResolutionDe:
      '100 % lokal (< 2 ms Latenz, kein Cloud-Upload, kein HTTPS-MITM) mit Zero-Breakage-Whitelist für fritz.box, OCSP, NTP & Windows Update.',
    conflictResolutionEn:
      '100% local (< 2 ms latency, zero cloud upload, zero HTTPS MITM) paired with Zero-Breakage whitelist for fritz.box, OCSP, NTP & Windows Update.',
    status: 'refined',
  },
  {
    id: 'FUS-05',
    sourceWorld: 'Network Domain',
    legacyModule: 'WireGuard® Client + WFP Kill-Switch + LAN Diagnostics',
    targetModule: 'Suite.Network.VpnWireGuard & FirewallAndDiag',
    conflictResolutionDe:
      'Split-Tunnel-Ausnahme für lokales Heimnetz (RFC1918/Drucker/NAS), keine hartcodierten PrivateKeys, rein defensive LAN-Diagnose nach § 202a–c StGB.',
    conflictResolutionEn:
      'Split-tunnel exception for local LAN (RFC1918/printers/NAS), zero hardcoded private keys, strictly defensive local diagnostics per § 202a–c StGB.',
    status: 'refined',
  },
  {
    id: 'FUS-06',
    sourceWorld: 'System Domain',
    legacyModule: 'AegisCare Privacy Engine + Zero-RAM Browser-Shield',
    targetModule: 'Suite.System.Privacy & BrowserGuard',
    conflictResolutionDe:
      'Editionsbewusste BSI SiSyPHuS / CIS Level 1 Regeln (10 Regeln) + offizielle Browser-Enterprise-Policies (inkl. RemoteDebuggingAllowed=0 & App-Bound Encryption). Tor Browser bleibt strikt unverändert.',
    conflictResolutionEn:
      'Edition-aware BSI SiSyPHuS / CIS Level 1 controls (10 rules) + official Browser Enterprise Policies (incl. RemoteDebuggingAllowed=0 & App-Bound Encryption). Tor Browser stays strictly untouched.',
    status: 'refined',
  },
  {
    id: 'FUS-07',
    sourceWorld: 'System Domain',
    legacyModule: 'PC Doctor + Game Mode + NIST SP 800-88 Shredder',
    targetModule: 'Suite.System.PcDoctor',
    conflictResolutionDe:
      'Nur TRIM auf SSDs, HDD-Defrag erst > 10 % Fragmentierung, DISM/SFC + WHQL, NIST SP 800-88 Rev. 2 (SSD: Cryptographic Erase / BitLocker Hinweis).',
    conflictResolutionEn:
      'TRIM-only on SSDs, HDD defrag only > 10% fragmentation, DISM/SFC + WHQL, NIST SP 800-88 Rev. 2 (SSD cryptographic erase / BitLocker guidance).',
    status: 'refined',
  },
  {
    id: 'FUS-08',
    sourceWorld: 'System Domain',
    legacyModule: 'Destructive Registry Cleaner / SSD Defrag / Defender Disabler / HTTPS MITM',
    targetModule: 'Verworfen (Do-No-Harm Qualitätsfilter)',
    conflictResolutionDe:
      'Vollständig entfernt: Keine Snake-Oil-Registry-Cleaner, keine SSD-Defragmentierung, kein Abschalten von Defender/Update/OCSP/NTP, keine Root-CA-MITM.',
    conflictResolutionEn:
      'Completely rejected: No snake-oil registry cleaners, no SSD defragmentation, no disabling Defender/Update/OCSP/NTP, zero Root-CA MITM.',
    status: 'rejected_snake_oil',
  },
];
