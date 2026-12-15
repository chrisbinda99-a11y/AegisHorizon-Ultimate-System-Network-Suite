# Contributing to AegisHorizon

Thank you for helping improve **AegisHorizon — Ultimate System & Network Suite**.

## Engineering Standards
1. **Zero Telemetry:** Never introduce analytics, external trackers, crash-report uploads, or undocumented network calls.
2. **Do No Harm:** Every system or network rule must cite an authoritative standard (BSI SiSyPHuS, CIS Benchmark, Microsoft Learn, NIST SP 800-88 Rev. 2) and be 100% reversible through `UnifiedRecoveryCoordinator`.
3. **No Secrets:** Run `tools/github-clean/clean_for_github.ps1` before opening a Pull Request to verify no private keys, local user paths, or personal IPs are present.
4. **Tests:** Run unit tests (`npx --yes tsx --test src/core/suite.test.ts`) and build (`npm run build`) before submitting changes.
