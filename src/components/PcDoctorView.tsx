import { useState } from 'react';
import { CheckCircle2, Cpu, Eraser, Gamepad2, HardDrive, Wrench } from 'lucide-react';
import type { Language, PowerGuardState, SuiteState } from '../core/types';
import { HardwareFirmwarePanel } from './HardwareFirmwarePanel';

interface PcDoctorViewProps {
  lang: Language;
  state: SuiteState;
  onRunDismCheck: () => void;
  onRunWhqlCheck: () => void;
  onRunTrim: (driveId: string) => void;
  onToggleGameMode: () => void;
  onToggleHardwareComponent: (id: string) => void;
  onPresetHardwareSelect: (mode: 'safe_only' | 'none') => void;
  onSearchHardwareFirmware: () => void;
  onExecuteHardwareFixes: (antiBrickAcknowledged: boolean) => void;
  onUpdatePowerGuard: (patch: Partial<PowerGuardState>) => void;
}

export function PcDoctorView({
  lang,
  state,
  onRunDismCheck,
  onRunWhqlCheck,
  onRunTrim,
  onToggleGameMode,
  onToggleHardwareComponent,
  onPresetHardwareSelect,
  onSearchHardwareFirmware,
  onExecuteHardwareFixes,
  onUpdatePowerGuard,
}: PcDoctorViewProps) {
  const isDe = lang === 'de';
  const [shredderMedia, setShredderMedia] = useState<'ssd' | 'hdd'>('ssd');
  const [shredderResult, setShredderResult] = useState<string | null>(null);

  const handleShredderAction = () => {
    if (shredderMedia === 'ssd') {
      setShredderResult(
        isDe
          ? 'NIST SP 800-88 Rev. 2 Hinweis: SSDs werden NICHT überschrieben (Wear-Leveling macht Mehrfach-Überschreiben wirkungslos und schadet Flash-Zellen). Empfehlung: BitLocker AES-XTS-256 Cryptographic Erase oder herstellerseitiges NVMe Sanitize.'
          : 'NIST SP 800-88 Rev. 2 Advisory: SSDs are NOT overwritten (wear-leveling makes multi-pass wiping ineffective and damages flash cells). Use BitLocker AES-XTS-256 Cryptographic Erase or hardware NVMe Sanitize.'
      );
    } else {
      setShredderResult(
        isDe
          ? 'NIST SP 800-88 Rev. 2 Clear (HDD): 1-Pass-Nullung + Sektor-Verifizierung bereit (kein veralteter 35-Pass-Gutmann-Unsinn).'
          : 'NIST SP 800-88 Rev. 2 Clear (HDD): 1-pass zero-fill + sector verification ready (no obsolete 35-pass Gutmann wear).'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Hardware & Reliability Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Win32_ReliabilityStabilityMetrics
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {state.reliabilityIndex.toFixed(1)} / 10
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            {isDe ? 'Stabil · 0 BSOD / WHEA (14 Tage)' : 'Stable · 0 BSOD / WHEA (14 days)'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'Akku-Gesundheit (Design vs. Full)' : 'Battery Health (Design vs. Full)'}
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {state.batteryHealthPercent}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'Nominal · Kein Zell-Alarm' : 'Nominal · No cell degradation alert'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isDe ? 'Reversibler Game- & Fokus-Modus' : 'Reversible Game & Focus Mode'}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              {state.network.gameModeActive
                ? isDe
                  ? 'Aktiv (Höchstleistung + Split-Netzwerk)'
                  : 'Active (High Perf + Split Network)'
                : isDe
                  ? 'Bereit (Ausbalanciert)'
                  : 'Standby (Balanced)'}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleGameMode}
            className={`mt-3 inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              state.network.gameModeActive
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
            {state.network.gameModeActive
              ? isDe
                ? 'Zurücksetzen'
                : 'Restore Defaults'
              : isDe
                ? 'Game-Modus testen'
                : 'Activate Game Mode'}
          </button>
        </div>
      </section>

      {/* S.M.A.R.T. / NVMe & Scientific Storage Maintenance */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isDe
                ? 'S.M.A.R.T. / NVMe-Diagnose & Speicherwartung (Kein SSD-Defrag!)'
                : 'S.M.A.R.T. / NVMe Diagnostics & Storage Maintenance (No SSD Defrag!)'}
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'SSD: Nur TRIM · HDD: Defrag erst > 10 %' : 'SSD: TRIM Only · HDD: Defrag only > 10%'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6 font-medium">{isDe ? 'Laufwerk' : 'Drive'}</th>
                <th className="py-3 px-4 font-medium">{isDe ? 'Typ' : 'Media'}</th>
                <th className="py-3 px-4 font-medium text-right">{isDe ? 'Zustand' : 'Health'}</th>
                <th className="py-3 px-4 font-medium text-right">{isDe ? 'Temp.' : 'Temp'}</th>
                <th className="py-3 px-4 font-medium text-right">{isDe ? 'Frag.' : 'Frag'}</th>
                <th className="py-3 px-6 font-medium text-right">{isDe ? 'Aktion' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.drives.map((drive) => (
                <tr key={drive.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-slate-100">
                    <div>{drive.model}</div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {isDe ? 'Letzter Lauf:' : 'Last run:'} {drive.lastTrimDate}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{drive.mediaType}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {drive.healthPercent}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {drive.tempCelsius} °C
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {drive.fragmentationPercent}%
                  </td>
                  <td className="py-3.5 px-6 text-right">
                    {drive.trimSupported ? (
                      <button
                        type="button"
                        onClick={() => onRunTrim(drive.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        {isDe ? 'TRIM ausführen' : 'Run TRIM'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {drive.fragmentationPercent > 10
                          ? isDe
                            ? 'Defrag empfohlen'
                            : 'Defrag eligible'
                          : isDe
                            ? 'Kein Defrag nötig (< 10 %)'
                            : 'No defrag needed (< 10%)'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selectable Hardware, Firmware Search & Anti-Brick Fix */}
      <HardwareFirmwarePanel
        lang={lang}
        state={state}
        onToggleComponent={onToggleHardwareComponent}
        onPresetSelect={onPresetHardwareSelect}
        onSearchFirmware={onSearchHardwareFirmware}
        onExecuteSafeFixes={onExecuteHardwareFixes}
        onUpdatePowerGuard={onUpdatePowerGuard}
      />

      {/* DISM / SFC / WHQL & NIST SP 800-88 Rev. 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isDe ? 'DISM / SFC Integrität & WHQL-Treiber-Audit' : 'DISM / SFC Integrity & WHQL Driver Audit'}
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isDe
              ? 'Verwendet ausschließlich offizielle Microsoft-Reparatur-APIs statt riskanter Registry-Cleaner.'
              : 'Uses official Microsoft servicing APIs exclusively instead of destructive registry cleaners.'}
          </p>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  DISM /RestoreHealth + sfc /scannow
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {state.dismStatus === 'verified'
                    ? isDe
                      ? 'Komponentenspeicher & Systemdateien integer'
                      : 'Component store & system files verified intact'
                    : isDe
                      ? 'Bereit zur Prüfung'
                      : 'Ready to verify'}
                </div>
              </div>
              <button
                type="button"
                onClick={onRunDismCheck}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
              >
                {state.dismStatus === 'verified' ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {isDe ? 'Geprüft' : 'Verified'}
                  </span>
                ) : isDe ? (
                  'Prüfung starten'
                ) : (
                  'Run Check'
                )}
              </button>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {isDe ? 'WHQL-Treiberprüfung (Windows Update Agent API)' : 'WHQL Driver Audit (Windows Update Agent API)'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {state.whqlStatus === 'verified'
                    ? isDe
                      ? 'Alle Treiber digital signiert · Keine Drittanbieter-Treiber-Downloader'
                      : 'All drivers digitally signed · Zero shady third-party updaters'
                    : isDe
                      ? 'Signaturen prüfen'
                      : 'Verify driver signatures'}
                </div>
              </div>
              <button
                type="button"
                onClick={onRunWhqlCheck}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {state.whqlStatus === 'verified'
                  ? isDe
                    ? 'WHQL OK'
                    : 'WHQL Verified'
                  : isDe
                    ? 'Audit starten'
                    : 'Run Audit'}
              </button>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Eraser className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isDe ? 'NIST SP 800-88 Rev. 2 Datenlösch-Assistent' : 'NIST SP 800-88 Rev. 2 Sanitization Advisor'}
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isDe
              ? 'Unterscheidet wissenschaftlich zwischen Magnet-Festplatte (HDD) und Flash-Speicher (NVMe/SATA SSD).'
              : 'Scientifically distinguishes magnetic platters (HDD) from flash media (NVMe/SATA SSD).'}
          </p>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShredderMedia('ssd');
                  setShredderResult(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  shredderMedia === 'ssd'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                NVMe / SATA SSD
              </button>
              <button
                type="button"
                onClick={() => {
                  setShredderMedia('hdd');
                  setShredderResult(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  shredderMedia === 'hdd'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isDe ? 'Magnet-HDD' : 'Magnetic HDD'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleShredderAction}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              {isDe ? 'Verfahren prüfen' : 'Evaluate Method'}
            </button>
          </div>

          {shredderResult && (
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 p-3.5 rounded-lg bg-slate-100 dark:bg-slate-800/70">
              {shredderResult}
            </p>
          )}
        </section>
      </div>

      {/* Reliability Events */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isDe ? 'Zuverlässigkeits- & Ereignisverlauf' : 'Reliability & Event Log'}
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {state.reliabilityEvents.map((ev) => (
            <div key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{ev.timestamp}</span> · {ev.source}
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200 mt-0.5">
                  {isDe ? ev.summaryDe : ev.summaryEn}
                </div>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                  ev.severity === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {ev.severity === 'warning'
                  ? isDe
                    ? 'Hinweis'
                    : 'Advisory'
                  : isDe
                    ? 'Nominal'
                    : 'Nominal'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
