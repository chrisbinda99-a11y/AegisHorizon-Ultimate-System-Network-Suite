import type { PersistedSuiteSnapshot, RecoveryTransaction, SuiteState } from './types';

export function captureSnapshot(state: SuiteState): PersistedSuiteSnapshot {
  return {
    edition: state.edition,
    enabledPrivacyIds: state.privacyRules.filter((r) => r.enabled).map((r) => r.id),
    hardenedBrowserIds: state.browsers
      .filter((b) => !b.torProtected && b.hardened)
      .map((b) => b.id),
    network: { ...state.network },
    whitelistDomains: state.whitelist.map((w) => w.domain),
    dismStatus: state.dismStatus,
    whqlStatus: state.whqlStatus,
    repairedHardwareIds: state.hardwareComponents
      .filter((hw) => hw.searchStatus === 'repaired')
      .map((hw) => hw.id),
  };
}

export function applySnapshotToState(
  state: SuiteState,
  snapshot: PersistedSuiteSnapshot
): SuiteState {
  const enabledSet = new Set(snapshot.enabledPrivacyIds);
  const hardenedSet = new Set(snapshot.hardenedBrowserIds);
  const repairedHwSet = new Set(snapshot.repairedHardwareIds ?? []);

  return {
    ...state,
    edition: snapshot.edition,
    privacyRules: state.privacyRules.map((rule) => ({
      ...rule,
      enabled: enabledSet.has(rule.id),
    })),
    browsers: state.browsers.map((browser) => ({
      ...browser,
      // Tor Browser is strictly immutable to preserve its uniform fingerprint
      hardened: browser.torProtected ? false : hardenedSet.has(browser.id),
    })),
    network: { ...snapshot.network },
    dismStatus: snapshot.dismStatus,
    whqlStatus: snapshot.whqlStatus,
    hardwareComponents: state.hardwareComponents.map((hw) => {
      if (!hw.selectable) return hw;
      if (repairedHwSet.has(hw.id)) {
        return { ...hw, searchStatus: 'repaired', configManagerErrorCode: 0 };
      }
      return hw.id === 'hw-pnp-err'
        ? { ...hw, searchStatus: 'unchecked', configManagerErrorCode: 43 }
        : { ...hw, searchStatus: 'unchecked' };
    }),
  };
}

export function recordTransaction(
  previousState: SuiteState,
  nextState: SuiteState,
  meta: {
    domain: RecoveryTransaction['domain'];
    actionDe: string;
    actionEn: string;
    targetPath: string;
    previousLabel: string;
    newLabel: string;
  }
): SuiteState {
  const tx: RecoveryTransaction = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString('de-DE', { hour12: false }),
    domain: meta.domain,
    actionDe: meta.actionDe,
    actionEn: meta.actionEn,
    targetPath: meta.targetPath,
    previousState: meta.previousLabel,
    newState: meta.newLabel,
    snapshotState: captureSnapshot(previousState),
    reverted: false,
  };

  return {
    ...nextState,
    crashRecoveryGuardArmed: true,
    restorePointCreated: true,
    transactions: [tx, ...nextState.transactions].slice(0, 40),
  };
}

export function rollbackSingleTransaction(
  state: SuiteState,
  txId: string
): SuiteState {
  const target = state.transactions.find((t) => t.id === txId);
  if (!target || target.reverted) return state;

  const restored = applySnapshotToState(state, target.snapshotState);
  return {
    ...restored,
    transactions: state.transactions.map((t) =>
      t.id === txId ? { ...t, reverted: true } : t
    ),
  };
}

export function rollbackAllToBaseline(
  state: SuiteState,
  baseline: PersistedSuiteSnapshot
): SuiteState {
  const restored = applySnapshotToState(state, baseline);
  return {
    ...restored,
    transactions: state.transactions.map((t) => ({ ...t, reverted: true })),
  };
}
