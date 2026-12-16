import { useState } from 'react';
import { X } from 'lucide-react';
import type { Language } from '../core/types';

interface HelpLegalModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

type ModalTab = 'manual' | 'privacy' | 'eula' | 'notices';

export function HelpLegalModal({ open, lang, onClose }: HelpLegalModalProps) {
  const [tab, setTab] = useState<ModalTab>('manual');
  const isDe = lang === 'de';

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-legal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
    >
      <div className="w-full max-w-3xl max-h-[85vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2
            id="help-legal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {isDe
              ? 'Hilfe, Handbuch, Datenschutz & Lizenzen (Offline)'
              : 'Help, Manual, Privacy & Licenses (Offline)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isDe ? 'Dialog schließen' : 'Close dialog'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
          {(
            [
              { id: 'manual', de: 'Handbuch', en: 'Manual' },
              { id: 'privacy', de: 'Datenschutz (DSGVO / EU-AI-Act)', en: 'Privacy (GDPR / EU AI Act)' },
              { id: 'eula', de: 'EULA & § 202a–c StGB', en: 'EULA & Disclaimer' },
              { id: 'notices', de: 'Drittanbieter-Lizenzen', en: 'Third-Party Notices' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {isDe ? item.de : item.en}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {tab === 'manual' && (
            <>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isDe
                  ? 'Kurz-Handbuch — AegisHorizon Ultimate System & Network Suite v1.0.0'
                  : 'Quick Manual — AegisHorizon Ultimate System & Network Suite v1.0.0'}
              </h3>
              <p>
                {isDe
                  ? 'AegisHorizon vereint System-Datenschutz (BSI SiSyPHuS / CIS Level 1), wissenschaftliche PC-Wartung (nur TRIM auf SSDs, DISM/SFC, WHQL, NIST SP 800-88 Rev. 2), All-Browser-Enterprise-Policies (Tor Browser strikt unverändert), WireGuard® VPN-Koordination und das Event Horizon AI DNS-Blackhole unter einem gemeinsamen Rollback-Kernel.'
                  : 'AegisHorizon unifies OS privacy (BSI SiSyPHuS / CIS Level 1), scientific PC maintenance (TRIM-only on SSDs, DISM/SFC, WHQL, NIST SP 800-88 Rev. 2), All-Browser Enterprise Policies (Tor Browser strictly untouched), WireGuard® VPN coordination, and Event Horizon AI DNS Blackhole under one shared rollback kernel.'}
              </p>
              <ol className="list-decimal pl-5 space-y-2">
                <li>
                  {isDe
                    ? 'Auto-Pilot prüfen: Klicke im Command Center auf „Live-Vorschau“, prüfe jeden Registry-/Policy-Pfad und wende alle risikoarmen Standards per Klick an.'
                    : 'Preview Auto-Pilot: Click "Live Preview" in the Command Center, inspect each Registry/Policy path, and apply low-risk standards in one click.'}
                </li>
                <li>
                  {isDe
                    ? 'Event Horizon DNS testen: Analysiere Domains im Tab „Event Horizon DNS“ lokal (< 2 ms) anhand von Shannon-Entropie, N-Gramm-Anomalie und CNAME-Cloaking.'
                    : 'Test Event Horizon DNS: Analyze domains locally (< 2 ms) in the "Event Horizon DNS" tab using Shannon entropy, N-gram anomaly scoring, and CNAME cloaking checks.'}
                </li>
                <li>
                  {isDe
                    ? 'Windows-Ausführung & Rollback: Exportiere im Tab „Rollback-Center“ oder „Fusions-Matrix“ fertige PowerShell-Apply- und 1-Klick-Rollback-Skripte. Vollständige Handbücher liegen unter docs/MANUAL_DE.md und docs/MANUAL_EN.md.'
                    : 'Windows Execution & Rollback: Export ready-to-audit PowerShell apply and 1-click rollback scripts from the Rollback Center or Fusion Matrix. Complete manuals reside in docs/MANUAL_DE.md and docs/MANUAL_EN.md.'}
                </li>
                <li>
                  {isDe
                    ? 'Hintergrundbetrieb in der Taskleiste: Beim Schließen (✕) läuft die Windows-App minimiert in der Taskleiste weiter. Zum vollständigen Beenden genügt ein Rechtsklick auf das Tasksymbol („AegisHorizon vollständig beenden“).'
                    : 'Minimized Taskbar Mode: Closing (✕) the Windows desktop app keeps it running minimized in the taskbar. To exit completely, right-click the taskbar tray icon and choose "Exit AegisHorizon".'}
                </li>
              </ol>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isDe
                  ? 'Datenschutzerklärung (DSGVO / TDDDG) & EU-AI-Act Transparenz'
                  : 'Privacy Policy (GDPR / TDDDG) & EU AI Act Transparency'}
              </h3>
              <p>
                {isDe
                  ? 'Null-Telemetrie-Garantie: AegisHorizon arbeitet zu 100 % Offline-First. Es werden keinerlei Nutzungsdaten, Crash-Reports, IP-Adressen, DNS-Verläufe oder Gerätekennungen an den Entwickler oder Dritte übertragen.'
                  : 'Zero-Telemetry Guarantee: AegisHorizon operates 100% offline-first. No usage analytics, crash reports, IP addresses, DNS logs, or device identifiers are transmitted to the developer or third parties.'}
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  {isDe
                    ? 'Lokale Speicherung: Einstellungen & Transaktionen werden ausschließlich lokal im Browser (localStorage) bzw. unter %ProgramData%\\AegisHorizon\\recovery_snapshot.json gespeichert.'
                    : 'Local Storage: Settings and transactions are persisted strictly locally in browser localStorage or %ProgramData%\\AegisHorizon\\recovery_snapshot.json.'}
                </li>
                <li>
                  {isDe
                    ? '100 % lokale KI (EU AI Act Art. 50 Transparenz & Human-in-the-Loop): Die DGA-Entropie- und N-Gramm-Analyse läuft deterministisch auf deinem Gerät ohne Cloud-API. Jede Entscheidung ist im Transparenz-Log sichtbar und über die Whitelist jederzeit übersteuerbar.'
                    : '100% Local AI (EU AI Act Art. 50 Transparency & Human-in-the-Loop): DGA entropy and N-gram analysis execute deterministically on-device with zero cloud APIs. Every decision is auditable and overridable via the whitelist.'}
                </li>
                <li>
                  {isDe
                    ? 'Optionale Verbindungen (nur auf Windows-Zielsystemen nach Opt-In): Gewählter DoH-Upstream (z. B. Quad9), optionaler Blocklisten-Abruf und Windows Update Agent (WHQL).'
                    : 'Optional Connections (Windows target host opt-in only): User-selected DoH upstream (e.g., Quad9), optional blocklist refresh, and Windows Update Agent (WHQL).'}
                </li>
              </ul>
            </>
          )}

          {tab === 'eula' && (
            <>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isDe
                  ? 'Proprietäre Lizenz (All Rights Reserved), Haftungsausschluss & § 202a–c StGB'
                  : 'Proprietary License (All Rights Reserved), Disclaimer & § 202a–c StGB'}
              </h3>
              <p>
                {isDe
                  ? 'AegisHorizon ist urheberrechtlich geschützt (Proprietary License — All Rights Reserved, siehe LICENSE). Die Nutzung ist ausschließlich für den lokalen defensiven Schutz, die Wartung und Diagnose eigener Systeme gestattet. Unbefugtes Kopieren, Re-Hosting, Weiterverbreiten oder Weiterverkaufen ist untersagt. Eine Nutzung gegen fremde Systeme oder Netzwerke ohne ausdrückliche Befugnis ist verboten (§ 202a–c StGB).'
                  : 'AegisHorizon is protected under a Proprietary License — All Rights Reserved (see LICENSE). Use is strictly permitted for local defensive protection, maintenance, and diagnostics of your own systems. Unauthorized copying, re-hosting, redistribution, or resale is prohibited. Unauthorized use against third-party systems is strictly forbidden (§ 202a–c StGB).'}
              </p>
              <p>
                {isDe
                  ? 'Vor jeder Systemänderung legt der UnifiedRecoveryCoordinator automatisch einen Snapshot an; das mitgelieferte Rollback-Skript und der Uninstaller stellen Standard-Netzwerk- und Policy-Werte vollständig wieder her.'
                  : 'Before any system mutation, UnifiedRecoveryCoordinator writes an atomic snapshot; both the bundled rollback script and uninstaller restore default network and policy settings.'}
              </p>
            </>
          )}

          {tab === 'notices' && (
            <>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isDe ? 'Drittanbieter-Lizenzen & Markenhinweise' : 'Third-Party Notices & Trademarks'}
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 font-mono text-xs">
                <li>React 19 & React DOM — MIT License (Meta Platforms, Inc.)</li>
                <li>Vite 8 & Tailwind CSS 4 — MIT License</li>
                <li>Lucide React Icons — ISC License</li>
                <li>Microsoft.Web.WebView2 (Native Launcher) — BSD-style / Microsoft WebView2 SDK License</li>
                <li>Inno Setup 6 (Windows Installer) — Inno Setup License</li>
              </ul>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isDe
                  ? 'Markenhinweis: WireGuard® ist eine eingetragene Marke von Jason A. Donenfeld. Windows®, Microsoft Edge® und Defender sind Marken der Microsoft Corporation. Google Chrome®, Mozilla Firefox®, Brave® und Tor® sind Marken ihrer jeweiligen Inhaber. AegisHorizon (Tiktakticus / @chrisbinda99-a11y) ist ein unabhängiges proprietäres Softwareprojekt ohne offizielle Partnerschaft.'
                  : 'Trademarks: WireGuard® is a registered trademark of Jason A. Donenfeld. Windows®, Microsoft Edge®, and Defender are trademarks of Microsoft Corporation. Google Chrome®, Mozilla Firefox®, Brave®, and Tor® belong to their respective owners. AegisHorizon (Tiktakticus / @chrisbinda99-a11y) is an independent proprietary software project.'}
              </p>
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>AegisHorizon v1.0.0 · Tiktakticus (@chrisbinda99-a11y) · Proprietary (All Rights Reserved) · Zero Telemetry</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 font-medium rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors"
          >
            {isDe ? 'Schließen' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
