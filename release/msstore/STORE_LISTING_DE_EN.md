# Microsoft Store Listing & Submission Guide (Win32 External Installer & MSIX) — DE & EN

## 1. Microsoft Partner Center — Win32 External Installer (Empfohlen für schnellen Upload)
- **Installer URL:** `https://github.com/chrisbinda99-a11y/AegisHorizon/releases/download/v1.0.0/AegisHorizon_v1.0.0_Setup_x64.exe`
- **Publisher:** Tiktakticus (`@chrisbinda99-a11y`)
- **Installer Type:** Inno Setup 6 (`x64`)
- **Silent Install Switch:** `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-`
- **Silent Uninstall Switch:** `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`
- **Architecture:** x64 (Windows 10 21H2 / Build 19041+ & Windows 11)
- **Privacy Policy URL (Pflichtfeld):** `https://github.com/chrisbinda99-a11y/AegisHorizon/blob/main/legal/PRIVACY.md`
- **Support / Website URL:** `https://github.com/chrisbinda99-a11y/AegisHorizon/issues`
- **License:** Proprietary (All Rights Reserved — `LICENSE`; Third-Party Notices: `legal/THIRD_PARTY_NOTICES.md`)
- **IARC Age Rating:** USK 0 / PEGI 3 / ESRB Everyone (Reines lokales System- & Netzwerk-Utility; kein Chat, keine In-App-Käufe, keine Werbung, keine Datenerhebung)
- **Privacy Declaration:** 0 % Telemetrie, 0 externe HTTP-Anfragen beim Start, keine Weitergabe an Dritte (`legal/PRIVACY.md`).

## 2. MSIX-Pfad & WACK-Checkliste (Windows App Certification Kit)
Das Skript `release/sync_release_manifests.ps1` erzeugt automatisch alle Pflicht-Logos unter `dist/upload-ready/msstore/Assets/` und baut bei installiertem Windows SDK (`makeappx.exe`) direkt `dist/AegisHorizon_v1.0.0_x64.msix`:
- `Assets\Square44x44Logo.png` (44 × 44 px)
- `Assets\StoreLogo.png` (50 × 50 px)
- `Assets\Square150x150Logo.png` (150 × 150 px)
- `Assets\Wide310x150Logo.png` (310 × 150 px)
- **WACK-Dateisystem-Konformität:** 0 Schreibzugriffe in `C:\Program Files`; alle Nutzerdaten, entpackte UI-Dateien, WebView2-Daten und `crash.log` liegen strikt in `%LOCALAPPDATA%\AegisHorizon\`.
- **Store-Publisher-CN:** Vor einem direkten MSIX-Store-Upload die `Publisher="CN=..."`-Zeile in `AppxManifest.xml` exakt auf die eigene Partner-Center-Publisher-ID setzen.

---

## Deutsch (de-DE)
- **Store-Titel:** AegisHorizon — System & Network Suite
- **Kurzbeschreibung (443 Zeichen):** AegisHorizon vereint Windows-Datenschutz (BSI SiSyPHuS & CIS Level 1), wissenschaftliche PC-Wartung (S.M.A.R.T., nur SSD-TRIM, DISM/SFC, WHQL, Game-Modus, NIST SP 800-88 Rev. 2), offizielle Browser-Enterprise-Policies für Chrome/Edge/Firefox/Brave (Tor bleibt unverändert), WireGuard®-Koordination, WFP-Kill-Switch und das 100 % lokale Event Horizon AI DNS-Blackhole (Shannon-Entropie < 2 ms) unter einem gemeinsamen 1-Klick-Rollback-Kern.
- **Suchbegriffe (7):** `Datenschutz`, `DNS Blackhole`, `PC Doktor`, `BSI SiSyPHuS`, `Browser Härtung`, `WireGuard`, `Zero Telemetry`
- **Feature-Stichpunkte:**
  - 1-Klick „Wissenschaftlicher Gesamt-Auto-Pilot“ mit Live-Vorschau & Transparenz-Inspektor
  - Editionsbewusster BSI/CIS Datenschutz für Windows 11 Home, Pro & Enterprise
  - Wissenschaftlicher PC-Doktor: Nur SSD-TRIM, S.M.A.R.T./NVMe, DISM/SFC, WHQL & NIST 800-88
  - Auswählbare Hardware- & Firmware-Suche (WHQL/OEM) mit Anti-Brick-Stromschutz & Backup
  - All-Browser-Enterprise-Policies für Chrome, Edge, Firefox & Brave (Tor Browser strikt unverändert)
  - 100 % lokales Event Horizon AI DNS-Blackhole (Shannon-Entropie < 2 ms, null Cloud-Upload)
  - Minimierter Taskleisten-Hintergrundbetrieb, atomares 1-Klick-Rollback & DNS-Reset bei Deinstallation

## English (en-US)
- **Store Title:** AegisHorizon — System & Network Suite
- **Short Description (435 chars):** AegisHorizon unifies Windows privacy (BSI SiSyPHuS & CIS Level 1), scientific PC maintenance (S.M.A.R.T., TRIM-only SSDs, DISM/SFC, WHQL, Game Mode, NIST SP 800-88 Rev. 2), official browser enterprise policies for Chrome/Edge/Firefox/Brave (Tor strictly untouched), WireGuard® coordination, WFP kill-switch, and the 100% local Event Horizon AI DNS Blackhole (Shannon entropy < 2 ms) under one unified atomic 1-click rollback kernel.
- **Search Keywords (7):** `Privacy`, `DNS Blackhole`, `PC Doctor`, `CIS Benchmark`, `Browser Hardening`, `WireGuard`, `Zero Telemetry`
- **Feature Bullets:**
  - 1-Click Scientific Overall Auto-Pilot with Live Preview and Transparency Inspector
  - Edition-aware BSI SiSyPHuS & CIS Level 1 controls for Windows 11 Home, Pro, and Enterprise
  - Scientific PC Doctor: TRIM-only SSD care, S.M.A.R.T./NVMe, DISM/SFC, WHQL & NIST SP 800-88
  - Selectable Hardware & Official Firmware Audit (WHQL/OEM) with Anti-Brick power & backup guard
  - Official Browser Enterprise Policies for Chrome, Edge, Firefox & Brave (Tor Browser untouched)
  - 100% Local Event Horizon AI DNS Blackhole (< 2 ms Shannon entropy, zero cloud upload)
  - Minimized taskbar background mode, atomic 1-Click Rollback & guaranteed DNS reset on uninstall
