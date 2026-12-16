import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Globe,
  GlobeLock,
  HardDrive,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Radio,
  Rocket,
  RotateCcw,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import type { Language, NavSection, NetworkState, PowerGuardState, SuiteState, ThemeMode, WindowsEdition } from './core/types';
import { BASELINE_SNAPSHOT, STORAGE_KEY, createInitialSuiteState } from './core/suiteData';
import { analyzeDomainLocally } from './core/entropyAi';
import { computeSuiteScores, runScientificAutopilot } from './core/autopilotEngine';
import {
  recordTransaction,
  rollbackAllToBaseline,
  rollbackSingleTransaction,
} from './core/recoveryEngine';
import {
  executeSafeHardwareFixes,
  runFirmwareCatalogSearch,
  selectSafeHardwarePresets,
  toggleHardwareComponentSelection,
} from './core/firmwareEngine';
import { OverviewView } from './components/OverviewView';
import { PrivacyView } from './components/PrivacyView';
import { PcDoctorView } from './components/PcDoctorView';
import { BrowserGuardView } from './components/BrowserGuardView';
import { EventHorizonDnsView } from './components/EventHorizonDnsView';
import { NetworkVpnView } from './components/NetworkVpnView';
import { RecoveryView } from './components/RecoveryView';
import { FusionMatrixView } from './components/FusionMatrixView';
import { HelpLegalModal } from './components/HelpLegalModal';

const IS_INTERNAL_DEV = import.meta.env.VITE_BUILD_CHANNEL === 'internal-dev';
const InternalReleasePublishView = IS_INTERNAL_DEV
  ? lazy(() =>
      import('./components/ReleasePublishView').then((m) => ({
        default: m.ReleasePublishView,
      }))
    )
  : null;

function loadInitialState(): SuiteState {
  const fresh = createInitialSuiteState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SuiteState;
      if (parsed && Array.isArray(parsed.privacyRules) && Array.isArray(parsed.browsers)) {
        const enabledIds = new Set(parsed.privacyRules.filter((r) => r.enabled).map((r) => r.id));
        const hardenedIds = new Set(parsed.browsers.filter((b) => b.hardened).map((b) => b.id));
        return {
          ...fresh,
          ...parsed,
          hardwareComponents: Array.isArray(parsed.hardwareComponents)
            ? parsed.hardwareComponents
            : fresh.hardwareComponents,
          powerGuard: parsed.powerGuard ?? fresh.powerGuard,
          hardwareLog: Array.isArray(parsed.hardwareLog) ? parsed.hardwareLog : fresh.hardwareLog,
          privacyRules: fresh.privacyRules.map((r) => ({ ...r, enabled: enabledIds.has(r.id) })),
          browsers: fresh.browsers.map((b) => ({
            ...b,
            hardened: b.torProtected ? false : hardenedIds.has(b.id),
          })),
        };
      }
    }
  } catch {
    // Fallback to clean deterministic seed state
  }
  return fresh;
}

export default function App() {
  const [state, setState] = useState<SuiteState>(loadInitialState);
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [lang, setLang] = useState<Language>('de');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const isDe = lang === 'de';
  const scores = useMemo(() => computeSuiteScores(state), [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = lang;
  }, [theme, lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in private browsing
    }
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setHelpOpen((prev) => !prev);
      } else if (e.key === 'Escape' && helpOpen) {
        setHelpOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen]);

  const navItems: Array<{
    id: NavSection;
    labelDe: string;
    labelEn: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', labelDe: 'Command Center', labelEn: 'Command Center', icon: LayoutDashboard },
    { id: 'privacy', labelDe: 'System-Datenschutz', labelEn: 'System Privacy', icon: Shield },
    { id: 'pcdoctor', labelDe: 'PC-Doktor', labelEn: 'PC Doctor', icon: HardDrive },
    { id: 'browsers', labelDe: 'Browser-Härtung', labelEn: 'Browser Guard', icon: Globe },
    { id: 'dns', labelDe: 'Event Horizon DNS', labelEn: 'Event Horizon DNS', icon: Radio },
    { id: 'network', labelDe: 'VPN & Firewall', labelEn: 'VPN & Firewall', icon: GlobeLock },
    { id: 'recovery', labelDe: 'Rollback-Center', labelEn: 'Rollback Center', icon: RotateCcw },
    { id: 'fusion', labelDe: 'Fusions-Matrix', labelEn: 'Fusion Matrix', icon: Layers },
    ...(IS_INTERNAL_DEV
      ? ([{ id: 'release', labelDe: 'Release & Publish', labelEn: 'Release & Publish', icon: Rocket }] as const)
      : []),
  ];

  const currentNavMeta = navItems.find((n) => n.id === activeNav) ?? navItems[0];

  const handleRunAutopilot = () => {
    setState((prev) => runScientificAutopilot(prev));
  };

  const handleChangeEdition = (edition: WindowsEdition) => {
    setState((prev) => ({ ...prev, edition }));
  };

  const handleTogglePrivacyRule = (ruleId: string) => {
    setState((prev) => {
      const target = prev.privacyRules.find((r) => r.id === ruleId);
      if (!target) return prev;
      const nextEnabled = !target.enabled;
      const nextState: SuiteState = {
        ...prev,
        privacyRules: prev.privacyRules.map((r) =>
          r.id === ruleId ? { ...r, enabled: nextEnabled } : r
        ),
      };
      return recordTransaction(prev, nextState, {
        domain: 'System Privacy',
        actionDe: `${target.titleDe} (${nextEnabled ? 'aktiviert' : 'zurückgesetzt'})`,
        actionEn: `${target.titleEn} (${nextEnabled ? 'enabled' : 'reverted'})`,
        targetPath: `${target.registryPath}\\${target.valueName}`,
        previousLabel: target.enabled ? 'Hardened' : 'Default',
        newLabel: nextEnabled ? 'Hardened' : 'Default',
      });
    });
  };

  const handleToggleBrowser = (browserId: string) => {
    setState((prev) => {
      const target = prev.browsers.find((b) => b.id === browserId);
      if (!target || target.torProtected || !target.installed) return prev;
      const nextHardened = !target.hardened;
      const nextState: SuiteState = {
        ...prev,
        browsers: prev.browsers.map((b) =>
          b.id === browserId ? { ...b, hardened: nextHardened } : b
        ),
      };
      return recordTransaction(prev, nextState, {
        domain: 'Browser Guard',
        actionDe: `${target.name} Enterprise-Policy ${nextHardened ? 'aktiviert' : 'entfernt'}`,
        actionEn: `${target.name} Enterprise Policy ${nextHardened ? 'applied' : 'removed'}`,
        targetPath: target.policyTarget,
        previousLabel: target.hardened ? 'Policy Active' : 'Default',
        newLabel: nextHardened ? 'Policy Active' : 'Default',
      });
    });
  };

  const handleHardenAllBrowsers = () => {
    setState((prev) => {
      const nextState: SuiteState = {
        ...prev,
        browsers: prev.browsers.map((b) =>
          b.installed && !b.torProtected ? { ...b, hardened: true } : b
        ),
      };
      return recordTransaction(prev, nextState, {
        domain: 'Browser Guard',
        actionDe: 'Alle erkannten Browser per Enterprise-Policy gehärtet (Tor unverändert)',
        actionEn: 'Hardened all detected browsers via Enterprise Policy (Tor untouched)',
        targetPath: 'HKLM\\SOFTWARE\\Policies\\* + Firefox distribution/policies.json',
        previousLabel: 'Mixed',
        newLabel: 'All Hardened (Tor Untouched)',
      });
    });
  };

  const handleToggleNetworkFlag = (
    key: keyof Pick<
      NetworkState,
      | 'wireGuardActive'
      | 'dnsBlackholeActive'
      | 'killSwitchEnabled'
      | 'splitTunnelLanExceptions'
      | 'llmnrDisabled'
      | 'netbiosDisabled'
      | 'wpadDisabled'
      | 'ipv6LeakGuard'
      | 'gameModeActive'
      | 'watchdogActive'
      | 'driftGuardActive'
    >
  ) => {
    setState((prev) => {
      const nextVal = !prev.network[key];
      const nextState: SuiteState = {
        ...prev,
        network: {
          ...prev.network,
          [key]: nextVal,
        },
      };
      return recordTransaction(prev, nextState, {
        domain:
          key === 'dnsBlackholeActive'
            ? 'Event Horizon DNS'
            : key === 'gameModeActive'
              ? 'PC Doctor'
              : 'VPN & Firewall',
        actionDe: `Schalter ${key} auf ${nextVal ? 'Aktiv' : 'Aus'} gesetzt`,
        actionEn: `Toggled ${key} to ${nextVal ? 'Active' : 'Off'}`,
        targetPath: `NetworkDnsCoordinator / ${key}`,
        previousLabel: prev.network[key] ? 'On' : 'Off',
        newLabel: nextVal ? 'On' : 'Off',
      });
    });
  };

  const handleAnalyzeDomain = (domain: string) => {
    setState((prev) => {
      const result = analyzeDomainLocally(domain, prev.whitelist, {
        wireGuardActive: prev.network.wireGuardActive,
        dohUpstream: prev.network.dohUpstream,
      });
      return {
        ...prev,
        dnsLog: [result, ...prev.dnsLog].slice(0, 30),
      };
    });
  };

  const handleChangeUpstream = (dohUpstream: NetworkState['dohUpstream']) => {
    setState((prev) => ({
      ...prev,
      network: { ...prev.network, dohUpstream },
    }));
  };

  const handleAddWhitelist = (domain: string) => {
    setState((prev) => {
      if (prev.whitelist.some((w) => w.domain.toLowerCase() === domain.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        whitelist: [
          {
            domain,
            category: 'user_custom',
            reasonDe: 'Benutzerdefinierte Zero-Breakage-Ausnahme',
            reasonEn: 'User-defined Zero-Breakage exception',
          },
          ...prev.whitelist,
        ],
      };
    });
  };

  const handleRemoveWhitelist = (domain: string) => {
    setState((prev) => ({
      ...prev,
      whitelist: prev.whitelist.filter((w) => w.domain !== domain),
    }));
  };

  const handleRunDism = () => {
    setState((prev) => ({ ...prev, dismStatus: 'verified' }));
  };

  const handleRunWhql = () => {
    setState((prev) => ({ ...prev, whqlStatus: 'verified' }));
  };

  const handleRunTrim = (driveId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      drives: prev.drives.map((d) =>
        d.id === driveId ? { ...d, lastTrimDate: `${today} (TRIM OK)` } : d
      ),
    }));
  };

  const handleToggleHardwareComponent = (componentId: string) => {
    setState((prev) => toggleHardwareComponentSelection(prev, componentId));
  };

  const handlePresetHardwareSelect = (mode: 'safe_only' | 'none') => {
    setState((prev) => selectSafeHardwarePresets(prev, mode));
  };

  const handleSearchHardwareFirmware = () => {
    setState((prev) => runFirmwareCatalogSearch(prev));
  };

  const handleExecuteHardwareFixes = (antiBrickAcknowledged: boolean) => {
    setState((prev) => executeSafeHardwareFixes(prev, { antiBrickAcknowledged }));
  };

  const handleUpdatePowerGuard = (patch: Partial<PowerGuardState>) => {
    setState((prev) => ({
      ...prev,
      powerGuard: { ...prev.powerGuard, ...patch },
    }));
  };

  const handleRollbackTransaction = (txId: string) => {
    setState((prev) => rollbackSingleTransaction(prev, txId));
  };

  const handleRollbackAll = () => {
    setState((prev) => rollbackAllToBaseline(prev, BASELINE_SNAPSHOT));
  };

  const navigateTo = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:sticky lg:top-0 lg:h-screen shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800 shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            AegisHorizon
          </span>
        </div>

        <nav aria-label={isDe ? 'Hauptnavigation' : 'Main Navigation'} className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600/10 text-sky-700 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{isDe ? item.labelDe : item.labelEn}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isDe ? 'Hilfe, Handbuch & Recht' : 'Help, Manual & Legal'}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'de' ? 'en' : 'de'))}
              className="flex-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {lang === 'de' ? 'Sprache: DE' : 'Language: EN'}
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={isDe ? 'Farbschema wechseln' : 'Toggle color theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                AegisHorizon
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={isDe ? 'Menü schließen' : 'Close menu'}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-sky-600/10 text-sky-700 dark:text-sky-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isDe ? item.labelDe : item.labelEn}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setHelpOpen(true);
                }}
                className="flex-1 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800"
              >
                {isDe ? 'Hilfe & Recht' : 'Help & Legal'}
              </button>
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'de' ? 'en' : 'de'))}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800"
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={isDe ? 'Farbschema wechseln' : 'Toggle color theme'}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={isDe ? 'Navigation öffnen' : 'Open navigation'}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                AegisHorizon
              </span>
              <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {isDe ? currentNavMeta.labelDe : currentNavMeta.labelEn}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {isDe ? 'Score' : 'Score'}: {scores.overall}%
            </span>
            <button
              type="button"
              onClick={handleRunAutopilot}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
            >
              {isDe ? 'Auto-Pilot' : 'Auto-Pilot'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeNav === 'overview' && (
            <OverviewView
              lang={lang}
              state={state}
              scores={scores}
              onRunAutopilot={handleRunAutopilot}
              onNavigate={navigateTo}
              onToggleGameMode={() => handleToggleNetworkFlag('gameModeActive')}
              onToggleWatchdog={() => handleToggleNetworkFlag('watchdogActive')}
              onToggleWireGuard={() => handleToggleNetworkFlag('wireGuardActive')}
            />
          )}

          {activeNav === 'privacy' && (
            <PrivacyView
              lang={lang}
              state={state}
              onChangeEdition={handleChangeEdition}
              onToggleRule={handleTogglePrivacyRule}
              onToggleDriftGuard={() => handleToggleNetworkFlag('driftGuardActive')}
            />
          )}

          {activeNav === 'pcdoctor' && (
            <PcDoctorView
              lang={lang}
              state={state}
              onRunDismCheck={handleRunDism}
              onRunWhqlCheck={handleRunWhql}
              onRunTrim={handleRunTrim}
              onToggleGameMode={() => handleToggleNetworkFlag('gameModeActive')}
              onToggleHardwareComponent={handleToggleHardwareComponent}
              onPresetHardwareSelect={handlePresetHardwareSelect}
              onSearchHardwareFirmware={handleSearchHardwareFirmware}
              onExecuteHardwareFixes={handleExecuteHardwareFixes}
              onUpdatePowerGuard={handleUpdatePowerGuard}
            />
          )}

          {activeNav === 'browsers' && (
            <BrowserGuardView
              lang={lang}
              state={state}
              onToggleBrowser={handleToggleBrowser}
              onHardenAllBrowsers={handleHardenAllBrowsers}
            />
          )}

          {activeNav === 'dns' && (
            <EventHorizonDnsView
              lang={lang}
              state={state}
              onAnalyzeDomain={handleAnalyzeDomain}
              onToggleBlackhole={() => handleToggleNetworkFlag('dnsBlackholeActive')}
              onChangeUpstream={handleChangeUpstream}
              onAddWhitelist={handleAddWhitelist}
              onRemoveWhitelist={handleRemoveWhitelist}
            />
          )}

          {activeNav === 'network' && (
            <NetworkVpnView
              lang={lang}
              state={state}
              onToggleNetworkFlag={handleToggleNetworkFlag}
            />
          )}

          {activeNav === 'recovery' && (
            <RecoveryView
              lang={lang}
              state={state}
              onRollbackTransaction={handleRollbackTransaction}
              onRollbackAll={handleRollbackAll}
            />
          )}

          {activeNav === 'fusion' && <FusionMatrixView lang={lang} state={state} />}

          {IS_INTERNAL_DEV && activeNav === 'release' && InternalReleasePublishView && (
            <Suspense fallback={null}>
              <InternalReleasePublishView lang={lang} />
            </Suspense>
          )}
        </main>
      </div>

      <HelpLegalModal open={helpOpen} lang={lang} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
