import { Download, RotateCcw, ShieldCheck } from 'lucide-react';
import type { Language, SuiteState } from '../core/types';
import {
  generateRecoverySnapshotJson,
  generateWindowsRollbackScript,
} from '../core/scriptExporter';
import { downloadTextFile } from '../utils/download';

interface RecoveryViewProps {
  lang: Language;
  state: SuiteState;
  onRollbackTransaction: (txId: string) => void;
  onRollbackAll: () => void;
}

export function RecoveryView({
  lang,
  state,
  onRollbackTransaction,
  onRollbackAll,
}: RecoveryViewProps) {
  const isDe = lang === 'de';

  const handleDownloadRollback = () => {
    downloadTextFile('AegisHorizon_Full_Rollback.ps1', generateWindowsRollbackScript(state));
  };

  const handleDownloadSnapshot = () => {
    downloadTextFile(
      'recovery_snapshot.json',
      generateRecoverySnapshotJson(state),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              %ProgramData%\AegisHorizon\recovery_snapshot.json
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
              {isDe
                ? 'UnifiedRecoveryCoordinator & Crash-Recovery-Guard'
                : 'UnifiedRecoveryCoordinator & Crash-Recovery Guard'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isDe
                ? 'Jede Änderung an Registry, Browser-Policies, DNS oder WFP-Firewall wird transaktional protokolliert. Nach Absturz, Stromausfall oder Deinstallation stellt der Crash-Guard den Ursprungszustand garantiert wieder her.'
                : 'Every change to Registry, Browser Policies, DNS, or WFP Firewall is transactionally logged. After a crash, power loss, or uninstall, the Crash-Guard guarantees restoration of defaults.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSnapshot}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Snapshot (.json)
            </button>

            <button
              type="button"
              onClick={handleDownloadRollback}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Rollback (.ps1)
            </button>

            <button
              type="button"
              onClick={onRollbackAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {isDe ? '1-Klick Gesamt-Rollback' : '1-Click Full Rollback'}
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            {isDe ? 'Crash-Recovery-Guard aktiv' : 'Crash-Recovery Guard Armed'}
          </span>
          <span>
            {isDe
              ? 'Windows-Wiederherstellungspunkt: Vorbereitet'
              : 'Windows Restore Point: Armed'}
          </span>
          <span>
            {isDe
              ? 'Uninstaller-Hook: DNS & WFP Reset garantiert'
              : 'Uninstaller Hook: DNS & WFP Reset Guaranteed'}
          </span>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isDe ? 'Transaktions-Verlauf' : 'Transaction History'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {state.transactions.length} {isDe ? 'Einträge' : 'Entries'}
          </span>
        </div>

        {state.transactions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {isDe
                ? 'Noch keine Konfigurations-Transaktionen aufgezeichnet'
                : 'No configuration transactions recorded yet'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {isDe
                ? 'Sobald du den Auto-Pilot ausführst oder Regeln änderst, erscheint hier jede Transaktion mit individuellem 1-Klick-Undo.'
                : 'As soon as you run Auto-Pilot or toggle any control, every mutation appears here with individual 1-click undo.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {state.transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">{tx.timestamp}</span> · {tx.domain} ·{' '}
                    <span className="font-mono">
                      {tx.previousState} → {tx.newState}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {isDe ? tx.actionDe : tx.actionEn}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {tx.targetPath}
                  </div>
                </div>

                <div className="shrink-0">
                  {tx.reverted ? (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {isDe ? 'Zurückgerollt' : 'Reverted'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRollbackTransaction(tx.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      {isDe ? 'Rückgängig' : 'Undo'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
