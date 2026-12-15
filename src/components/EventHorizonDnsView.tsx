import { useEffect, useRef, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { DnsAnalysisResult, Language, SuiteState } from '../core/types';

interface EventHorizonDnsViewProps {
  lang: Language;
  state: SuiteState;
  onAnalyzeDomain: (domain: string) => void;
  onToggleBlackhole: () => void;
  onChangeUpstream: (upstream: SuiteState['network']['dohUpstream']) => void;
  onAddWhitelist: (domain: string) => void;
  onRemoveWhitelist: (domain: string) => void;
}

interface OrbitParticle {
  angle: number;
  radius: number;
  speed: number;
  blocked: boolean;
  label: string;
}

export function EventHorizonDnsView({
  lang,
  state,
  onAnalyzeDomain,
  onToggleBlackhole,
  onChangeUpstream,
  onAddWhitelist,
  onRemoveWhitelist,
}: EventHorizonDnsViewProps) {
  const isDe = lang === 'de';
  const [domainInput, setDomainInput] = useState('');
  const [domainError, setDomainError] = useState<string | null>(null);
  const [whitelistInput, setWhitelistInput] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'blocked' | 'allowed'>('all');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logRef = useRef<DnsAnalysisResult[]>(state.dnsLog);
  const activeRef = useRef<boolean>(state.network.dnsBlackholeActive);

  useEffect(() => {
    logRef.current = state.dnsLog;
    activeRef.current = state.network.dnsBlackholeActive;
  }, [state.dnsLog, state.network.dnsBlackholeActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const particles: OrbitParticle[] = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2,
      radius: 46 + (i % 6) * 14,
      speed: 0.006 + (i % 4) * 0.003,
      blocked: i % 2 === 0,
      label: '',
    }));

    let rafId = 0;

    const drawFrame = () => {
      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      const cy = height / 2;

      const isDark = document.documentElement.classList.contains('dark');
      ctx.clearRect(0, 0, width, height);

      // Background radial field
      const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(cx, cy));
      if (isDark) {
        bg.addColorStop(0, '#020617');
        bg.addColorStop(0.5, '#0f172a');
        bg.addColorStop(1, '#0b1120');
      } else {
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(0.45, '#1e293b');
        bg.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Orbital reference rings
      const rings = [42, 74, 108, 138];
      ctx.lineWidth = 1;
      for (const r of rings) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.16)';
        ctx.stroke();
      }

      // Accretion ring
      const active = activeRef.current;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.strokeStyle = active ? 'rgba(14,165,233,0.75)' : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Event Horizon core (0.0.0.0)
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0.0.0.0', cx, cy);

      // Orbiting DNS query packets
      const recent = logRef.current;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sample = recent[i % Math.max(1, recent.length)];
        const isBlocked = sample ? sample.verdict.startsWith('blackholed') : p.blocked;

        if (!prefersReduced) {
          p.angle += active ? p.speed : p.speed * 0.25;
          if (isBlocked && active) {
            p.radius -= 0.25;
            if (p.radius < 30) {
              p.radius = 132;
            }
          } else {
            p.radius = 86 + (i % 4) * 14;
          }
        }

        const x = cx + Math.cos(p.angle) * p.radius;
        const y = cy + Math.sin(p.angle) * p.radius;

        ctx.beginPath();
        ctx.arc(x, y, isBlocked ? 3.5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isBlocked
          ? '#f43f5e'
          : sample?.verdict === 'whitelisted'
            ? '#10b981'
            : '#38bdf8';
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleAnalyzeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = domainInput.trim();
    if (!trimmed || !trimmed.includes('.')) {
      setDomainError(
        isDe
          ? 'Bitte eine gültige Domain eingeben (z. B. x9k2m8q7p4z1.top oder fritz.box).'
          : 'Please enter a valid domain name (e.g., x9k2m8q7p4z1.top or fritz.box).'
      );
      return;
    }
    setDomainError(null);
    onAnalyzeDomain(trimmed);
    setDomainInput('');
  };

  const handleWhitelistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = whitelistInput.trim().toLowerCase();
    if (!cleaned) return;
    onAddWhitelist(cleaned);
    setWhitelistInput('');
  };

  const filteredLog = state.dnsLog.filter((item) => {
    if (filterMode === 'blocked') return item.verdict.startsWith('blackholed');
    if (filterMode === 'allowed') return !item.verdict.startsWith('blackholed');
    return true;
  });

  const upstreams: SuiteState['network']['dohUpstream'][] = [
    'Quad9 (9.9.9.9)',
    'Mullvad DNS',
    'Cloudflare 1.1.1.2',
    'Custom Local Unbound',
  ];

  const getVerdictLabel = (verdict: DnsAnalysisResult['verdict']) => {
    switch (verdict) {
      case 'whitelisted':
        return isDe ? 'Whitelisted (Zero-Breakage)' : 'Whitelisted (Zero-Breakage)';
      case 'allowed':
        return isDe ? 'Erlaubt (Verschlüsselt)' : 'Allowed (Encrypted)';
      case 'blackholed_cname':
        return isDe ? 'CNAME-Cloak -> 0.0.0.0' : 'CNAME Cloak -> 0.0.0.0';
      case 'blackholed_tracker':
        return isDe ? 'Tracker -> 0.0.0.0' : 'Tracker -> 0.0.0.0';
      case 'blackholed_dga':
        return isDe ? 'KI-DGA -> 0.0.0.0' : 'AI DGA -> 0.0.0.0';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Split: Live Orbital Canvas + Interactive Local AI Domain Analyzer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Event Horizon AI DNS-Blackhole
              </h2>
              <button
                type="button"
                role="switch"
                aria-checked={state.network.dnsBlackholeActive}
                onClick={onToggleBlackhole}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  state.network.dnsBlackholeActive
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                }`}
              >
                {state.network.dnsBlackholeActive
                  ? isDe
                    ? '127.0.0.1:53 aktiv'
                    : '127.0.0.1:53 Active'
                  : isDe
                    ? 'Pausiert'
                    : 'Paused'}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isDe
                ? '100 % lokale Shannon-Entropie + N-Gramm-Klassifikation (< 2 ms, null Cloud-Upload).'
                : '100% local Shannon entropy + N-gram classification (< 2 ms, zero cloud upload).'}
            </p>
          </div>

          <div className="my-4 flex justify-center">
            <canvas
              ref={canvasRef}
              width={320}
              height={280}
              data-testid="event-horizon-canvas"
              aria-label={
                isDe
                  ? 'Event Horizon DNS-Blackhole Live-Visualisierung'
                  : 'Event Horizon DNS Blackhole live visualization'
              }
              className="w-full max-w-[320px] h-auto rounded-lg border border-slate-200 dark:border-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-rose-600 dark:text-rose-400 font-medium">
              {isDe ? 'Rot: 0.0.0.0 Sinkhole' : 'Red: 0.0.0.0 Sinkhole'}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              {isDe ? 'Grün: Whitelist' : 'Green: Whitelist'}
            </span>
            <span className="text-sky-600 dark:text-sky-400 font-medium">
              {isDe ? 'Blau: DoH / WireGuard' : 'Blue: DoH / WireGuard'}
            </span>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isDe
                  ? 'Live-Domain-Inspektor (Shannon-Entropie & CNAME-Cloaking)'
                  : 'Live Domain Inspector (Shannon Entropy & CNAME Cloaking)'}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {isDe
                  ? 'Prüfe beliebige Domains direkt lokal im Browser mit H(X) = -Σ p(x) log₂ p(x), Bigramm-Anomalie und Zero-Breakage-Regeln.'
                  : 'Inspect any domain locally using H(X) = -Σ p(x) log₂ p(x), bigram anomaly scoring, and Zero-Breakage rules.'}
              </p>
            </div>

            <form onSubmit={handleAnalyzeSubmit} className="space-y-2" noValidate>
              <label
                htmlFor="dns-domain-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {isDe ? 'Domain zur lokalen KI-Analyse' : 'Domain for Local AI Analysis'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="dns-domain-input"
                  type="text"
                  value={domainInput}
                  onChange={(e) => {
                    setDomainInput(e.target.value);
                    if (domainError) setDomainError(null);
                  }}
                  placeholder="z. B. x9k2m8q7p4z1.top oder metrics.shop-example.de"
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  {isDe ? 'Analysieren' : 'Analyze'}
                </button>
              </div>
              {domainError && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {domainError}
                </p>
              )}
            </form>

            {/* Quick sample buttons */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                {isDe ? 'Schnelltests:' : 'Quick samples:'}
              </span>
              {[
                'x9k2m8q7p4z1.top',
                'metrics.shop-example.de',
                'telemetry.microsoft.com',
                'fritz.box',
                'debian.org',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => onAnalyzeDomain(sample)}
                  className="px-2.5 py-1 font-mono rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <label
              htmlFor="doh-upstream-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {isDe
                ? 'Verschlüsselter DoH/DoT-Upstream (NetworkDnsCoordinator)'
                : 'Encrypted DoH/DoT Upstream (NetworkDnsCoordinator)'}
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <select
                id="doh-upstream-select"
                value={state.network.dohUpstream}
                onChange={(e) =>
                  onChangeUpstream(e.target.value as SuiteState['network']['dohUpstream'])
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {upstreams.map((up) => (
                  <option key={up} value={up}>
                    {up}
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {state.network.wireGuardActive
                  ? isDe
                    ? 'Route: Zwingend durch WireGuard-Tunnel (0 DNS-Leaks)'
                    : 'Route: Forced inside WireGuard tunnel (0 DNS leaks)'
                  : isDe
                    ? 'Route: Direktes DoH/TLS über 127.0.0.1:53'
                    : 'Route: Direct DoH/TLS via 127.0.0.1:53'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Live DNS Decision Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isDe ? 'Lokale KI-Entscheidungen (Human-in-the-Loop Transparenz)' : 'Local AI Decisions (Human-in-the-Loop Transparency)'}
          </h3>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['all', 'blocked', 'allowed'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterMode === mode
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {mode === 'all'
                  ? isDe
                    ? 'Alle'
                    : 'All'
                  : mode === 'blocked'
                    ? isDe
                      ? 'Blockiert'
                      : 'Blocked'
                    : isDe
                      ? 'Erlaubt'
                      : 'Allowed'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-6 font-medium whitespace-nowrap">Domain</th>
                <th className="py-3 px-4 font-medium whitespace-nowrap">{isDe ? 'Urteil' : 'Verdict'}</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">H(X) bit</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">N-Gramm</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">{isDe ? 'Latenz' : 'Latency'}</th>
                <th className="py-3 px-6 font-medium whitespace-nowrap">{isDe ? 'Begründung' : 'Rationale'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredLog.map((item) => {
                const blocked = item.verdict.startsWith('blackholed');
                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-6 font-mono text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.domain}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                        blocked
                          ? 'text-rose-600 dark:text-rose-400'
                          : item.verdict === 'whitelisted'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {getVerdictLabel(item.verdict)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.entropy.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {Math.round(item.ngramScore * 100)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.latencyMs.toFixed(2)} ms
                    </td>
                    <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300 max-w-md">
                      {isDe ? item.reasonDe : item.reasonEn}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Zero-Breakage Whitelist */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isDe ? 'Zero-Breakage Whitelist (rules/zero_breakage_whitelist.json)' : 'Zero-Breakage Whitelist (rules/zero_breakage_whitelist.json)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isDe
                ? 'Schützt lokale Router, OCSP-Zertifikate, NTP-Zeitsync und Windows Update vor versehentlicher Blockierung.'
                : 'Protects local routers, OCSP certificates, NTP time sync, and Windows Update against accidental blocking.'}
            </p>
          </div>

          <form onSubmit={handleWhitelistSubmit} className="flex items-center gap-2">
            <label htmlFor="whitelist-add-input" className="sr-only">
              {isDe ? 'Domain zur Whitelist hinzufügen' : 'Add domain to whitelist'}
            </label>
            <input
              id="whitelist-add-input"
              type="text"
              value={whitelistInput}
              onChange={(e) => setWhitelistInput(e.target.value)}
              placeholder="nas.local"
              className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {isDe ? 'Hinzufügen' : 'Add'}
            </button>
          </form>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {state.whitelist.map((entry) => (
            <div key={entry.domain} className="py-2.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                  {entry.domain}
                </span>
                <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {isDe ? entry.reasonDe : entry.reasonEn}
                </span>
              </div>
              <button
                type="button"
                aria-label={`${isDe ? 'Entfernen' : 'Remove'} ${entry.domain}`}
                onClick={() => onRemoveWhitelist(entry.domain)}
                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
