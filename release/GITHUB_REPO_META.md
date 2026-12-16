# GitHub Repository Metadata & v1.0.0 Release Notes

## About Field (EN — 331 chars)
Zero-telemetry, evidence-based Windows 10/11 system & network suite: BSI SiSyPHuS/CIS privacy, scientific PC Doctor (S.M.A.R.T., TRIM-only SSD, DISM/SFC, NIST 800-88), All-Browser Enterprise Policies (Tor untouched), WireGuard/WFP kill-switch & 100% local Event Horizon AI DNS blackhole (<2 ms) with unified atomic 1-click rollback.

## About Field (DE — 344 Zeichen)
Evidenzbasierte System- & Netzwerk-Suite für Windows 10/11 ohne Telemetrie: BSI SiSyPHuS/CIS Datenschutz, wissenschaftlicher PC-Doktor (S.M.A.R.T., nur SSD-TRIM, DISM/SFC, NIST 800-88), All-Browser-Enterprise-Policies (Tor unverändert), WireGuard/WFP-Kill-Switch & 100 % lokales Event Horizon AI DNS-Blackhole (<2 ms) mit 1-Klick-Rollback.

## GitHub Topics (15)
`windows-11`, `privacy`, `bsi-sisyphus`, `cis-benchmark`, `dns-blackhole`, `shannon-entropy`, `wireguard`, `browser-hardening`, `enterprise-policies`, `pc-maintenance`, `nist-800-88`, `zero-telemetry`, `rollback`, `dotnet-wpf`, `webview2`

## v1.0.0 Release Notes
### Highlights
- **Unified Command Center (DE/EN, Dark & Light Mode):** Overall transparent compliance score + 1-Click Scientific Auto-Pilot with Live Preview and Transparency Inspector.
- **100% Native .NET 8 WPF Edition (`AegisHorizon_v1.0.0_NativeWPF_x64.exe`):** Pure desktop binary with zero browser/WebView2 dependencies, native WinForms system tray, live RAM meter, DISM/TRIM integration, and JSON rollback.
- **System Privacy (AegisCare):** 10 edition-aware Windows 10/11 BSI SiSyPHuS & CIS Level 1 rules (`rules/privacy_os.json`), Drift Guard, and auditable PowerShell apply script export.
- **Scientific PC Doctor:** Reliability Index, S.M.A.R.T./NVMe & battery diagnostics, TRIM-only SSD enforcement, DISM/SFC & WHQL audit, reversible Game & Focus Mode, and NIST SP 800-88 Rev. 2 sanitization advisor.
- **Browser Guard (Zero-RAM Browser-Shield):** Official Enterprise Policies for Chrome, Edge, Firefox, Brave, Vivaldi, and Opera (incl. `RemoteDebuggingAllowed=0`, `ApplicationBoundEncryptionEnabled=1`); **Tor Browser strictly untouched**.
- **Event Horizon AI DNS-Blackhole:** 100% local Shannon Entropy + N-Gram DGA analysis (`< 2 ms`, zero cloud upload), CNAME-cloaking detection, live 2D orbital visualizer, and Zero-Breakage whitelist (`fritz.box`, OCSP, NTP).
- **WireGuard® & WFP Kill-Switch:** Split-LAN RFC1918 exceptions, IPv6 leak guard, CIS network hardening (LLMNR/NetBIOS/WPAD disabled), and § 202a–c StGB-compliant local diagnostics.
- **UnifiedRecoveryCoordinator:** Transactional history, single undo, 1-click full rollback, `recovery_snapshot.json`, and guaranteed uninstaller DNS reset.

### Installation & Distribution (Windows 10 / 11 x64)
- **Windows Installer (GitHub Release):** Download `AegisHorizon_v1.0.0_Setup_x64.exe` (DE/EN, silent: `/VERYSILENT /NORESTART`).
- **Microsoft Store:** Official signed end-user distribution channel (`AegisHorizon — System & Network Suite`).
- **Copy-Protection Policy:** Portable & Native single-file binaries are intentionally excluded from public GitHub releases (`publish_github.ps1` hard blocklist).

### Verification (SHA-256 & SBOM)
```powershell
Get-FileHash .\AegisHorizon_v1.0.0_Setup_x64.exe -Algorithm SHA256
```
Compare strictly against `SHA256SUMS.txt`. CycloneDX (`sbom.cdx.json`) and SPDX (`sbom.spdx.json`) SBOMs are attached. Zero UPX packing.

- **License:** Proprietary — All Rights Reserved (`LICENSE`) · Third-Party OSS Notices: `legal/THIRD_PARTY_NOTICES.md`
- **Publisher:** Tiktakticus ([`@chrisbinda99-a11y`](https://github.com/chrisbinda99-a11y)) · **See also:** [`Win11_NetMax_WireGuard_Pro`](https://github.com/chrisbinda99-a11y/Win11_NetMax_WireGuard_Pro)
