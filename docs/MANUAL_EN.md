# AegisHorizon — User Manual (English)

**Version:** 1.0.0 · **License:** Proprietary (All Rights Reserved, see `LICENSE`) · **Privacy:** 100% Offline-First / Zero Telemetry

## 1. Overview & Scientific Principles

AegisHorizon consolidates Windows privacy hardening, scientific PC maintenance, official browser enterprise policies, WireGuard® VPN coordination, and the local Event Horizon AI DNS Blackhole inside one unified command center.

Core "Do No Harm" invariants:
- Zero telemetry, zero cloud uploads, zero user accounts required.
- Zero destructive registry cleaners, zero SSD defragmentation, never disables Windows Defender, Windows Update, OCSP, or NTP.
- Zero HTTPS interception (no MITM, never installs root certificates).
- Every mutation is tracked by `UnifiedRecoveryCoordinator` and 100% reversible.

## 2. Views & Controls

### 2.1 Command Center
- **Overall Compliance Score:** Weighted transparent score across System Privacy (28%), Browser Guard (22%), Network/DNS (28%), and PC Doctor (22%).
- **Live Preview:** Opens the Transparency Inspector listing every registry/policy target and BSI/CIS/NIST reference before applying changes.
- **Apply Auto-Pilot:** Applies low-risk evidence-based controls atomically.
- **Cross-Domain Quick Controls:** WireGuard + Blackhole coupling, Reversible Game & Focus Mode, and the Single 24/7 Watchdog Agent.

### 2.2 System Privacy (AegisCare Engine)
- **Windows Edition Selector (`Win 11 Home` / `Pro` / `Enterprise`):** Automatically scopes controls to your OS edition.
- **Privacy Drift Guard:** Monitors policy changes after Windows cumulative updates.
- **Export Apply (.ps1):** Downloads a clean, human-auditable PowerShell script including `Checkpoint-Computer` restore point creation.

### 2.3 PC Doctor (Scientific Maintenance, Firmware Search & Anti-Brick Fix)
- Displays **Win32_ReliabilityStabilityMetrics**, battery health, and **S.M.A.R.T./NVMe** drive diagnostics.
- **Selectable Hardware, "Search Firmware" & "Safely Fix Selection" (Anti-Brick Guard):**
  - **Selectable Categories:** NVMe/SATA SSDs (`Get-PhysicalDisk` / `Get-StorageFirmwareInformation`), GPUs, Network Adapters (LAN/WLAN), PnP devices reporting `ConfigManagerErrorCode != 0`, and Mainboard / UEFI-BIOS (`Win32_BIOS`, strictly flagged as **High-Risk Firmware**). Critical kernel/security devices (such as TPM 2.0 / ACPI core) remain permanently locked.
  - **Search Firmware:** Reads local firmware/driver versions and checks verified official sources only (Windows Update / WHQL catalog, storage firmware slots, official OEM support portals — zero third-party scrapers).
  - **Safely Fix Selection (Anti-Brick Dialog):** Enforces AC power / battery checks (blocks high-risk operations on low battery without AC), surfaces BitLocker recovery-key warnings, creates a pre-change restore point / snapshot, allows safe automated driver/PnP resets, and strictly guards UEFI/BIOS & controller firmware against blind raw flashing.
- Enforces **TRIM-only** on SSDs and restricts HDD defragmentation to >10% fragmentation.
- Includes **DISM / SFC**, **WHQL Driver Audit**, **Game & Focus Mode**, and the **NIST SP 800-88 Rev. 2 Sanitization Advisor**.

### 2.4 Browser Guard (All-Browser Hardening & Zero-RAM Browser-Shield)
- Applies update-safe vendor Enterprise Policies to Chrome, Edge, Firefox (`distribution/policies.json`), Brave, Vivaldi, and Opera — including `RemoteDebuggingAllowed = 0`, `ApplicationBoundEncryptionEnabled = 1`, Site Isolation, and memory-saver flags.
- **Tor Browser** is detected and permanently locked as *Untouched* to preserve fingerprint uniformity.

### 2.4b Native .NET 8 WPF Edition (`/native-wpf/`)
- Runs completely browser-free (0% WebView2 / 0% Electron) with minimal RAM footprint, native Windows system tray (`NotifyIcon`), single-instance mutex, JSON snapshot rollback, and `--minimized` autostart support.

### 2.5 Event Horizon AI DNS Blackhole
- **Live 2D Canvas Visualizer** + **Local Domain Inspector** running exact Shannon Entropy $H(X)$, bigram anomaly scoring, CNAME-cloaking detection, and Zero-Breakage whitelisting in `< 2 ms` locally.

### 2.6 VPN & Firewall
- WireGuard® tunnel coupling (zero hardcoded private keys), WFP Emergency Kill-Switch with local RFC1918 split-LAN exceptions (`fritz.box`, printers, NAS), CIS network hardening (LLMNR/NetBIOS/WPAD disabled), and strictly defensive local diagnostics (§ 202a–c StGB).

### 2.7 Rollback Center & Fusion Matrix
- Full transaction audit log with single-transaction **Undo** and **1-Click Full Rollback**.
- Export `recovery_snapshot.json`, `AegisHorizon_Apply.ps1`, and `AegisHorizon_Full_Rollback.ps1`.

## 3. Keyboard Shortcuts & Uninstall
- `Alt + H`: Open/close the offline Help, Manual, Privacy & Legal dialog.
- `Esc`: Close modal dialogs.
- Uninstalling via Windows *Apps & Features* automatically executes DNS and policy rollback.

## 4. Windows Build Troubleshooting (Path Special Characters & Node.js v26 `allowScripts`)
- **Folders containing `&`, `^`, `%`, `!`, or parentheses:** `build-exe\build_exe.ps1` automatically detects `cmd.exe`-unsafe characters in the repository path, creates a temporary NTFS junction under `%TEMP%`, and invokes `tsc`, `tsx`, and `vite` directly via `node` (bypassing `.cmd` shims). Renaming the folder to a plain name such as `aegishorizon-suite` is still recommended.
- **`esbuild` blocked by `npm warn install-scripts` (`allowScripts`):** On Node.js v26+ / modern npm, `build_exe.ps1` probes `esbuild` right after `npm install`. Approve it once via `npm install-scripts approve esbuild && npm rebuild esbuild`, or run `build-exe\BUILD_EXE.bat -ApproveEsbuild`.
