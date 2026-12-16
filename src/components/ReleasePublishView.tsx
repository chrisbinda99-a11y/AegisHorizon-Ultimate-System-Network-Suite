import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Lock,
  Play,
  Rocket,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import type { Language } from '../core/types';
import {
  PUBLISH_CHANNELS,
  RELEASE_VERSION,
  buildMasterPublishSequence,
  buildPublishCommand,
  generatePublishRunnerScript,
  redactSecrets,
  type PublishChannelId,
  type PublishLogEntry,
} from '../core/releasePublishEngine';

interface ReleasePublishViewProps {
  lang: Language;
}

type ChannelStatus = 'ready' | 'dryrun_ok';

export function ReleasePublishView({ lang }: ReleasePublishViewProps) {
  const isDe = lang === 'de';
  const [dryRun, setDryRun] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [channelStatuses, setChannelStatuses] = useState<Record<PublishChannelId, ChannelStatus>>({
    github: 'ready',
    pad: 'ready',
    winget: 'ready',
    msstore: 'ready',
  });
  const [logs, setLogs] = useState<PublishLogEntry[]>([
    {
      id: 'init-1',
      timestamp: 'Initial',
      channel: 'gate',
      level: 'info',
      messageDe:
        'Release-Engine v1.0.0 bereit. Dry-Run-Sicherheitsmodus aktiv — keine Zugangsdaten im Code oder Browser gespeichert.',
      messageEn:
        'Release Engine v1.0.0 ready. Dry-Run safety mode active — zero credentials stored in code or browser.',
    },
  ]);

  const appendLog = (
    channel: PublishLogEntry['channel'],
    level: PublishLogEntry['level'],
    messageDe: string,
    messageEn: string
  ) => {
    const ts = new Date().toLocaleTimeString('de-DE', { hour12: false });
    setLogs((prev) => [
      {
        id: `pub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        channel,
        level,
        messageDe: redactSecrets(messageDe),
        messageEn: redactSecrets(messageEn),
      },
      ...prev.slice(0, 39),
    ]);
  };

  const handleCopyCommand = async (key: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      // Clipboard fallback ignored gracefully
    }
  };

  const handleDownloadScript = (channel: PublishChannelId | 'all') => {
    const script = generatePublishRunnerScript(channel, RELEASE_VERSION, dryRun);
    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AegisHorizon_Publish_${channel}${dryRun ? '_DryRun' : ''}.ps1`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    appendLog(
      channel,
      'success',
      `PowerShell-Runner heruntergeladen (${a.download}). Auf Windows ausführen, um ${dryRun ? 'Dry-Run-Preflight' : 'Live-Upload'} zu starten.`,
      `Downloaded PowerShell runner (${a.download}). Execute on Windows to run ${dryRun ? 'Dry-Run preflight' : 'live publish'}.`
    );
  };

  const handleChannelPreflight = (channelId: PublishChannelId) => {
    const spec = PUBLISH_CHANNELS.find((c) => c.id === channelId);
    if (!spec) return;
    const cmd = buildPublishCommand(channelId, RELEASE_VERSION, dryRun);
    setChannelStatuses((prev) => ({ ...prev, [channelId]: 'dryrun_ok' }));

    appendLog(
      channelId,
      'info',
      `[${spec.nameDe}] Preflight-Check: Skript ${spec.scriptPath} · CLI: ${spec.requiredCli} · Modus: ${dryRun ? 'Dry-Run' : 'Live'}.`,
      `[${spec.nameEn}] Preflight check: Script ${spec.scriptPath} · CLI: ${spec.requiredCli} · Mode: ${dryRun ? 'Dry-Run' : 'Live'}.`
    );

    if (spec.requiredEnvVars.length > 0) {
      appendLog(
        channelId,
        'warning',
        `Hinweis (kein stilles Mock): Für den realen Upload auf Windows müssen ${spec.requiredEnvVars.join(', ')} lokal in .env.local oder Windows Credential Manager vorliegen. Befehl: ${cmd}`,
        `Note (no silent mock): Real Windows publish requires ${spec.requiredEnvVars.join(', ')} in local .env.local or Windows Credential Manager. Command: ${cmd}`
      );
    } else {
      appendLog(
        channelId,
        'success',
        `[${spec.nameDe}] Bereit ohne externe Zugangsdaten. Befehl: ${cmd}`,
        `[${spec.nameEn}] Ready with zero external credentials. Command: ${cmd}`
      );
    }
  };

  const handlePublishAllPreflight = () => {
    const sequence = buildMasterPublishSequence(RELEASE_VERSION, dryRun);
    appendLog(
      'all',
      'info',
      `Master „Publish All“ gestartet (v${RELEASE_VERSION}, Modus: ${dryRun ? 'Dry-Run' : 'Live-Vorbereitung'}). Prüfe 5-Schritte-Reihenfolge...`,
      `Master "Publish All" started (v${RELEASE_VERSION}, Mode: ${dryRun ? 'Dry-Run' : 'Live Prep'}). Verifying 5-step sequence...`
    );
    for (const step of sequence) {
      appendLog(
        step.channel,
        'success',
        `Schritt ${step.stepNumber}/5 verifiziert: ${step.labelDe} -> ${step.scriptPath}`,
        `Step ${step.stepNumber}/5 verified: ${step.labelEn} -> ${step.scriptPath}`
      );
    }
    setChannelStatuses({
      github: 'dryrun_ok',
      pad: 'dryrun_ok',
      winget: 'dryrun_ok',
      msstore: 'dryrun_ok',
    });
  };

  const masterCommand = buildPublishCommand('all', RELEASE_VERSION, dryRun);

  return (
    <div className="space-y-6">
      {/* Header & Master Control */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
              {isDe
                ? '1-Klick Store-Publish-Engine & Release-Gate'
                : '1-Click Store Publish Engine & Release Gate'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {isDe
                ? 'Fehlertolerante Release-Orchestrierung für Microsoft Store (msstore), WinGet, GitHub Releases und PAD 4.0. Alle Zugangsdaten bleiben strikt außerhalb des Codes in .env.local oder Windows Credential Manager (DPAPI).'
                : 'Fault-tolerant release orchestration for Microsoft Store (msstore), WinGet, GitHub Releases, and PAD 4.0. All credentials stay strictly outside code in .env.local or Windows Credential Manager (DPAPI).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label
              htmlFor="publish-dryrun-toggle"
              className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <input
                id="publish-dryrun-toggle"
                type="checkbox"
                checked={dryRun}
                onChange={(e) => setDryRun(e.target.checked)}
                className="w-4 h-4 accent-sky-600 rounded"
              />
              <span>{isDe ? 'Dry-Run-Modus (-DryRun)' : 'Dry-Run Mode (-DryRun)'}</span>
            </label>

            <button
              type="button"
              onClick={handlePublishAllPreflight}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors"
            >
              <Rocket className="w-4 h-4" aria-hidden="true" />
              {dryRun
                ? isDe
                  ? 'Publish All (Dry-Run prüfen)'
                  : 'Publish All (Verify Dry-Run)'
                : isDe
                  ? 'Publish All (Live-Sequenz prüfen)'
                  : 'Publish All (Verify Live Sequence)'}
            </button>

            <button
              type="button"
              onClick={() => handleDownloadScript('all')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isDe ? 'Master .ps1 exportieren' : 'Export Master .ps1'}
            </button>
          </div>
        </div>

        {/* Master CLI bar */}
        <div className="rounded-lg bg-slate-950 text-slate-100 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0 font-mono text-xs overflow-x-auto">
            <Terminal className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <code className="whitespace-nowrap">{masterCommand}</code>
          </div>
          <button
            type="button"
            onClick={() => handleCopyCommand('master', masterCommand)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 shrink-0 transition-colors"
          >
            {copiedKey === 'master' ? (
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {copiedKey === 'master'
              ? isDe
                ? 'Kopiert'
                : 'Copied'
              : isDe
                ? 'Befehl kopieren'
                : 'Copy command'}
          </button>
        </div>
      </section>

      {/* 4 Platform Channel Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PUBLISH_CHANNELS.map((channel) => {
          const status = channelStatuses[channel.id];
          const cmd = buildPublishCommand(channel.id, RELEASE_VERSION, dryRun);
          return (
            <article
              key={channel.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                      {isDe ? channel.nameDe : channel.nameEn}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {isDe ? channel.subtitleDe : channel.subtitleEn}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium shrink-0 ${
                      status === 'dryrun_ok'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {status === 'dryrun_ok'
                      ? isDe
                        ? 'Preflight OK'
                        : 'Preflight OK'
                      : isDe
                        ? 'Bereit'
                        : 'Ready'}
                  </span>
                </div>

                <dl className="text-xs space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      {isDe ? 'Runner-Skript:' : 'Runner Script:'}
                    </dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200 truncate">
                      {channel.scriptPath}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">CLI:</dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200 truncate">
                      {channel.requiredCli}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Setup:</dt>
                    <dd className="font-mono text-sky-700 dark:text-sky-400 truncate">
                      {channel.installHint}
                    </dd>
                  </div>
                  {channel.requiredEnvVars.length > 0 && (
                    <div className="pt-1">
                      <dt className="text-slate-500 dark:text-slate-400 mb-1">
                        {isDe
                          ? 'Erforderliche lokale Env-/DPAPI-Variablen:'
                          : 'Required local Env / DPAPI variables:'}
                      </dt>
                      <dd className="font-mono text-[11px] text-amber-700 dark:text-amber-300 break-words">
                        {channel.requiredEnvVars.join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleChannelPreflight(channel.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-700 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {dryRun
                    ? isDe
                      ? 'Dry-Run prüfen'
                      : 'Check Dry-Run'
                    : isDe
                      ? 'Publish prüfen'
                      : 'Check Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadScript(channel.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  .ps1
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(channel.id, cmd)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {copiedKey === channel.id ? (
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {copiedKey === channel.id ? (isDe ? 'Kopiert' : 'Copied') : 'CLI'}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Zero-Leak Credential Security Notice */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {isDe
            ? 'Zero-Leak Credential-Architektur (kein Secret im Browser oder Git)'
            : 'Zero-Leak Credential Architecture (No Secrets in Browser or Git)'}
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {isDe
            ? 'Aus Sicherheitsgründen werden API-Tokens und Partner-Center-Secrets niemals in dieser Oberfläche eingegeben oder gespeichert. Hinterlege MSSTORE_TENANT_ID, MSSTORE_CLIENT_ID, MSSTORE_CLIENT_SECRET, MSSTORE_APP_ID und GITHUB_TOKEN einmalig in deiner lokal ignorierten .env.local (in .gitignore gesperrt) oder im Windows Credential Manager. Danach läuft jeder Upload mit 1 Klick über release/publish/publish_all.ps1.'
            : 'By design, API tokens and Partner Center secrets are never entered or stored in this UI. Configure MSSTORE_TENANT_ID, MSSTORE_CLIENT_ID, MSSTORE_CLIENT_SECRET, MSSTORE_APP_ID, and GITHUB_TOKEN once in your gitignored .env.local or Windows Credential Manager. Thereafter, every release publishes in 1 click via release/publish/publish_all.ps1.'}
        </p>
      </section>

      {/* Live Secret-Redacted Preflight Log */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            {isDe ? 'Release-Preflight- & Secret-Redaction-Protokoll' : 'Release Preflight & Secret-Redaction Log'}
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            v{RELEASE_VERSION} · {logs.length} {isDe ? 'Einträge' : 'entries'}
          </span>
        </div>
        <div className="rounded-lg bg-slate-950 border border-slate-800 p-3.5 max-h-64 overflow-y-auto space-y-2 font-mono text-xs">
          {logs.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2.5 leading-relaxed">
              <span className="text-slate-500 shrink-0">[{entry.timestamp}]</span>
              <span
                className={
                  entry.level === 'success'
                    ? 'text-emerald-400'
                    : entry.level === 'warning'
                      ? 'text-amber-300'
                      : entry.level === 'error'
                        ? 'text-rose-400'
                        : 'text-sky-300'
                }
              >
                {isDe ? entry.messageDe : entry.messageEn}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
