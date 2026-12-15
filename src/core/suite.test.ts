import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDomainLocally,
  calculateNgramAnomaly,
  calculateShannonEntropy,
  isWhitelistedDomain,
} from './entropyAi';
import {
  computeSuiteScores,
  previewScientificAutopilot,
  runScientificAutopilot,
} from './autopilotEngine';
import {
  captureSnapshot,
  rollbackAllToBaseline,
  rollbackSingleTransaction,
} from './recoveryEngine';
import {
  generateWindowsApplyScript,
  generateWindowsRollbackScript,
} from './scriptExporter';
import { BASELINE_SNAPSHOT, createInitialSuiteState } from './suiteData';

test('Shannon entropy calculation matches mathematical definition', () => {
  assert.equal(calculateShannonEntropy('aaaa'), 0);
  assert.equal(calculateShannonEntropy('ab'), 1);
  assert.ok(calculateShannonEntropy('x9k2m8q7p4z1') > 3.4);
});

test('Local AI DNS analyzer detects DGA, CNAME cloaking, trackers, and honors Zero-Breakage whitelist', () => {
  const state = createInitialSuiteState();
  const opts = { wireGuardActive: true, dohUpstream: 'Quad9 (9.9.9.9)' };

  const dga = analyzeDomainLocally('x9k2m8q7p4z1.top', state.whitelist, opts);
  assert.equal(dga.verdict, 'blackholed_dga');
  assert.ok(dga.entropy > 3.35);
  assert.ok(dga.latencyMs < 2.0);

  const cloak = analyzeDomainLocally('metrics.shop-example.de', state.whitelist, opts);
  assert.equal(cloak.verdict, 'blackholed_cname');
  assert.equal(cloak.cnameTarget, 'cname.eulerian.net');

  const tracker = analyzeDomainLocally('telemetry.microsoft.com', state.whitelist, opts);
  assert.equal(tracker.verdict, 'blackholed_tracker');

  const fritz = analyzeDomainLocally('fritz.box', state.whitelist, opts);
  assert.equal(fritz.verdict, 'whitelisted');
  assert.ok(isWhitelistedDomain('192.168.178.1', state.whitelist) !== null);

  const normal = analyzeDomainLocally('wikipedia.org', state.whitelist, opts);
  assert.equal(normal.verdict, 'allowed');
  assert.ok(normal.actionTarget.includes('WireGuard Tunnel'));
  assert.ok(calculateNgramAnomaly('wikipedia') < 0.55);
});

test('Scientific Auto-Pilot increases score, preserves Tor Browser fingerprint, and supports atomic rollback', () => {
  const initial = createInitialSuiteState();
  const beforeScore = computeSuiteScores(initial);
  const recs = previewScientificAutopilot(initial);
  assert.ok(recs.length > 0);

  const applied = runScientificAutopilot(initial);
  const afterScore = computeSuiteScores(applied);

  assert.ok(afterScore.overall > beforeScore.overall);
  assert.equal(afterScore.torFingerprintPreserved, true);
  assert.equal(afterScore.port53ConflictFree, true);
  assert.equal(applied.browsers.find((b) => b.id === 'tor')?.hardened, false);
  assert.equal(applied.transactions.length, 1);

  // Single transaction rollback restores exact prior score
  const singleReverted = rollbackSingleTransaction(applied, applied.transactions[0].id);
  assert.equal(computeSuiteScores(singleReverted).overall, beforeScore.overall);

  // Full baseline rollback
  const fullReverted = rollbackAllToBaseline(applied, BASELINE_SNAPSHOT);
  assert.deepEqual(captureSnapshot(fullReverted), BASELINE_SNAPSHOT);
});

test('Windows PowerShell apply and rollback script exports are clean, reversible, and never modify Tor', () => {
  const applied = runScientificAutopilot(createInitialSuiteState());
  const applyPs = generateWindowsApplyScript(applied);
  const rollbackPs = generateWindowsRollbackScript(applied);

  assert.ok(applyPs.includes('Checkpoint-Computer'));
  assert.ok(applyPs.includes('Optimize-Volume -DriveLetter C -ReTrim'));
  assert.ok(applyPs.includes('RemoteDebuggingAllowed'));
  assert.ok(applyPs.includes('ApplicationBoundEncryptionEnabled'));
  assert.ok(applyPs.includes('LimitDumpCollection'));
  assert.ok(!applyPs.includes('HKLM:\\SOFTWARE\\Policies\\Tor'));
  assert.ok(rollbackPs.includes('ResetServerAddresses'));
  assert.ok(rollbackPs.includes('ipconfig /flushdns'));
});
