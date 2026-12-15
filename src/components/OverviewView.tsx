import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  GlobeLock,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { Language, NavSection, ScoreBreakdown, SuiteState } from '../core/types';
import { previewScientificAutopilot } from '../core/autopilotEngine';

interface OverviewViewProps {
  lang: Language;
  state: SuiteState;
  scores: ScoreBreakdown;
  onRunAutopilot: () => void;
  onNavigate: (section: NavSection) => void;
  onToggleGameMode: () => void;
  onToggleWatchdog: () => void;
  onToggleWireGuard: () => void;
}

export function OverviewView({
  lang,
  state,
  scores,
  onRunAutopilot,
  onNavigate,
  onToggleGameMode,
  onToggleWatchdog,
  onToggleWireGuard,
}: OverviewViewProps) {
  const [showPreview, setShowPreview] = useState(false);
  const recommendations = previewScientificAutopilot(state);
  const isDe = lang === 'de';

  const blockedCount = state.dnsLog.filter((item) => item.verdict.startsWith('blackholed')).length;

  return (
    <div className="space-y-8">
      {/* Primary Focal Anchor: Scientific Overall Protection & 1-Click Auto-Pilot */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isDe
                ? `Windows 11 ${state.edition} · Null-Telemetrie · 100 % Reversibel`
                : `Windows 11 ${state.edition} · Zero Telemetry · 100% Reversible`}
            </p>
            <h2 className="text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {isDe
                ? 'Wissenschaftlicher Gesamt-Auto-Pilot'
                : 'Scientific Overall Auto-Pilot'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isDe
                ? 'Vereint BSI SiSyPHuS Datenschutz, offizielle Browser-Enterprise-Policies, Event Horizon AI DNS-Blackhole (127.0.0.1:53) und CIS-Netzwerkhärtung in einer atomaren Transaktion mit automatischem Wiederherstellungspunkt.'
                : 'Unifies BSI SiSyPHuS privacy controls, official browser enterprise policies, Event Horizon AI DNS Blackhole (127.0.0.1:53), and CIS network hardening in one atomic transaction with automatic restore point.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4 shrink-0">
            <div className="text-left lg:text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isDe ? 'Gesamt-Compliance' : 'Overall Compliance'}
              </div>
              <div
                data-testid="overall-score"
                className="text-4xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50"
              >
                {scores.overall}%
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowPreview((prev) => !prev)}
                aria-expanded={showPreview}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                {isDe
                  ? `Live-Vorschau (${recommendations.length})`
                  : `Live Preview (${recommendations.length})`}
                {showPreview ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onRunAutopilot}
                disabled={recommendations.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {recommendations.length === 0
                  ? isDe
                    ? 'Alle Standards aktiv'
                    : 'All Standards Active'
                  : isDe
                    ? 'Auto-Pilot anwenden'
                    : 'Apply Auto-Pilot'}
              </button>
            </div>
          </div>
        </div>

        {/* Transparency Inspector Preview */}
        {showPreview && (
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isDe
                  ? 'Transparenz-Inspektor — Geplante Änderungen vor Ausführung'
                  : 'Transparency Inspector — Planned Mutations Before Execution'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {recommendations.length}{' '}
                {isDe ? 'offene Maßnahmen' : 'pending controls'}
              </span>
            </div>

            {recommendations.length === 0 ? (
              <p className="text-sm text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isDe
                  ? 'Alle empfohlenen evidenzbasierten Maßnahmen sind bereits aktiv. Tor Browser blieb zum Schutz seines Fingerprints unverändert.'
                  : 'All recommended evidence-based controls are already active. Tor Browser remains untouched to preserve fingerprint uniformity.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {isDe ? rec.titleDe : rec.titleEn}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                        {rec.path}
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {rec.domain} · {rec.source}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4-Column Full-Width Domain Score Strip */}
      <section
        aria-label={isDe ? 'Modul-Übersicht' : 'Module Summary'}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <button
          type="button"
          onClick={() => onNavigate('privacy')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-sky-500/60 transition-colors flex flex-col justify-between h-full"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'System-Datenschutz · BSI / CIS' : 'System Privacy · BSI / CIS'}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {scores.privacy}%
            </span>
            <span className="text-xs text-sky-600 dark:text-sky-400 font-medium whitespace-nowrap">
              {isDe ? 'Öffnen' : 'Open'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isDe
              ? `Edition ${state.edition} · Drift-Schutz ${state.network.driftGuardActive ? 'aktiv' : 'aus'}`
              : `Edition ${state.edition} · Drift Guard ${state.network.driftGuardActive ? 'active' : 'off'}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('browsers')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-sky-500/60 transition-colors flex flex-col justify-between h-full"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'Browser-Härtung · Enterprise Policies' : 'Browser Guard · Enterprise Policies'}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {scores.browsers}%
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap">
              {isDe ? 'Tor geschützt' : 'Tor Untouched'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isDe
              ? 'Chrome, Edge, Firefox, Brave · Null MITM'
              : 'Chrome, Edge, Firefox, Brave · Zero MITM'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dns')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-sky-500/60 transition-colors flex flex-col justify-between h-full"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'Netzwerk & Event Horizon DNS' : 'Network & Event Horizon DNS'}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {scores.networkDns}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {blockedCount} {isDe ? 'blockiert' : 'blocked'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isDe
              ? 'Port-53 konfliktfrei · < 2 ms lokale KI'
              : 'Port-53 conflict-free · < 2 ms local AI'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pcdoctor')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-sky-500/60 transition-colors flex flex-col justify-between h-full"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? 'PC-Doktor · S.M.A.R.T. & Integrität' : 'PC Doctor · S.M.A.R.T. & Integrity'}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {scores.pcDoctor}%
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
              {state.reliabilityIndex.toFixed(1)} / 10
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isDe
              ? 'NVMe 38 °C · Nur TRIM · NIST 800-88 Rev. 2'
              : 'NVMe 38 °C · TRIM only · NIST 800-88 Rev. 2'}
          </p>
        </button>
      </section>

      {/* Two-Column Operational Split: Cross-Domain Synergies & Core Architecture Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isDe ? 'Cross-Domain-Synergien & Schnellschalter' : 'Cross-Domain Synergies & Quick Controls'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {isDe
                ? 'Alle Schalter arbeiten über den zentralen Recovery-Coordinator ohne Hintergrundkonflikte.'
                : 'Every toggle routes through the central Recovery Coordinator with zero background conflicts.'}
            </p>

            <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
              <div className="py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <GlobeLock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                    <span>
                      {isDe ? 'WireGuard Tunnel + Blackhole-Kopplung' : 'WireGuard Tunnel + Blackhole Coupling'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isDe
                      ? 'Leitet erlaubte DNS-Queries bei aktivem VPN zwingend durch den Tunnel (0 DNS-Leaks).'
                      : 'Forces allowed DNS queries strictly through the tunnel when VPN is active (0 DNS leaks).'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.network.wireGuardActive}
                  onClick={onToggleWireGuard}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    state.network.wireGuardActive
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {state.network.wireGuardActive
                    ? isDe
                      ? 'Tunnel aktiv'
                      : 'Tunnel Active'
                    : isDe
                      ? 'Aktivieren'
                      : 'Enable'}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                    <span>
                      {isDe ? 'Reversibler Game- & Fokus-Modus' : 'Reversible Game & Focus Mode'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isDe
                      ? 'Aktiviert Windows Game Mode + Höchstleistung, pausiert Indexer und schaltet auf Low-Latency-Split-Profil um.'
                      : 'Enables Windows Game Mode + high performance, pauses indexer scans, and restores automatically on exit.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.network.gameModeActive}
                  onClick={onToggleGameMode}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    state.network.gameModeActive
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {state.network.gameModeActive
                    ? isDe
                      ? 'Aktiv (Beenden)'
                      : 'Active (Revert)'
                    : isDe
                      ? 'Starten'
                      : 'Start'}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                    <span>
                      {isDe ? 'Einziger 24/7-Watchdog-Agent' : 'Single 24/7 Watchdog Agent'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isDe
                      ? 'Überwacht S.M.A.R.T., Privacy-Drift, WireGuard & DNS-Blackhole in einem sparsamen Dienst.'
                      : 'Monitors S.M.A.R.T., privacy drift, WireGuard, and DNS Blackhole inside one lightweight daemon.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.network.watchdogActive}
                  onClick={onToggleWatchdog}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    state.network.watchdogActive
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {state.network.watchdogActive
                    ? isDe
                      ? 'Überwacht'
                      : 'Monitoring'
                    : isDe
                      ? 'Pausiert'
                      : 'Paused'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isDe ? 'Fusions-Architektur & Konflikt-Garantien' : 'Fusion Architecture & Conflict Guarantees'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {isDe
                ? 'Alle Suite-Module teilen sich genau drei koordinierende Kernsysteme.'
                : 'All suite modules share exactly three coordinating kernel services.'}
            </p>

            <dl className="mt-5 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <dt className="font-medium text-slate-900 dark:text-slate-100">
                    NetworkDnsCoordinator
                  </dt>
                  <dd className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isDe
                      ? 'Port 53 (127.0.0.1) + DoH-Upstream + WireGuard-DNS + Browser-Delegation'
                      : 'Port 53 (127.0.0.1) + DoH Upstream + WireGuard DNS + Browser Delegation'}
                  </dd>
                </div>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                  {isDe ? 'Konfliktfrei' : 'Conflict-Free'}
                </span>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <dt className="font-medium text-slate-900 dark:text-slate-100">
                    UnifiedRecoveryCoordinator
                  </dt>
                  <dd className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 break-all">
                    %ProgramData%\AegisHorizon\recovery_snapshot.json
                  </dd>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                  {state.transactions.length} {isDe ? 'Transaktionen' : 'Transactions'}
                </span>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <dt className="font-medium text-slate-900 dark:text-slate-100">
                    {isDe ? 'Do-No-Harm Qualitätsfilter' : 'Do-No-Harm Quality Filter'}
                  </dt>
                  <dd className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isDe
                      ? 'Kein Registry-Cleaner · Keine SSD-Defrag · Defender & OCSP intakt · Kein HTTPS-MITM'
                      : 'No Registry Cleaner · No SSD Defrag · Defender & OCSP intact · Zero HTTPS MITM'}
                  </dd>
                </div>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                  {isDe ? 'Geprüft' : 'Verified'}
                </span>
              </div>
            </dl>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isDe
                ? 'Crash-Recovery-Guard & Uninstaller-Rollback scharfgeschaltet'
                : 'Crash-Recovery Guard & Uninstaller Rollback armed'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('recovery')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {isDe ? 'Zum Rollback-Center' : 'Open Rollback Center'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
