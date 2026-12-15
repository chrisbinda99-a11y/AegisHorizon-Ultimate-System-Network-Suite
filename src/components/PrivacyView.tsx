import { Download, Shield } from 'lucide-react';
import type { Language, SuiteState, WindowsEdition } from '../core/types';
import { generateWindowsApplyScript } from '../core/scriptExporter';
import { downloadTextFile } from '../utils/download';

interface PrivacyViewProps {
  lang: Language;
  state: SuiteState;
  onChangeEdition: (edition: WindowsEdition) => void;
  onToggleRule: (ruleId: string) => void;
  onToggleDriftGuard: () => void;
}

export function PrivacyView({
  lang,
  state,
  onChangeEdition,
  onToggleRule,
  onToggleDriftGuard,
}: PrivacyViewProps) {
  const isDe = lang === 'de';
  const editions: WindowsEdition[] = ['Home', 'Pro', 'Enterprise'];

  const handleExportPs1 = () => {
    const script = generateWindowsApplyScript(state);
    downloadTextFile('AegisHorizon_Apply_Privacy.ps1', script);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
              {isDe
                ? 'AegisCare Wissenschaftliche Datenschutz-Engine'
                : 'AegisCare Scientific Privacy Engine'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {isDe
                ? 'Editionsbewusste BSI SiSyPHuS- & CIS-Benchmark-Level-1-Richtlinien. Windows Update, Defender und OCSP bleiben geschützt.'
                : 'Edition-aware BSI SiSyPHuS and CIS Benchmark Level 1 policies. Windows Update, Defender, and OCSP remain intact.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label={isDe ? 'Windows-Edition wählen' : 'Select Windows Edition'}
              className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              {editions.map((ed) => (
                <button
                  key={ed}
                  type="button"
                  onClick={() => onChangeEdition(ed)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    state.edition === ed
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Win 11 {ed}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportPs1}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isDe ? 'Apply-Skript (.ps1)' : 'Export Apply (.ps1)'}
            </button>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>
              {isDe
                ? 'Windows-Update Datenschutz-Drift-Schutz (erkennt zurückgesetzte Richtlinien nach Patchdays)'
                : 'Windows Update Privacy Drift Guard (detects policy resets after cumulative updates)'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.network.driftGuardActive}
            onClick={onToggleDriftGuard}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              state.network.driftGuardActive
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            {state.network.driftGuardActive
              ? isDe
                ? 'Drift-Schutz aktiv'
                : 'Drift Guard Active'
              : isDe
                ? 'Aktivieren'
                : 'Enable'}
          </button>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isDe ? 'Deklaratives Regelwerk (rules/privacy_os.json)' : 'Declarative Ruleset (rules/privacy_os.json)'}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {isDe ? '100 % reversibel · Transparenz-Inspektor' : '100% Reversible · Transparency Inspector'}
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {state.privacyRules.map((rule) => {
            const applicable = rule.editions.includes(state.edition);
            return (
              <div
                key={rule.id}
                className={`p-6 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 ${
                  !applicable ? 'opacity-60' : ''
                }`}
              >
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                      {rule.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rule.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {rule.risk === 'low'
                        ? isDe
                          ? 'Risiko: Gering'
                          : 'Risk: Low'
                        : isDe
                          ? 'Risiko: Mittel (Opt-In)'
                          : 'Risk: Medium (Opt-In)'}
                    </span>
                    {!applicable && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          {isDe
                            ? `Erfordert Windows 11 ${rule.editions.join(' / ')}`
                            : `Requires Windows 11 ${rule.editions.join(' / ')}`}
                        </span>
                      </>
                    )}
                  </div>

                  <h4 className="text-base font-medium text-slate-900 dark:text-slate-100">
                    {isDe ? rule.titleDe : rule.titleEn}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {isDe ? rule.descriptionDe : rule.descriptionEn}
                  </p>

                  <div className="pt-1 text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                    {rule.registryPath}\{rule.valueName} ={' '}
                    <span className="text-slate-800 dark:text-slate-200">
                      {rule.enabled ? rule.targetValue : rule.defaultValue}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`${isDe ? rule.titleDe : rule.titleEn}`}
                    disabled={!applicable}
                    onClick={() => onToggleRule(rule.id)}
                    className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:cursor-not-allowed ${
                      rule.enabled && applicable
                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {!applicable
                      ? isDe
                        ? 'Nicht verfügbar'
                        : 'Unavailable'
                      : rule.enabled
                        ? isDe
                          ? 'Gehärtet'
                          : 'Hardened'
                        : isDe
                          ? 'Anwenden'
                          : 'Apply'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
