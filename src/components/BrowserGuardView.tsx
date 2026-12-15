import { Lock, ShieldCheck } from 'lucide-react';
import type { Language, SuiteState } from '../core/types';

interface BrowserGuardViewProps {
  lang: Language;
  state: SuiteState;
  onToggleBrowser: (browserId: string) => void;
  onHardenAllBrowsers: () => void;
}

export function BrowserGuardView({
  lang,
  state,
  onToggleBrowser,
  onHardenAllBrowsers,
}: BrowserGuardViewProps) {
  const isDe = lang === 'de';

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            {isDe
              ? 'All-Browser-Hardening & Zero-RAM Browser-Shield'
              : 'All-Browser Hardening & Zero-RAM Browser-Shield'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {isDe
              ? 'Update-sichere Absicherung über offizielle Hersteller-Richtlinien (Anti-Infostealer RemoteDebuggingAllowed=0, App-Bound Encryption, Site-Isolation, Memory Saver, WebRTC-Leak-Schutz, DoH-Delegation an Event Horizon) ohne RAM-fressende VM und ohne HTTPS-MITM. Tor Browser wird erkannt und strikt unverändert gelassen.'
              : 'Update-safe hardening via official vendor policies (Anti-Infostealer RemoteDebuggingAllowed=0, App-Bound Encryption, Site Isolation, Memory Saver, WebRTC leak guard, DoH delegation to Event Horizon) without RAM-heavy VMs or HTTPS MITM. Tor Browser is detected and kept strictly untouched.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onHardenAllBrowsers}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          {isDe ? 'Alle erkannten Browser härten' : 'Harden All Detected Browsers'}
        </button>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
        {state.browsers.map((browser) => (
          <div
            key={browser.id}
            className="p-6 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5"
          >
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {browser.engine}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {browser.installed
                    ? isDe
                      ? 'Installiert erkannt'
                      : 'Detected Installed'
                    : isDe
                      ? 'Nicht installiert'
                      : 'Not Installed'}
                </span>
                {browser.torProtected && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      {isDe
                        ? 'Fingerprint-Schutz: Bewusst unverändert'
                        : 'Fingerprint Protection: Strictly Untouched'}
                    </span>
                  </>
                )}
              </div>

              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {browser.name}
              </h3>

              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                {browser.policyTarget}
              </div>

              {browser.torProtected ? (
                <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">
                  {isDe
                    ? 'AegisHorizon verändert niemals Tor-Browser-Richtlinien, DNS-Einstellungen oder Präferenzen, damit der einheitliche Tor-Fingerprint vollständig geschützt bleibt.'
                    : 'AegisHorizon never alters Tor Browser policies, DNS routing, or preferences so that its uniform anonymity fingerprint stays intact.'}
                </p>
              ) : (
                <ul className="pt-1.5 grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {browser.policies.map((pol) => (
                    <li key={pol.key} className="leading-relaxed">
                      <span className="font-mono text-slate-800 dark:text-slate-200">{pol.key}</span>{' '}
                      — {isDe ? pol.purposeDe : pol.purposeEn}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="shrink-0">
              {browser.torProtected ? (
                <div
                  data-testid="tor-protected-status"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-700 dark:text-amber-300 border border-amber-500/30 rounded-lg whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  {isDe ? 'Gesperrt (Unverändert)' : 'Locked (Untouched)'}
                </div>
              ) : (
                <button
                  type="button"
                  role="switch"
                  aria-checked={browser.hardened}
                  aria-label={`${browser.name} Policy`}
                  disabled={!browser.installed}
                  onClick={() => onToggleBrowser(browser.id)}
                  className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                    browser.hardened
                      ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {!browser.installed
                    ? isDe
                      ? 'Nicht erkannt'
                      : 'Not Detected'
                    : browser.hardened
                      ? isDe
                        ? 'Policy aktiv'
                        : 'Policy Active'
                      : isDe
                        ? 'Policy anwenden'
                        : 'Apply Policy'}
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
