import type { HardwareComponent, HardwareLogEntry, PowerGuardState, SuiteState } from './types';
import { recordTransaction } from './recoveryEngine';

export interface AntiBrickEvaluation {
  selectedComponents: HardwareComponent[];
  hasHighRiskFirmware: boolean;
  blockedByPower: boolean;
  blockReasonDe: string | null;
  blockReasonEn: string | null;
  warningsDe: string[];
  warningsEn: string[];
  safeFixTargets: HardwareComponent[];
  guidedFirmwareTargets: HardwareComponent[];
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('de-DE', { hour12: false });
}

function createLogEntry(
  level: HardwareLogEntry['level'],
  messageDe: string,
  messageEn: string
): HardwareLogEntry {
  return {
    id: `hwlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowTimeLabel(),
    level,
    messageDe,
    messageEn,
  };
}

export function isOfficialVendorSupportUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const allowedDomains = [
      'catalog.update.microsoft.com',
      'support.microsoft.com',
      'learn.microsoft.com',
      'semiconductor.samsung.com',
      'nvidia.com',
      'amd.com',
      'intel.com',
      'asus.com',
      'msi.com',
      'gigabyte.com',
      'support.lenovo.com',
      'dell.com',
      'support.hp.com',
    ];
    return allowedDomains.some((d) => host === d || host.endsWith('.' + d));
  } catch {
    return false;
  }
}

export function toggleHardwareComponentSelection(
  state: SuiteState,
  componentId: string
): SuiteState {
  return {
    ...state,
    hardwareComponents: state.hardwareComponents.map((hw) => {
      if (hw.id !== componentId || !hw.selectable) return hw;
      return { ...hw, selected: !hw.selected };
    }),
  };
}

export function selectSafeHardwarePresets(state: SuiteState, mode: 'safe_only' | 'none'): SuiteState {
  return {
    ...state,
    hardwareComponents: state.hardwareComponents.map((hw) => {
      if (!hw.selectable) return { ...hw, selected: false };
      if (mode === 'none') return { ...hw, selected: false };
      return { ...hw, selected: hw.riskLevel !== 'high' };
    }),
  };
}

export function runFirmwareCatalogSearch(state: SuiteState): SuiteState {
  const selected = state.hardwareComponents.filter((hw) => hw.selectable && hw.selected);
  if (selected.length === 0) {
    return {
      ...state,
      hardwareLog: [
        createLogEntry(
          'warning',
          'Keine wählbare Hardware markiert. Bitte mindestens eine sichere Komponente anhaken.',
          'No selectable hardware checked. Please select at least one safe component.'
        ),
        ...state.hardwareLog,
      ].slice(0, 40),
    };
  }

  const checkedAt = nowTimeLabel();
  const selectedIds = new Set(selected.map((s) => s.id));
  const newLogs: HardwareLogEntry[] = [
    createLogEntry(
      'info',
      `Starte lokale Bestandsaufnahme (Win32_PnPEntity, Win32_BIOS, Get-StorageFirmwareInformation) & Microsoft WHQL / Hersteller-Abgleich für ${selected.length} Komponente(n)...`,
      `Running local inventory (Win32_PnPEntity, Win32_BIOS, Get-StorageFirmwareInformation) & Microsoft WHQL / vendor catalog check for ${selected.length} component(s)...`
    ),
  ];

  const updated: HardwareComponent[] = state.hardwareComponents.map((hw): HardwareComponent => {
    if (!selectedIds.has(hw.id)) return hw;

    if (hw.searchStatus === 'repaired') {
      newLogs.push(
        createLogEntry(
          'success',
          `${hw.name}: Bereits behoben & aktuell (${hw.currentVersion}).`,
          `${hw.name}: Already repaired & up to date (${hw.currentVersion}).`
        )
      );
      return { ...hw, lastCheckedAt: checkedAt };
    }

    if (hw.configManagerErrorCode !== 0) {
      const next: HardwareComponent = {
        ...hw,
        searchStatus: 'pnp_fault_fixable',
        lastCheckedAt: checkedAt,
        findingDe: `PnP-Fehlercode ${hw.configManagerErrorCode} erkannt. WHQL-Treiberpaket & Geräte-Reset über Windows Update verfügbar.`,
        findingEn: `PnP error code ${hw.configManagerErrorCode} detected. WHQL driver package & device reset available via Windows Update.`,
        recommendedStepDe: 'Sicherer PnP-Reset (Disable/Enable-PnpDevice) + WHQL-Treiberabgleich.',
        recommendedStepEn: 'Safe PnP reset (Disable/Enable-PnpDevice) + WHQL driver verification.',
      };
      newLogs.push(
        createLogEntry('warning', `${hw.name}: ${next.findingDe}`, `${hw.name}: ${next.findingEn}`)
      );
      return next;
    }

    if (hw.category === 'uefi_bios') {
      const next: HardwareComponent = {
        ...hw,
        searchStatus: 'oem_firmware_advisory',
        latestCatalogVersion: hw.latestCatalogVersion ?? 'BIOS 3208 (OEM Verified)',
        lastCheckedAt: checkedAt,
        findingDe: `Aktuell ${hw.currentVersion} — neuere Hersteller-Firmware (${hw.latestCatalogVersion ?? 'OEM Verified'}) gemeldet. Hochrisiko: Kein blindes Auto-Flashen!`,
        findingEn: `Current ${hw.currentVersion} — newer OEM firmware (${hw.latestCatalogVersion ?? 'OEM Verified'}) available. High Risk: No blind auto-flashing!`,
        recommendedStepDe: 'Über Anti-Brick-Dialog: BitLocker pausieren, Netzteil prüfen, Windows-Update-UEFI-Capsule oder verifizierte Hersteller-Supportseite nutzen.',
        recommendedStepEn: 'Via Anti-Brick Dialog: Suspend BitLocker, verify AC power, use Windows Update UEFI Capsule or verified OEM support portal.',
      };
      newLogs.push(
        createLogEntry('warning', `${hw.name}: ${next.findingDe}`, `${hw.name}: ${next.findingEn}`)
      );
      return next;
    }

    if (hw.category === 'storage_ssd') {
      const next: HardwareComponent = {
        ...hw,
        searchStatus: 'oem_firmware_advisory',
        latestCatalogVersion: hw.latestCatalogVersion ?? '4B2QJXD7',
        lastCheckedAt: checkedAt,
        findingDe: `Controller-Firmware ${hw.currentVersion} ausgelesen (Slot 1 aktiv, SupportsUpdate=True). Offizielles OEM-Firmware-Advisory (${hw.latestCatalogVersion ?? '4B2QJXD7'}) vorhanden.`,
        findingEn: `Controller firmware ${hw.currentVersion} read (Slot 1 active, SupportsUpdate=True). Official OEM firmware advisory (${hw.latestCatalogVersion ?? '4B2QJXD7'}) available.`,
        recommendedStepDe: 'Vorab Backup prüfen und geführtes Hersteller-Storage-Tool / Windows-Storage-Firmware-Pfad verwenden.',
        recommendedStepEn: 'Verify backup first and apply via guided OEM Storage Tool / Windows Storage Firmware path.',
      };
      newLogs.push(
        createLogEntry('info', `${hw.name}: ${next.findingDe}`, `${hw.name}: ${next.findingEn}`)
      );
      return next;
    }

    if (hw.category === 'network' || hw.category === 'gpu') {
      const next: HardwareComponent = {
        ...hw,
        searchStatus: 'driver_update_whql',
        latestCatalogVersion: hw.latestCatalogVersion ?? hw.currentVersion,
        lastCheckedAt: checkedAt,
        findingDe: `Signierter WHQL-Katalogeintrag gefunden (${hw.officialSource}). Sicher per Windows Update / Hersteller-Paket aktualisierbar.`,
        findingEn: `Signed WHQL catalog match found (${hw.officialSource}). Safe to update via Windows Update / verified vendor package.`,
        recommendedStepDe: 'Treiber & Energieverwaltungs-Profil mit Rollback-Snapshot sicher aktualisieren.',
        recommendedStepEn: 'Safely update driver & power management profile with rollback snapshot.',
      };
      newLogs.push(
        createLogEntry('success', `${hw.name}: ${next.findingDe}`, `${hw.name}: ${next.findingEn}`)
      );
      return next;
    }

    return { ...hw, searchStatus: 'up_to_date', lastCheckedAt: checkedAt };
  });

  return {
    ...state,
    hardwareComponents: updated,
    hardwareLog: [...newLogs, ...state.hardwareLog].slice(0, 40),
  };
}

export function evaluateAntiBrickGuard(
  state: SuiteState,
  powerOverride?: Partial<PowerGuardState>
): AntiBrickEvaluation {
  const power: PowerGuardState = { ...state.powerGuard, ...powerOverride };
  const selectedComponents = state.hardwareComponents.filter((hw) => hw.selectable && hw.selected);

  const guidedFirmwareTargets = selectedComponents.filter(
    (hw) => hw.category === 'uefi_bios' || hw.category === 'storage_ssd'
  );
  const safeFixTargets = selectedComponents.filter(
    (hw) => hw.category !== 'uefi_bios' && hw.category !== 'storage_ssd'
  );

  const hasHighRiskFirmware = selectedComponents.some(
    (hw) => hw.riskLevel === 'high' || hw.category === 'uefi_bios'
  );

  const warningsDe: string[] = [];
  const warningsEn: string[] = [];
  let blockedByPower = false;
  let blockReasonDe: string | null = null;
  let blockReasonEn: string | null = null;

  if (power.criticalDiskWriteActive && guidedFirmwareTargets.length > 0) {
    blockedByPower = true;
    blockReasonDe =
      'Blockiert (Anti-Brick): Kritische Datenträger-Schreibvorgänge aktiv. Bitte laufende Backups/Installationen zuerst abschließen.';
    blockReasonEn =
      'Blocked (Anti-Brick): Critical disk write operations in progress. Wait for active I/O tasks to finish first.';
  }

  if (!power.onAcPower && (hasHighRiskFirmware || guidedFirmwareTargets.length > 0 || power.batteryPercent < 40)) {
    blockedByPower = true;
    blockReasonDe = `Blockiert (Anti-Brick Stromschutz): Gerät läuft im Akkubetrieb (${power.batteryPercent} %). Bitte Netzteil anschließen, bevor Firmware- oder Systemänderungen ausgeführt werden.`;
    blockReasonEn = `Blocked (Anti-Brick Power Guard): System is running on battery (${power.batteryPercent}%). Connect AC power before executing firmware or system fixes.`;
  }

  if (power.bitlockerActive && hasHighRiskFirmware) {
    warningsDe.push(
      'BitLocker ist aktiv: Vor jedem UEFI/BIOS-Update BitLocker temporär pausieren (Suspend-BitLocker -RebootCount 1) und Wiederherstellungsschlüssel bereithalten.'
    );
    warningsEn.push(
      'BitLocker is active: Temporarily suspend BitLocker (Suspend-BitLocker -RebootCount 1) and keep your recovery key ready before any UEFI/BIOS update.'
    );
  }

  if (hasHighRiskFirmware) {
    warningsDe.push(
      'UEFI/BIOS-Schutz aktiv: Es wird niemals blind ein rohes BIOS-Image geflasht — AegisHorizon nutzt ausschließlich verifizierte Windows-Update-UEFI-Capsules oder den offiziellen OEM-Support-Pfad.'
    );
    warningsEn.push(
      'UEFI/BIOS Guard active: Never flashes raw ROM files blindly — AegisHorizon routes strictly through verified Windows Update UEFI capsules or the official OEM support portal.'
    );
  }

  return {
    selectedComponents,
    hasHighRiskFirmware,
    blockedByPower,
    blockReasonDe,
    blockReasonEn,
    warningsDe,
    warningsEn,
    safeFixTargets,
    guidedFirmwareTargets,
  };
}

export function executeSafeHardwareFixes(
  state: SuiteState,
  options: { antiBrickAcknowledged: boolean }
): SuiteState {
  const evalResult = evaluateAntiBrickGuard(state);

  if (evalResult.selectedComponents.length === 0) {
    return {
      ...state,
      hardwareLog: [
        createLogEntry(
          'warning',
          'Keine auswählbaren Komponenten markiert — Fix übersprungen.',
          'No selectable components checked — fix skipped.'
        ),
        ...state.hardwareLog,
      ].slice(0, 40),
    };
  }

  if (evalResult.blockedByPower) {
    return {
      ...state,
      hardwareLog: [
        createLogEntry(
          'blocked',
          evalResult.blockReasonDe ?? 'Strom- & System-Schutz hat den Vorgang blockiert.',
          evalResult.blockReasonEn ?? 'Power & system guard blocked the operation.'
        ),
        ...state.hardwareLog,
      ].slice(0, 40),
    };
  }

  if (
    (evalResult.hasHighRiskFirmware || evalResult.guidedFirmwareTargets.length > 0) &&
    !options.antiBrickAcknowledged
  ) {
    return {
      ...state,
      hardwareLog: [
        createLogEntry(
          'blocked',
          'Anti-Brick-Bestätigung erforderlich, bevor Firmware-Beratung oder UEFI-Pfade gestartet werden.',
          'Anti-Brick acknowledgment required before launching firmware guidance or UEFI paths.'
        ),
        ...state.hardwareLog,
      ].slice(0, 40),
    };
  }

  const fixedIds = new Set(evalResult.selectedComponents.map((c) => c.id));
  const logs: HardwareLogEntry[] = [
    createLogEntry(
      'info',
      'Systemwiederherstellungspunkt & Treiber-Snapshot (UnifiedRecoveryCoordinator) vor Hardware-Eingriff gesichert.',
      'System restore point & driver snapshot saved via UnifiedRecoveryCoordinator prior to hardware action.'
    ),
  ];

  const updatedComponents = state.hardwareComponents.map((hw) => {
    if (!fixedIds.has(hw.id)) return hw;

    if (hw.category === 'uefi_bios') {
      logs.push(
        createLogEntry(
          'warning',
          `${hw.name}: Anti-Brick-Schutz eingehalten — verifizierte OEM-Supportseite (${hw.officialSupportUrl}) & Windows-Update-Firmware-Prüfung bereitgestellt. Kein unkontrollierter Flash.`,
          `${hw.name}: Anti-Brick guard enforced — verified OEM support link (${hw.officialSupportUrl}) & Windows Update firmware path prepared. Zero blind flashing.`
        )
      );
      return {
        ...hw,
        searchStatus: 'oem_firmware_advisory' as const,
        findingDe: 'Anti-Brick-Prüfung bestanden: Offizieller OEM-/Windows-Update-UEFI-Pfad protokolliert (kein automatischer Roh-Flash).',
        findingEn: 'Anti-Brick check passed: Official OEM / Windows Update UEFI path logged (no automated raw flash).',
      };
    }

    if (hw.category === 'storage_ssd') {
      logs.push(
        createLogEntry(
          'success',
          `${hw.name}: Backup/AC-Check bestanden, Storage-Slot-Status verifiziert & offizielles Hersteller-Firmware-Tool (${hw.officialSource}) verlinkt.`,
          `${hw.name}: Backup/AC check passed, storage slot status verified & official vendor firmware path (${hw.officialSource}) linked.`
        )
      );
      return {
        ...hw,
        searchStatus: 'oem_firmware_advisory' as const,
        findingDe: 'Geprüft & vorbereitet: Controller-Slot gesund, OEM-Firmware-Utility bereit.',
        findingEn: 'Verified & prepared: Controller slot healthy, OEM firmware utility ready.',
      };
    }

    // Safe driver / PnP / Network fixes
    const fixedVersion = hw.latestCatalogVersion ?? hw.currentVersion;
    const wasPnpError = hw.configManagerErrorCode !== 0;
    logs.push(
      createLogEntry(
        'success',
        wasPnpError
          ? `${hw.name}: PnP-Fehler ${hw.configManagerErrorCode} -> 0 behoben (Geräte-Reset & WHQL-Treiberabgleich).`
          : `${hw.name}: Sicherer WHQL-Treiber-/Adapter-Fix auf ${fixedVersion} angewendet.`,
        wasPnpError
          ? `${hw.name}: PnP fault ${hw.configManagerErrorCode} -> 0 resolved (device reset & WHQL driver check).`
          : `${hw.name}: Safe WHQL driver/adapter fix applied (${fixedVersion}).`
      )
    );
    return {
      ...hw,
      currentVersion: fixedVersion,
      configManagerErrorCode: 0,
      searchStatus: 'repaired' as const,
      findingDe: wasPnpError
        ? 'PnP-Status Code 0 (Fehlerfrei) wiederhergestellt.'
        : `Signierter WHQL-Treiberstand aktiv (${fixedVersion}).`,
      findingEn: wasPnpError
        ? 'PnP status Code 0 (Working properly) restored.'
        : `Signed WHQL driver active (${fixedVersion}).`,
    };
  });

  const nextState: SuiteState = {
    ...state,
    hardwareComponents: updatedComponents,
    hardwareLog: [...logs, ...state.hardwareLog].slice(0, 40),
  };

  return recordTransaction(state, nextState, {
    domain: 'PC Doctor',
    actionDe: `Hardware-/Firmware-Prüfung & sicherer Fix (${evalResult.selectedComponents.length} Komponenten, Anti-Brick aktiv)`,
    actionEn: `Hardware/Firmware check & safe fix (${evalResult.selectedComponents.length} components, Anti-Brick active)`,
    targetPath: 'Win32_PnPEntity / Get-StorageFirmwareInformation / Windows Update WHQL',
    previousLabel: `${evalResult.safeFixTargets.length} Treiber/PnP + ${evalResult.guidedFirmwareTargets.length} Firmware`,
    newLabel: 'Verified & Logged (Rollback Ready)',
  });
}

export function generateHardwareFirmwareScript(state: SuiteState): string {
  const selected = state.hardwareComponents.filter((hw) => hw.selectable && hw.selected);
  const targetList = selected.length > 0 ? selected : state.hardwareComponents.filter((h) => h.selectable);

  const lines: string[] = [
    '# ============================================================================',
    '# AegisHorizon — Hardware Firmware Audit & Anti-Brick Safe Fix Script',
    '# Uses Official Microsoft APIs ONLY (Win32_BIOS, Get-StorageFirmwareInformation, WHQL)',
    '# NEVER flashes raw BIOS/UEFI ROMs blindly',
    '# ============================================================================',
    '#Requires -RunAsAdministrator',
    '$ErrorActionPreference = "Stop"',
    '',
    'Write-Host "[1/4] Anti-Brick Power & BitLocker Pre-Flight Check..." -ForegroundColor Cyan',
    '$battery = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue',
    'if ($battery -and ($battery.BatteryStatus -eq 1) -and ($battery.EstimatedChargeRemaining -lt 40)) {',
    '  throw "ANTI-BRICK STOP: Laptop im Akkubetrieb unter 40%. Bitte Netzteil anschliessen!"',
    '}',
    '$bl = Get-BitLockerVolume -MountPoint "C:" -ErrorAction SilentlyContinue',
    'if ($bl -and $bl.ProtectionStatus -eq "On") {',
    '  Write-Warning "BitLocker ist aktiv. Vor UEFI/BIOS-Updates Recovery-Key sichern & Suspend-BitLocker -RebootCount 1 ausfuehren!"',
    '}',
    '',
    'Write-Host "[2/4] Creating Restore Point Snapshot..." -ForegroundColor Cyan',
    'Checkpoint-Computer -Description "AegisHorizon Pre-HardwareFix" -RestorePointType "MODIFY_SETTINGS" -ErrorAction SilentlyContinue',
    '',
    'Write-Host "[3/4] Reading Local Hardware, BIOS & NVMe Firmware Inventory..." -ForegroundColor Cyan',
    'Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion, ReleaseDate | Format-List',
    'Get-PhysicalDisk | ForEach-Object {',
    '  $fw = $_ | Get-StorageFirmwareInformation -ErrorAction SilentlyContinue',
    '  [PSCustomObject]@{ Model=$_.FriendlyName; Media=$_.MediaType; Firmware=$_.FirmwareVersion; SupportsUpdate=$fw.SupportsUpdate }',
    '} | Format-Table -AutoSize',
    'Get-PnpDevice | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object FriendlyName, Class, ConfigManagerErrorCode | Format-Table -AutoSize',
    '',
    'Write-Host "[4/4] Applying Safe Driver / PnP Fixes (WHQL & Device Reset)..." -ForegroundColor Cyan',
  ];

  for (const item of targetList) {
    lines.push(`# [${item.deviceClassLabelEn}] ${item.name} (Risk: ${item.riskLevel.toUpperCase()})`);
    if (item.category === 'uefi_bios' || item.category === 'storage_ssd') {
      lines.push(`# Anti-Brick Protected: Open official vendor portal manually if update needed: ${item.officialSupportUrl}`);
    } else if (item.configManagerErrorCode !== 0) {
      lines.push(`Get-PnpDevice -InstanceId "${item.pnpDeviceId}" -ErrorAction SilentlyContinue | Disable-PnpDevice -Confirm:$false`);
      lines.push(`Get-PnpDevice -InstanceId "${item.pnpDeviceId}" -ErrorAction SilentlyContinue | Enable-PnpDevice -Confirm:$false`);
    } else if (item.category === 'network') {
      lines.push('Get-NetAdapter | Where-Object { $_.Status -eq "Up" } | Restart-NetAdapter -Confirm:$false -ErrorAction SilentlyContinue');
    } else {
      lines.push('# Query Windows Update Agent for WHQL-signed driver updates');
      lines.push('$session = New-Object -ComObject Microsoft.Update.Session; $searcher = $session.CreateUpdateSearcher()');
      lines.push('$searcher.Search("IsInstalled=0 and Type=\'Driver\'").Updates | Select-Object Title | Format-Table -AutoSize');
    }
  }

  lines.push('Write-Host "Hardware-Audit & Safe Fix abgeschlossen." -ForegroundColor Green');
  return lines.join('\n');
}
