import { Download, Layers } from 'lucide-react';
import type { Language, SuiteState } from '../core/types';
import { ARCHIVE_FUSION_MATRIX } from '../core/suiteData';
import {
  generateRecoverySnapshotJson,
  generateWindowsApplyScript,
  generateWindowsRollbackScript,
} from '../core/scriptExporter';
import { downloadTextFile } from '../utils/download';

interface FusionMatrixViewProps {
  lang: Language;
  state: SuiteState;
}

export function FusionMatrixView({ lang, state }: FusionMatrixViewProps) {
  const isDe = lang === 'de';

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>
              {isDe
                ? 'Architektur-Fusions-Matrix & Windows-Skript-Export'
                : 'Architecture Fusion Matrix & Windows Script Export'}
            </span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isDe
              ? 'Dokumentiert lückenlos die konsolidierte System- & Netzwerk-Architektur, Konfliktauflösung (Port 53, Single Watchdog, Unified Recovery) und den Do-No-Harm-Qualitätsfilter. Windows-EXE-Builds stehen sowohl als WebView2-Suite (build-exe/) als auch 100 % nativ als .NET 8 WPF ohne Browser (native-wpf/) bereit.'
              : 'Documents the consolidated System & Network architecture, conflict resolution (Port 53, Single Watchdog, Unified Recovery), and Do-No-Harm quality filter. Windows EXE builders are included both as WebView2 Suite (build-exe/) and 100% Native .NET 8 WPF with zero browser dependencies (native-wpf/).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadTextFile('AegisHorizon_Apply.ps1', generateWindowsApplyScript(state))
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Apply (.ps1)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile('AegisHorizon_Rollback.ps1', generateWindowsRollbackScript(state))
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Rollback (.ps1)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'recovery_snapshot.json',
                generateRecoverySnapshotJson(state),
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Snapshot (.json)
          </button>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6 font-medium">ID</th>
                <th className="py-3 px-4 font-medium">{isDe ? 'Domäne / Ursprung' : 'Domain / Origin'}</th>
                <th className="py-3 px-4 font-medium">{isDe ? 'Ziel-Modul' : 'Target Module'}</th>
                <th className="py-3 px-4 font-medium">{isDe ? 'Konfliktlösung & Veredelung' : 'Conflict Resolution & Refinement'}</th>
                <th className="py-3 px-6 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {ARCHIVE_FUSION_MATRIX.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 align-top">
                  <td className="py-4 px-6 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {row.id}
                  </td>
                  <td className="py-4 px-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">{row.sourceWorld}</div>
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {row.legacyModule}
                    </div>
                  </td>
                  <td className="py-4 px-4 font-mono text-xs text-slate-800 dark:text-slate-200">
                    {row.targetModule}
                  </td>
                  <td className="py-4 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-md">
                    {isDe ? row.conflictResolutionDe : row.conflictResolutionEn}
                  </td>
                  <td className="py-4 px-6 text-right text-xs font-medium whitespace-nowrap">
                    {row.status === 'merged' && (
                      <span className="text-sky-600 dark:text-sky-400">
                        {isDe ? 'Verschmolzen' : 'Merged'}
                      </span>
                    )}
                    {row.status === 'refined' && (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {isDe ? 'Veredelt' : 'Refined'}
                      </span>
                    )}
                    {row.status === 'rejected_snake_oil' && (
                      <span className="text-rose-600 dark:text-rose-400">
                        {isDe ? 'Verworfen' : 'Rejected'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
