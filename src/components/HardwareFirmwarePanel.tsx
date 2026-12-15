import { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  Lock,
  PlugZap,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Language, PowerGuardState, SuiteState } from '../core/types';
import {
  evaluateAntiBrickGuard,
  generateHardwareFirmwareScript,
  isOfficialVendorSupportUrl,
} from '../core/firmwareEngine';

interface HardwareFirmwarePanelProps {
  lang: Language;
  state: SuiteState;
  onToggleComponent: (id: string) => void;
  onPresetSelect: (mode: 'safe_only' | 'none') => void;
  onSearchFirmware: () => void;
  onExecuteSafeFixes: (antiBrickAcknowledged: boolean) => void;
  onUpdatePowerGuard: (patch: Partial<PowerGuardState>) => void;
}

export function HardwareFirmwarePanel({
  lang,
  state,
  onToggleComponent,
  onPresetSelect,
  onSearchFirmware,
  onExecuteSafeFixes,
  onUpdatePowerGuard,
}: HardwareFirmwarePanelProps) {
  const isDe = lang === 'de';
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [antiBrickAck, setAntiBrickAck] = useState(false);

  const selectedCount = state.hardwareComponents.filter((h) => h.selectable && h.selected).length;
  const evaluation = evaluateAntiBrickGuard(state);

  const handleOpenConfirm = () => {
    setAntiBrickAck(false);
    setConfirmOpen(true);
  };

  const handleConfirmExecute = () => {
    onExecuteSafeFixes(antiBrickAck || (!evaluation.hasHighRiskFirmware && evaluation.guidedFirmwareTargets.length === 0));
    setConfirmOpen(false);
    setAntiBrickAck(false);
  };

  const handleExportHardwarePs1 = () => {
    const script = generateHardwareFirmwareScript(state);
    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AegisHorizon_Hardware_Audit_Fix.ps1';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const needsAck = evaluation.hasHighRiskFirmware || evaluation.guidedFirmwareTargets.length > 0;
  const confirmDisabled =
    evaluation.selectedComponents.length === 0 ||
    evaluation.blockedByPower ||
    (needsAck && !antiBrickAck);

  return (
    <section
      aria-labelledby="hw-firmware-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 id="hw-firmware-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isDe
                ? 'Hardware-Auswahl, Firmware-Suche & Anti-Brick-Fix'
                : 'Selectable Hardware, Firmware Search & Anti-Brick Fix'}
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isDe
              ? 'Prüft über offizielle Quellen (Microsoft Update / WHQL · Get-StorageFirmwareInformation · OEM). Kritische Systemgeräte sind gesperrt; UEFI-BIOS wird niemals blind geflasht.'
              : 'Checks official sources only (Microsoft Update / WHQL · Get-StorageFirmwareInformation · OEM). Critical system devices are locked; UEFI-BIOS is never flashed blindly.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onPresetSelect('safe_only')}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {isDe ? 'Sichere wählen' : 'Select Safe'}
          </button>
          <button
            type="button"
            onClick={() => onPresetSelect('none')}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {isDe ? 'Auswahl leeren' : 'Clear'}
          </button>
          <button
            type="button"
            onClick={handleExportHardwarePs1}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {isDe ? 'Audit.ps1' : 'Audit.ps1'}
          </button>
        </div>
      </div>

      {/* Anti-Brick Power & BitLocker Telemetry Guard Bar */}
      <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            {state.powerGuard.onAcPower ? (
              <PlugZap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <BatteryCharging className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            )}
            {state.powerGuard.onAcPower
              ? isDe
                ? `Netzteil aktiv (${state.powerGuard.batteryPercent} %)`
                : `AC Power Connected (${state.powerGuard.batteryPercent}%)`
              : isDe
                ? `Akkubetrieb (${state.powerGuard.batteryPercent} % — Firmware-Sperre aktiv)`
                : `On Battery (${state.powerGuard.batteryPercent}% — Firmware Guard Active)`}
          </span>

          <span className="text-slate-500 dark:text-slate-400">
            BitLocker:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {state.powerGuard.bitlockerActive ? (isDe ? 'Aktiv (Hinweis)' : 'Active (Advisory)') : 'Off'}
            </strong>
          </span>

          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {isDe ? 'Markiert:' : 'Selected:'} {selectedCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdatePowerGuard({
                onAcPower: !state.powerGuard.onAcPower,
                batteryPercent: state.powerGuard.onAcPower ? 28 : 91,
              })
            }
            className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {state.powerGuard.onAcPower
              ? isDe
                ? 'Akkubetrieb simulieren'
                : 'Simulate Battery Mode'
              : isDe
                ? 'Netzteil wieder anschließen'
                : 'Reconnect AC Power'}
          </button>
        </div>
      </div>

      {/* Hardware Components List */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {state.hardwareComponents.map((hw) => {
          const isLocked = !hw.selectable;
          const isHighRisk = hw.riskLevel === 'high';
          const isPnpFault = hw.configManagerErrorCode !== 0;
          const urlTrusted = isOfficialVendorSupportUrl(hw.officialSupportUrl);

          return (
            <div
              key={hw.id}
              className={`px-6 py-4 transition-colors ${
                isLocked
                  ? 'bg-slate-50/70 dark:bg-slate-950/40 opacity-85'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="pt-0.5 shrink-0">
                    <input
                      id={`hw-check-${hw.id}`}
                      type="checkbox"
                      checked={hw.selected}
                      disabled={isLocked}
                      onChange={() => onToggleComponent(hw.id)}
                      aria-label={`${hw.name} (${isDe ? hw.deviceClassLabelDe : hw.deviceClassLabelEn})`}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-sky-600 focus:ring-sky-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor={`hw-check-${hw.id}`}
                        className={`text-sm font-semibold ${
                          isLocked
                            ? 'text-slate-500 dark:text-slate-400 cursor-not-allowed'
                            : 'text-slate-900 dark:text-slate-100 cursor-pointer'
                        }`}
                      >
                        {hw.name}
                      </label>

                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {isDe ? hw.deviceClassLabelDe : hw.deviceClassLabelEn}
                      </span>

                      {isLocked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          {isDe ? 'Gesperrt' : 'Locked'}
                        </span>
                      ) : isHighRisk ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                          <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                          {isDe ? 'Hochrisiko-Firmware' : 'High-Risk Firmware'}
                        </span>
                      ) : hw.riskLevel === 'medium' ? (
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                          {isDe ? 'Mittel (Controller)' : 'Medium (Controller)'}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          {isDe ? 'Sicher wählbar' : 'Safe Selectable'}
                        </span>
                      )}

                      {isPnpFault ? (
                        <span className="text-xs font-mono text-amber-600 dark:text-amber-400">
                          ConfigManagerErrorCode: {hw.configManagerErrorCode}
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
                          Code 0 (OK)
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        {isDe ? 'Hersteller:' : 'Vendor:'} <strong className="font-medium text-slate-700 dark:text-slate-300">{hw.vendor}</strong>
                      </span>
                      <span className="font-mono">
                        {isDe ? 'Aktuell:' : 'Current:'} {hw.currentVersion}
                      </span>
                      {hw.latestCatalogVersion && (
                        <span className="font-mono text-sky-600 dark:text-sky-400">
                          {isDe ? 'Katalog:' : 'Catalog:'} {hw.latestCatalogVersion}
                        </span>
                      )}
                      {hw.lastCheckedAt && (
                        <span className="font-mono">
                          {isDe ? 'Geprüft:' : 'Checked:'} {hw.lastCheckedAt}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed pt-0.5">
                      {isLocked
                        ? isDe
                          ? hw.lockedReasonDe
                          : hw.lockedReasonEn
                        : isDe
                          ? hw.findingDe
                          : hw.findingEn}
                    </p>

                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        {isDe ? 'Empfehlung:' : 'Next step:'}{' '}
                        <span className="text-slate-700 dark:text-slate-300">
                          {isDe ? hw.recommendedStepDe : hw.recommendedStepEn}
                        </span>
                      </span>
                      {urlTrusted && (
                        <a
                          href={hw.officialSupportUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <span>{isDe ? 'Offizielle Support-Quelle' : 'Official Vendor Portal'}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right status indicator */}
                <div className="shrink-0 flex md:flex-col md:items-end justify-between gap-1 text-xs">
                  {hw.searchStatus === 'repaired' && (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDe ? 'Sicher behoben' : 'Safely Fixed'}
                    </span>
                  )}
                  {hw.searchStatus === 'pnp_fault_fixable' && (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDe ? 'PnP-Fix bereit' : 'PnP Fix Ready'}
                    </span>
                  )}
                  {hw.searchStatus === 'driver_update_whql' && (
                    <span className="inline-flex items-center gap-1 font-medium text-sky-600 dark:text-sky-400 whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDe ? 'WHQL-Paket bereit' : 'WHQL Package Ready'}
                    </span>
                  )}
                  {hw.searchStatus === 'oem_firmware_advisory' && (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDe ? 'OEM Anti-Brick Pfad' : 'OEM Anti-Brick Path'}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[220px]">
                    {hw.officialSource}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Action Footer */}
      <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          {isDe
            ? 'Anti-Brick-Garantie: Vor jedem Fix erfolgt Backup-Prüfung, Strom-Check & Protokollierung.'
            : 'Anti-Brick Guarantee: Backup snapshot, AC power guard & logging precede every fix.'}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSearchFirmware}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            {isDe ? 'Firmware suchen' : 'Search Firmware'}
          </button>

          <button
            type="button"
            onClick={handleOpenConfirm}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {isDe ? 'Auswahl sicher fixen' : 'Safely Fix Selection'}
          </button>
        </div>
      </div>

      {/* Live Hardware & Firmware Log */}
      <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
          {isDe ? 'Live Hardware- & Firmware-Protokoll' : 'Live Hardware & Firmware Log'}
        </div>
        <div className="space-y-1.5 max-h-40 overflow-y-auto font-mono text-xs">
          {state.hardwareLog.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2">
              <span className="text-slate-500 shrink-0">[{entry.timestamp}]</span>
              <span
                className={
                  entry.level === 'blocked'
                    ? 'text-rose-400'
                    : entry.level === 'warning'
                      ? 'text-amber-300'
                      : entry.level === 'success'
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                }
              >
                {isDe ? entry.messageDe : entry.messageEn}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Anti-Brick Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="antibrick-modal-title"
        >
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-500" aria-hidden="true" />
                <h4 id="antibrick-modal-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isDe
                    ? 'Anti-Brick-Sicherheitsdialog: Auswahl prüfen & bestätigen'
                    : 'Anti-Brick Safety Dialog: Review & Confirm'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label={isDe ? 'Dialog schließen' : 'Close dialog'}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs leading-relaxed">
              {evaluation.blockedByPower && (
                <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-medium">
                  {isDe ? evaluation.blockReasonDe : evaluation.blockReasonEn}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800/70">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {isDe ? 'Strom- & System-Check' : 'Power & System Check'}
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    {state.powerGuard.onAcPower
                      ? isDe
                        ? `Netzteil aktiv · Akku ${state.powerGuard.batteryPercent} %`
                        : `AC Connected · Battery ${state.powerGuard.batteryPercent}%`
                      : isDe
                        ? `Akkubetrieb (${state.powerGuard.batteryPercent} %) — Bitte Netzteil anschließen!`
                        : `On Battery (${state.powerGuard.batteryPercent}%) — Connect AC Power!`}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800/70">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {isDe ? 'Backup & Rollback' : 'Backup & Rollback'}
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    {isDe
                      ? 'Systemwiederherstellungspunkt & Snapshot werden im Rollback-Center gesichert.'
                      : 'Restore point & transaction snapshot saved in Rollback Center.'}
                  </div>
                </div>
              </div>

              {evaluation.safeFixTargets.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    {isDe
                      ? `Automatisch geprüfte Treiber- / PnP-Fixes (${evaluation.safeFixTargets.length}):`
                      : `Automated Safe Driver / PnP Fixes (${evaluation.safeFixTargets.length}):`}
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-slate-600 dark:text-slate-300">
                    {evaluation.safeFixTargets.map((item) => (
                      <li key={item.id}>
                        {item.name} — {item.officialSource}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {evaluation.guidedFirmwareTargets.length > 0 && (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="font-semibold text-amber-800 dark:text-amber-300">
                    {isDe
                      ? `Hochrisiko / Controller-Firmware (Anti-Brick geschützt — ${evaluation.guidedFirmwareTargets.length}):`
                      : `High-Risk / Controller Firmware (Anti-Brick Protected — ${evaluation.guidedFirmwareTargets.length}):`}
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
                    {evaluation.guidedFirmwareTargets.map((item) => (
                      <li key={item.id}>
                        <strong>{item.name}</strong>: {isDe ? item.recommendedStepDe : item.recommendedStepEn}
                      </li>
                    ))}
                  </ul>
                  {(isDe ? evaluation.warningsDe : evaluation.warningsEn).map((w, idx) => (
                    <p key={idx} className="text-amber-900 dark:text-amber-200">
                      {w}
                    </p>
                  ))}

                  <label className="flex items-start gap-2 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={antiBrickAck}
                      onChange={(e) => setAntiBrickAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-amber-500 text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-slate-800 dark:text-slate-100 font-medium">
                      {isDe
                        ? 'Ich bestätige Netzteil-Anschluss, BitLocker-Wiederherstellungsschlüssel-Hinweis und dass UEFI/BIOS niemals blind roh geflasht wird.'
                        : 'I confirm AC power connection, BitLocker recovery key readiness, and verified OEM/WU-only UEFI guidance.'}
                    </span>
                  </label>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-slate-50 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isDe ? 'Abbrechen' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={confirmDisabled}
                onClick={handleConfirmExecute}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isDe ? 'Sicher ausführen & protokollieren' : 'Execute Safely & Log'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
