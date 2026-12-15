# AegisHorizon — System & Network Fusion Architecture

## Core Invariants

1. **NetworkDnsCoordinator (Port-53 Harmony):** Consolidates OS DoH policies, Browser Enterprise DoH delegation (`DnsOverHttpsMode = off` / `DNSOverHTTPS.Enabled = false`), Event Horizon local resolver (`127.0.0.1:53`), and WireGuard tunnel routing so Port 53 never collides and VPN DNS leaks are eliminated.
2. **UnifiedRecoveryCoordinator:** Wraps every configuration mutation in an atomic `PersistedSuiteSnapshot` (`%ProgramData%\AegisHorizon\recovery_snapshot.json` on Windows, `localStorage` in web preview) with single-transaction undo and 1-click baseline rollback.
3. **Single 24/7 Watchdog Agent:** Replaces fragmented privacy, hardware, and VPN background daemons with one unified lightweight monitor.
4. **Zero-Telemetry & Offline-First:** All Shannon entropy ($H(X) = -\sum p(x_i)\log_2 p(x_i)$) and N-gram DGA evaluations execute deterministically on-device (`src/core/entropyAi.ts`) in `< 2 ms` without external AI APIs.

## Directory Layout

- `src/core/` — Pure TypeScript engines (`entropyAi.ts`, `autopilotEngine.ts`, `recoveryEngine.ts`, `scriptExporter.ts`, `suiteData.ts`, `suite.test.ts`).
- `src/components/` — Modular Command Center views and offline Help/Legal dialog.
- `native-wpf/` — 100% Native .NET 8 WPF + WinForms System-Tray application (`0% Browser`, `0% WebView2`, `0% NuGet`) with single-file `CREATE_NATIVE_WPF_EXE.ps1` builder.
- `rules/` — Signable declarative JSON rulesets (`privacy_os.json`, `browser_policies.json`, `pc_doctor.json`, `zero_breakage_whitelist.json`).
- `tools/github-clean/` — Safe-by-default GitHub privacy and secret sanitizer + `.gitleaks.toml`.
- `build-exe/` — Native .NET 8 WebView2 launcher + 1-click Portable & Inno Setup 6 EXE build pipeline (zero UPX, SBOM, SHA256SUMS).
- `legal/` — Complete GDPR/TDDDG, EU-AI-Act, EU-CRA, EULA (§ 202a–c StGB), and Third-Party Notice package.
- `release/` — All-platform upload manifests (GitHub, Winget, Scoop, Chocolatey, MS Store, PAD-XML 4.0) and `verify_release.ps1`.
