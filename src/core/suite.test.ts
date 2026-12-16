import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
import {
  evaluateAntiBrickGuard,
  executeSafeHardwareFixes,
  generateHardwareFirmwareScript,
  isOfficialVendorSupportUrl,
  runFirmwareCatalogSearch,
  toggleHardwareComponentSelection,
} from './firmwareEngine';
import {
  buildMasterPublishSequence,
  buildPublishCommand,
  generatePublishRunnerScript,
  PUBLISH_CHANNELS,
  redactSecrets,
  RELEASE_VERSION,
} from './releasePublishEngine';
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
  assert.ok(dga.latencyMs >= 0 && dga.latencyMs < 50);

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

test('Scientific DNS analyzer avoids false positives on benign domains and whitelists RFC1918/IPv6/trailing dots', () => {
  const state = createInitialSuiteState();
  const opts = { wireGuardActive: false, dohUpstream: 'Quad9 (9.9.9.9)' };

  // Benign words containing tracker substrings must NOT be falsely blackholed
  assert.equal(analyzeDomainLocally('packetracking.de', state.whitelist, opts).verdict, 'allowed');
  assert.equal(analyzeDomainLocally('heartbeacon.org', state.whitelist, opts).verdict, 'allowed');

  // Real tracker subdomains must still be blackholed
  assert.equal(analyzeDomainLocally('tracking.shop.de', state.whitelist, opts).verdict, 'blackholed_tracker');
  assert.equal(analyzeDomainLocally('beacon.cdn-service.net', state.whitelist, opts).verdict, 'blackholed_tracker');

  // RFC1918, Link-Local, IPv6 loopback/link-local, trailing dot, and port suffix must be whitelisted
  assert.equal(analyzeDomainLocally('172.16.0.5', state.whitelist, opts).verdict, 'whitelisted');
  assert.equal(analyzeDomainLocally('169.254.1.1', state.whitelist, opts).verdict, 'whitelisted');
  assert.equal(analyzeDomainLocally('::1', state.whitelist, opts).verdict, 'whitelisted');
  assert.equal(analyzeDomainLocally('fe80::1', state.whitelist, opts).verdict, 'whitelisted');
  assert.equal(analyzeDomainLocally('fritz.box.', state.whitelist, opts).verdict, 'whitelisted');
  assert.equal(analyzeDomainLocally('fritz.box:443', state.whitelist, opts).verdict, 'whitelisted');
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

test('Firmware search and Anti-Brick safe hardware fix enforce safety locks and power guard', () => {
  let state = createInitialSuiteState();

  // Critical system device (TPM) must never be selectable
  state = toggleHardwareComponentSelection(state, 'hw-sys-tpm');
  assert.equal(state.hardwareComponents.find((h) => h.id === 'hw-sys-tpm')?.selected, false);

  // Select UEFI-BIOS (high risk) + run official catalog search
  state = toggleHardwareComponentSelection(state, 'hw-bios-0');
  state = runFirmwareCatalogSearch(state);
  const pnpAfterSearch = state.hardwareComponents.find((h) => h.id === 'hw-pnp-err');
  const biosAfterSearch = state.hardwareComponents.find((h) => h.id === 'hw-bios-0');
  assert.equal(pnpAfterSearch?.searchStatus, 'pnp_fault_fixable');
  assert.equal(biosAfterSearch?.searchStatus, 'oem_firmware_advisory');

  // On battery without AC power, Anti-Brick guard MUST block high-risk firmware fix
  const onBatteryState: typeof state = {
    ...state,
    powerGuard: { ...state.powerGuard, onAcPower: false, batteryPercent: 28 },
  };
  const evalBattery = evaluateAntiBrickGuard(onBatteryState);
  assert.equal(evalBattery.blockedByPower, true);
  const blockedResult = executeSafeHardwareFixes(onBatteryState, { antiBrickAcknowledged: true });
  assert.equal(blockedResult.hardwareLog[0].level, 'blocked');
  assert.equal(blockedResult.transactions.length, 0);

  // With AC power and Anti-Brick acknowledgment, PnP error 43 is resolved & BIOS stays non-auto-flashed
  const fixed = executeSafeHardwareFixes(state, { antiBrickAcknowledged: true });
  assert.equal(fixed.hardwareComponents.find((h) => h.id === 'hw-pnp-err')?.configManagerErrorCode, 0);
  assert.equal(fixed.hardwareComponents.find((h) => h.id === 'hw-pnp-err')?.searchStatus, 'repaired');
  assert.equal(fixed.transactions.length, 1);

  // Official vendor support URLs pass allowlist while arbitrary URLs are rejected
  assert.equal(isOfficialVendorSupportUrl('https://www.asus.com/support/'), true);
  assert.equal(isOfficialVendorSupportUrl('http://shady-driver-mirror.example/bios.exe'), false);

  const psAudit = generateHardwareFirmwareScript(fixed);
  assert.ok(psAudit.includes('Get-StorageFirmwareInformation'));
  assert.ok(psAudit.includes('Checkpoint-Computer'));
});

test('Release & Publish Engine redacts secrets and builds deterministic 5-step dry-run/live sequences', () => {
  const sample =
    'Auth failed: ghp_1234567890abcdef123456 Bearer eyJhbGciOiJIUzI1NiJ9.payload MSSTORE_CLIENT_SECRET=superSecret!99 GITHUB_TOKEN=tok_abc';
  const redacted = redactSecrets(sample);
  assert.ok(!redacted.includes('ghp_1234567890abcdef123456'));
  assert.ok(!redacted.includes('eyJhbGciOiJIUzI1NiJ9'));
  assert.ok(!redacted.includes('superSecret!99'));
  assert.ok(!redacted.includes('tok_abc'));
  assert.ok(redacted.includes('[REDACTED_GITHUB_TOKEN]'));
  assert.ok(redacted.includes('[REDACTED_TOKEN]'));

  assert.equal(PUBLISH_CHANNELS.length, 4);
  const dryCmd = buildPublishCommand('all', RELEASE_VERSION, true);
  assert.ok(dryCmd.includes('-DryRun'));
  assert.ok(dryCmd.includes('publish_all.ps1'));

  const liveCmd = buildPublishCommand('msstore', RELEASE_VERSION, false);
  assert.ok(!liveCmd.includes('-DryRun'));
  assert.ok(liveCmd.includes('publish_msstore.ps1'));

  const seq = buildMasterPublishSequence(RELEASE_VERSION, true);
  assert.equal(seq.length, 5);
  assert.equal(seq[0].channel, 'gate');
  assert.ok(seq[0].command.includes('verify_release.ps1 -StrictRelease'));
  assert.equal(seq[1].channel, 'github');
  assert.equal(seq[2].channel, 'pad');
  assert.equal(seq[3].channel, 'winget');
  assert.equal(seq[4].channel, 'msstore');

  const psRunner = generatePublishRunnerScript('all', RELEASE_VERSION, true);
  assert.ok(psRunner.includes('Zero Hardcoded Secrets'));
  assert.ok(psRunner.includes('-DryRun'));
});

test('Release Gate: Zero external fonts, CSP, version parity across all manifests, PAD-XML char limits & C# hygiene', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // 1. Offline-first HTML & Privacy CSP
  const html = read('index.html');
  assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html), 'index.html must not load remote Google Fonts');
  assert.ok(html.includes('Content-Security-Policy'), 'index.html must define a strict CSP');
  assert.ok(html.includes('name="referrer" content="no-referrer"'), 'index.html must enforce no-referrer');

  // 2. Version parity across package.json, setup.iss, scoop, chocolatey, msstore, winget, pad_file.xml
  const pkg = JSON.parse(read('package.json')) as { version: string };
  const ver = pkg.version;
  assert.equal(ver, RELEASE_VERSION);

  const setupIss = read('build-exe/setup.iss');
  assert.ok(setupIss.includes(`#define MyAppVersion "${ver}"`));
  assert.ok(setupIss.includes('CloseApplications=yes'));
  assert.ok(setupIss.includes('Compression=lzma2/max'));

  const scoop = JSON.parse(read('release/scoop/aegishorizon.json')) as { version: string };
  assert.equal(scoop.version, ver);

  const nuspec = read('release/chocolatey/aegishorizon.nuspec');
  assert.ok(nuspec.includes(`<version>${ver}</version>`));

  const appx = read('release/msstore/AppxManifest.xml');
  assert.ok(appx.includes(`Version="${ver}.0"`));
  assert.ok(appx.includes('Wide310x150Logo'));

  const wingetVer = read('release/winget/AegisHorizon.Suite.yaml');
  const wingetInst = read('release/winget/AegisHorizon.Suite.installer.yaml');
  assert.ok(wingetVer.includes(`PackageVersion: ${ver}`));
  assert.ok(wingetInst.includes(`PackageVersion: ${ver}`));
  assert.ok(wingetInst.includes('/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-'));

  // 3. Rules JSON validity + PRIV-005 Microsoft Policy CSP accuracy
  const privacyDoc = JSON.parse(read('rules/privacy_os.json')) as {
    version: string;
    rules: Array<{ id: string; valueName?: string; targetValue?: string }>;
  };
  assert.equal(privacyDoc.version, ver);
  const priv005 = privacyDoc.rules.find((r) => r.id === 'PRIV-005');
  assert.equal(priv005?.valueName, 'LetAppsAccessLocation');
  assert.ok(priv005?.targetValue?.startsWith('2'));

  // 4. PAD-XML 4.0 structure & strict character-length enforcement (with XML entity decoding)
  const padXml = read('release/portals/pad_file.xml');
  assert.ok(padXml.includes(`<Program_Version>${ver}</Program_Version>`));
  assert.ok(!/TODO|TBD|\[DEIN NAME\]|example\.com/i.test(padXml), 'pad_file.xml must contain zero placeholders');

  const decodeXml = (s: string) =>
    s
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");

  for (const limit of [45, 80, 250, 450, 2000] as const) {
    const regex = new RegExp(`<Char_Desc_${limit}>([\\s\\S]*?)<\\/Char_Desc_${limit}>`, 'g');
    const matches = [...padXml.matchAll(regex)];
    assert.ok(matches.length >= 2, `Expected DE & EN <Char_Desc_${limit}> tags in pad_file.xml`);
    for (const m of matches) {
      const decoded = decodeXml(m[1].trim());
      assert.ok(
        decoded.length > 0 && decoded.length <= limit,
        `PAD Char_Desc_${limit} length ${decoded.length} exceeds limit ${limit}: "${decoded.slice(0, 60)}..."`
      );
    }
  }

  // 5. C# Single-File & Taskbar Minimize hygiene (balanced braces, no Assembly.Location/GetCurrentDirectory)
  const csFiles = [
    'build-exe/WebView2Launcher/Program.cs',
    'native-wpf/src/AegisHorizon/MainWindow.xaml.cs',
    'native-wpf/src/AegisHorizon/Services/EntropyDnsEngine.cs',
  ];
  for (const rel of csFiles) {
    const src = read(rel);
    assert.ok(!src.includes('Assembly.Location'), `${rel} must not use Assembly.Location (breaks single-file EXE)`);
    assert.ok(!src.includes('GetCurrentDirectory'), `${rel} must not depend on GetCurrentDirectory`);
    const opens = (src.match(/\{/g) ?? []).length;
    const closes = (src.match(/\}/g) ?? []).length;
    assert.equal(opens, closes, `${rel} must have balanced curly braces (${opens} vs ${closes})`);
  }

  // 6. Verify 1-Click Publish scripts & 1-Click root builder exist
  for (const script of [
    '1-CLICK_BUILD_ALL.bat',
    'release/sync_release_manifests.ps1',
    'release/publish/publish_github.ps1',
    'release/publish/publish_winget.ps1',
    'release/publish/publish_pad.ps1',
    'release/publish/publish_msstore.ps1',
    'release/publish/publish_all.ps1',
    'release/publish/PUBLISH_ALL_DRYRUN.bat',
  ]) {
    assert.ok(fs.existsSync(path.join(root, script)), `Required release script missing: ${script}`);
  }
});

test('Windows Build Hardening: cmd.exe special-char (&) path guard, quoted %~dp0, direct node bins & esbuild allowScripts check', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // 1. build_exe.ps1 enforces cmd.exe special-char check ([&^%!()]), direct node execution, and esbuild allowScripts probe
  const buildPs1 = read('build-exe/build_exe.ps1');
  assert.ok(buildPs1.includes('[&^%!()]'), 'build_exe.ps1 must check for cmd.exe special path characters including &');
  assert.ok(buildPs1.includes('Test-EsbuildExecutable'), 'build_exe.ps1 must verify esbuild binary execution after npm install');
  assert.ok(buildPs1.includes('[switch]$ApproveEsbuild'), 'build_exe.ps1 must expose -ApproveEsbuild switch');
  assert.ok(buildPs1.includes('npm install-scripts approve esbuild'), 'build_exe.ps1 must document/support npm install-scripts approve esbuild');
  assert.ok(buildPs1.includes('node_modules\\typescript\\bin\\tsc'), 'build_exe.ps1 must invoke tsc directly via node');
  assert.ok(buildPs1.includes('node_modules\\vite\\bin\\vite.js'), 'build_exe.ps1 must invoke vite directly via node');
  assert.ok(buildPs1.includes('[System.IO.Directory]::Delete($TempJunction, $false)'), 'Temp NTFS junction must be deleted non-recursively');

  // 2. BUILD_EXE.bat & 1-CLICK_BUILD_ALL.bat use setlocal EnableExtensions without EnableDelayedExpansion and zero unquoted %~dp0
  for (const batRel of ['build-exe/BUILD_EXE.bat', '1-CLICK_BUILD_ALL.bat']) {
    const bat = read(batRel);
    assert.ok(/setlocal\s+EnableExtensions/i.test(bat), `${batRel} must enable extensions without delayed expansion`);
    assert.ok(!/EnableDelayedExpansion/i.test(bat), `${batRel} must NOT use EnableDelayedExpansion (breaks '!' in paths)`);
    const lines = bat.split(/\r?\n/);
    for (const line of lines) {
      if (line.includes('%~dp0')) {
        // Every %~dp0 must be inside double quotes (e.g. set "SCRIPT_DIR=%~dp0" or "%~dp0...")
        assert.ok(/"[^"]*%~dp0[^"]*"/.test(line), `${batRel} has unquoted %~dp0 on line: ${line}`);
      }
    }
  }

  // 3. package.json invokes local node bins directly for lint, build, and test
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.ok(pkg.scripts.lint.includes('node ./node_modules/typescript/bin/tsc --noEmit'));
  assert.ok(pkg.scripts.build.includes('node ./node_modules/vite/bin/vite.js build'));
  assert.ok(pkg.scripts.test.includes('node ./node_modules/tsx/dist/cli.mjs'));

  // 4. verify_release.ps1 mirrors the Windows build-hardening regression checks
  const verifyPs1 = read('release/verify_release.ps1');
  assert.ok(verifyPs1.includes('Test-EsbuildExecutable'));
  assert.ok(verifyPs1.includes('setlocal\\s+EnableExtensions'));
});


