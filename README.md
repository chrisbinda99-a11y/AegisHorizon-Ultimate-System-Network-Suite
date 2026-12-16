# AegisHorizon — Ultimate System & Network Suite

![Version](https://img.shields.io/badge/Version-1.0.0-0284C7?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64%20%7C%20WebView2-0F172A?style=flat-square)
![License](https://img.shields.io/badge/License-Proprietary%20(All%20Rights%20Reserved)-1E293B?style=flat-square)
![Telemetry](https://img.shields.io/badge/Telemetry-0%25%20Zero--Telemetry-16A34A?style=flat-square)
![Rollback](https://img.shields.io/badge/Rollback-100%25%20Reversible-0284C7?style=flat-square)

**Evidenzbasierte System- & Netzwerk-Kommandozentrale für Windows 10/11: BSI/CIS Datenschutz, wissenschaftlicher PC-Doktor, All-Browser-Enterprise-Härtung (Tor unverändert), WireGuard®-Koordination & lokales Event Horizon AI DNS-Blackhole mit 1-Klick-Rollback.**

> **English Manual:** [docs/MANUAL_EN.md](docs/MANUAL_EN.md) · **Deutsches Handbuch:** [docs/MANUAL_DE.md](docs/MANUAL_DE.md) · **Datenschutz:** [legal/PRIVACY.md](legal/PRIVACY.md) · **Sicherheit:** [legal/SECURITY.md](legal/SECURITY.md)

---

## Was ist AegisHorizon?

**AegisHorizon — Ultimate System & Network Suite** vereint die Stärken spezialisierter Windows-Datenschutz-, Wartungs-, Browser- und Netzwerk-Werkzeuge in **einer einzigen, konfliktfreien, 100 % offline-fähigen Kommandozentrale**. Statt konkurrierender Hintergrunddienste, Port-53-Kollisionen oder gefährlicher „Snake-Oil“-Tweaks (wie Registry-Cleaner oder SSD-Defragmentierung) setzt AegisHorizon konsequent auf evidenzbasierte Standards (**BSI SiSyPHuS**, **CIS Benchmark Level 1**, **Microsoft Learn**, **NIST SP 800-88 Rev. 2**) und einen atomaren Transaktions- & Rollback-Kern.

Die Anwendung steht in zwei perfekt aufeinander abgestimmten Windows-Varianten bereit:
1. **100 % Native .NET 8 WPF Desktop-App (`/native-wpf/`):** Läuft vollständig nativ ohne WebView2, ohne Electron und ohne NuGet-Abhängigkeiten — inkl. echtem Windows-Tasksymbol (`NotifyIcon`), Single-Instance-Mutex und minimalem Eigen-RAM (`AegisHorizon_v1.0.0_NativeWPF_x64.exe`).
2. **Command Center Web-/WebView2-Suite (`/src/` + `/build-exe/`):** Moderne zweisprachige Oberfläche (React 19 + TypeScript + Tailwind CSS 4) als Web-Suite sowie als eigenständige `Portable_x64.exe` und `Setup_x64.exe` für Windows 10/11.

---

## Architektur & Konfliktauflösung

```mermaid
flowchart TB
    UI[AegisHorizon Command Center UI\nDark & Light Mode · DE & EN] --> Core[Core Engine & Auto-Pilot]
    Core --> Recovery[UnifiedRecoveryCoordinator\nrecovery_snapshot.json · 1-Click Rollback]
    Core --> DNS[NetworkDnsCoordinator\nSingle Port-53 Arbiter · 0 Leaks]
    Core --> Watchdog[Single 24/7 Watchdog Agent]

    Core --> Privacy[System Privacy\nBSI SiSyPHuS / CIS Level 1]
    Core --> PcDoctor[Scientific PC Doctor\nS.M.A.R.T. · TRIM Only · DISM/SFC · NIST 800-88]
    Core --> Browsers[Browser Guard\nEnterprise Policies · Tor Untouched]
    DNS --> Blackhole[Event Horizon AI DNS-Blackhole\nShannon Entropy + N-Gram < 2 ms]
    DNS --> VPN[WireGuard® & WFP Kill-Switch\nRFC1918 Split-LAN · CIS Net Hardening]
```

---

## Funktionen im Detail

### 1. Command Center & 1-Klick „Wissenschaftlicher Gesamt-Auto-Pilot“
- **Transparenter Gesamt-Score** über System-Datenschutz, Browser-Härtung, Netzwerk/DNS und PC-Doktor.
- **Live-Vorschau & Transparenz-Inspektor:** Zeigt vor jeder Ausführung exakt den Ziel-Registry-/Policy-Pfad und die jeweilige BSI/CIS/NIST-Quelle an.
- **Schnellschalter:** WireGuard-Blackhole-Kopplung, reversibler Game- & Fokus-Modus sowie zentraler 24/7-Watchdog.

### 2. System-Datenschutz (`AegisCare Engine`, `rules/privacy_os.json`)
- **Editionsbewusste Steuerung** für **Windows 11 Home, Pro und Enterprise** (`AllowTelemetry` 0 vs. 1, Werbe-ID, Windows AI Recall sperren, Startmenü-Bing-Suche aus, App-Hintergrundberechtigungen, Cloud-Zwischenablage aus).
- **Windows-Update Datenschutz-Drift-Schutz** erkennt zurückgesetzte Richtlinien nach Patchdays.
- **PowerShell-Export (`Apply-Skript .ps1`):** Erzeugt sofort prüfbare, saubere Windows-Skripte inkl. `Checkpoint-Computer`-Wiederherstellungspunkt.

### 3. Wissenschaftlicher PC-Doktor (`rules/pc_doctor.json`)
- Überwacht **Windows-Zuverlässigkeitsindex** (`Win32_ReliabilityStabilityMetrics`), WHEA/BSOD-Ereignisse, **S.M.A.R.T./NVMe-Verschleiß** und Akku-Zustand.
- **Auswählbare Hardware- & Firmware-Suche mit Anti-Brick-Schutzschild:** Prüft gezielt per Checkbox wählbare Komponenten (**NVMe/SATA SSDs**, **Grafikkarten (GPU)**, **Netzwerkadapter (LAN/WLAN)**, **PnP-Geräte mit `ConfigManagerErrorCode != 0`** sowie **Mainboard / UEFI-BIOS** als streng markierte Hochrisiko-Kategorie; kritische Kerngeräte wie TPM bleiben gesperrt) über offizielle Quellen (**Microsoft Update / WHQL**, `Get-StorageFirmwareInformation`, verifizierte OEM-Supportseiten).
- **Anti-Brick-Ablauf („Auswahl sicher fixen“):** Erzwingt vor jedem Eingriff eine **Netzteil-/Akku-Prüfung**, BitLocker-Wiederherstellungsschlüssel-Warnung und ein **Rollback-Backup** (`Checkpoint-Computer` / Snapshot). Sichere Treiber-/PnP-Fixes werden direkt protokolliert ausgeführt; UEFI/BIOS- und Controller-Firmware werden **niemals blind roh geflasht**, sondern sicher über den offiziellen Windows-Update-UEFI- oder Hersteller-Pfad geführt.
- **Kein SSD-Defrag & kein Registry-Cleaner:** Führt auf SSDs ausschließlich `TRIM` (`Optimize-Volume -ReTrim`) aus; HDD-Defragmentierung erst ab > 10 % Fragmentierung.
- **DISM / SFC & WHQL-Treiberprüfung** über offizielle Windows-APIs.
- **Reversibler Game- & Fokus-Modus** + **NIST SP 800-88 Rev. 2 Datenlösch-Assistent** (HDD 1-Pass+Verify vs. SSD Cryptographic Erase / BitLocker-Hinweis).

### 4. All-Browser-Hardening & Zero-RAM Browser-Shield (`rules/browser_policies.json`)
- Update-sichere Härtung über offizielle **Enterprise-Policies** für **Google Chrome, Microsoft Edge, Mozilla Firefox (`distribution/policies.json`), Brave, Vivaldi und Opera** — inkl. Anti-Infostealer-Sperre (`RemoteDebuggingAllowed = 0`, `ApplicationBoundEncryptionEnabled = 1`), Site-Isolation, RAM-Spar-Policies (`HighEfficiencyModeEnabled`, `SleepingTabsEnabled`, `browser.tabs.unloadOnLowMemory`), WebRTC-IP-Leak-Schutz und DoH-Delegation an Event Horizon.
- **Tor Browser Schutz:** Tor Browser wird erkannt und zum Erhalt seines einheitlichen Fingerprints strikt unverändert gelassen.

### 5. Event Horizon AI DNS-Blackhole (`src/core/entropyAi.ts`, `rules/zero_breakage_whitelist.json`)
- **Interaktive 2D-Event-Horizon-Visualisierung** + **Live-Domain-Inspektor**.
- **100 % lokale KI (< 2 ms Latenz, null Cloud-Upload):** Berechnet exakte **Shannon-Entropie** $H(X) = -\sum p(x_i)\log_2 p(x_i)$, Bigramm-/Vokal-Anomalien (DGA-Erkennung), CNAME-Cloaking und Tracker-Signaturen und versenkt Treffer lokal auf `0.0.0.0 / ::`.
- **Zero-Breakage Whitelist:** Schützt `fritz.box`, `.local`, `192.168.*`, NTP (`time.windows.com`), OCSP (`ocsp.digicert.com`) und Windows Update.

### 6. WireGuard® VPN, WFP-Kill-Switch & Defensive Diagnose
- **WireGuard®-Tunnel-Koordination** ohne hartcodierte Schlüssel oder Endpunkte.
- **WFP-Notfall-Kill-Switch** mit **Split-LAN-Ausnahme** für Drucker/NAS/Router (`192.168.0.0/16`).
- **CIS Netzwerk-Härtung** (LLMNR, NetBIOS, WPAD deaktivieren) + **defensive Lokal-Diagnose** (MTU 1420, DNS-Leak-Check, streng auf eigenen Host begrenzt nach § 202a–c StGB).

### 7. UnifiedRecoveryCoordinator & In-App Hilfe-/Rechtsdialog
- Vollständige **Transaktions-Historie** mit einzelnem Undo und **1-Klick-Gesamt-Rollback**.
- Export von `recovery_snapshot.json` und `AegisHorizon_Full_Rollback.ps1`.
- **In-App Hilfe, Handbuch, Datenschutz & Lizenzen** (Tastenkürzel `Alt + H`), **Dark & Light Mode** sowie **DE / EN Sprachumschaltung**.

---

## Bedienung & Schnellstart

1. **Erster Start:** Öffne AegisHorizon (als Windows-App oder Web-App). Die Oberfläche startet lokal im Command Center ohne Konto, ohne Login und ohne Telemetrie.
2. **Wissenschaftlicher Auto-Pilot:** Klicke im Command Center auf **„Live-Vorschau“**, prüfe alle aufgelisteten Registry-/Policy-Pfade und klicke auf **„Auto-Pilot anwenden“**.
3. **Event Horizon DNS testen:** Wechsle zu **„Event Horizon DNS“**, gib z. B. `x9k2m8q7p4z1.top`, `metrics.shop-example.de` oder `fritz.box` ein und prüfe Entropie, N-Gramm-Wert und Urteil in Echtzeit.
4. **Windows-Skripte anwenden & zurückrollen:** Exportiere unter **„Fusions-Matrix“** oder **„Rollback-Center“** `AegisHorizon_Apply.ps1` (Ausführung als Administrator auf Windows 10/11) sowie `AegisHorizon_Full_Rollback.ps1` zur sofortigen Wiederherstellung.

### Tastenkürzel
- `Alt + H`: In-App Hilfe-, Handbuch-, Datenschutz- & Lizenz-Dialog öffnen/schließen
- `Esc`: Aktiven Dialog schließen

---

## Systemvoraussetzungen

- **Betriebssystem:** Windows 10 (21H2+) oder Windows 11 (22H2/23H2/24H2), 64-Bit (`x64`)
- **Laufzeitumgebung (Windows EXE):** Microsoft Edge WebView2 Runtime (auf Windows 11 vorinstalliert)
- **Arbeitsspeicher / Speicher:** min. 256 MB RAM frei, ca. 65 MB Speicherplatz (Portable/Setup)
- **Rechte:** Standard-Benutzer (`asInvoker`) für Analyse/UI; Administratorrechte (UAC) nur beim Ausführen exportierter Windows-Apply-/Rollback-Skripte

---

## Installation, Download & 1-Klick-EXE-Build

### Fertige Windows-Pakete & Vertriebskanäle
- **Setup-Installer (Offizieller Vertrieb / Microsoft Store Win32):** `AegisHorizon_v1.0.0_Setup_x64.exe` (DE/EN, Silent-Flags: `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-`, Uninstaller führt automatischen DNS-/WFP-Rollback aus).
- **Geschützte Portable- & Native-WPF-Builds (nicht auf GitHub veröffentlicht):** `AegisHorizon_v1.0.0_Portable_x64.exe` (inkl. `--extract-only [Zielordner]` & `--minimized`) sowie `AegisHorizon_v1.0.0_NativeWPF_x64.exe` werden aus Kopierschutzgründen **strikt von öffentlichen GitHub-Releases ausgeschlossen** und ausschließlich lokal bzw. über offizielle Store-/Setup-Kanäle vertrieben.
- **Build-Kanäle (`AEGIS_BUILD_CHANNEL`):** Standardmäßig baut die Pipeline im **`public`**-Kanal (ohne interne Publish-UI, ohne `.map`-Source-Maps, ohne `.pdb`-Debug-Symbole). Nur lokal mit `AEGIS_BUILD_CHANNEL=internal-dev` werden Maintainer-Publish-Werkzeuge eingebunden.

### Selbst kompilieren & Upload-Paket bauen (1-Klick-Master-Build unter Windows)
- **Kompletter 1-Klick-Master-Build (alle EXEs + `--extract-only`-Check + SHA-256 + Store-Logos + `dist/upload-ready/` + `-StrictRelease`):**
```bat
1-CLICK_BUILD_ALL.bat
```
- **Einzel-Builds:** `build-exe\BUILD_EXE.bat` (WebView2 + Inno Setup 6, Standard `public`) · `native-wpf\BUILD_NATIVE_EXE.bat` (100 % Native WPF, Standard `public`) · `release\publish\PUBLISH_ALL_DRYRUN.bat` (lokaler Maintainer Dry-Run).
Alle Build-Skripte prüfen die benötigten SDKs automatisch, verzichten strikt auf UPX/Obfuskation, betten vollständige PE-Metadaten + Multi-Size-Icons ein und erzeugen `dist/SHA256SUMS.txt` sowie CycloneDX 1.5 & SPDX 2.3 SBOMs.

### Entwicklung & Unit-Tests
```bash
npm install
npx --yes tsx --test src/core/suite.test.ts
npm run build
```

---

## Datenschutz, Sicherheit & SHA-256-Verifizierung

- **Null-Telemetrie-Garantie:** Keine Analyse-Tracker, keine Absturzberichte, kein Cloud-Upload der KI-Analyse. Details in [legal/PRIVACY.md](legal/PRIVACY.md).
- **Hash-Verifizierung (PowerShell):**
```powershell
Get-FileHash .\dist\AegisHorizon_v1.0.0_Setup_x64.exe -Algorithm SHA256
Get-Content .\dist\SHA256SUMS.txt
```

---

## Häufige Fragen (FAQ & Fehlerbehebung)

1. **Windows SmartScreen zeigt beim Start eine Warnung an:** Neue, noch nicht hochfrequentierte Binaries lösen SmartScreen aus, bis Reputation oder Code-Signing aufgebaut ist. Prüfe die `SHA256SUMS.txt` oder beziehe signierte Builds über den Microsoft Store / Azure Trusted Signing (Anleitung in `release/UPLOAD_SAFETY_CHECKLIST.md`).
2. **Warum bleibt Tor Browser unverändert?** Jede abweichende Browser-Policy macht den Tor-Browser-Fingerprint einzigartig und schwächt die Anonymität. AegisHorizon schützt Tor Browser daher explizit vor Änderungen.
3. **Warum gibt es keinen Registry-Cleaner oder SSD-Defragmentierer?** Beide Methoden gelten nach aktuellem Stand der Technik (Microsoft Learn / BSI) als wirkungslos bis schädlich. AegisHorizon nutzt stattdessen DISM/SFC, WHQL-Audits und reines SSD-TRIM.
4. **Wie stelle ich den Ursprungszustand wieder her?** Klicke im **Rollback-Center** auf **„1-Klick Gesamt-Rollback“** oder führe `AegisHorizon_Full_Rollback.ps1` als Administrator aus. Bei Deinstallation über das Setup wird der Reset automatisch ausgelöst.
5. **Windows-Build bricht in Ordnern mit `&` oder Klammern ab:** `cmd.exe` zerlegt ungeschützte `.cmd`-Pfade am `&`-Zeichen (z. B. `...-system-&-network-suite(6)`). `build_exe.ps1` erkennt Sonderzeichen (`&`, `^`, `%`, `!`, `()`) automatisch, nutzt eine saubere temporäre NTFS-Junction und ruft `tsc`/`tsx`/`vite` direkt über `node` auf. Für maximale Kompatibilität empfiehlt sich dennoch ein einfacher Ordnername ohne Sonderzeichen (z. B. `C:\Dev\aegishorizon-suite`).
6. **`npm warn install-scripts` / `esbuild` unter Node.js v26+:** Moderne npm-Versionen blockieren Postinstall-Skripte (`allowScripts`), wodurch die `esbuild`-Binary fehlen kann. `build_exe.ps1` prüft `esbuild` direkt nach `npm install`. Zur Freigabe einmalig `npm install-scripts approve esbuild && npm rebuild esbuild` ausführen oder den Build direkt mit `build-exe\BUILD_EXE.bat -ApproveEsbuild` starten.

---

## Lizenz, Support & Verwandte Projekte

- **Publisher / Maintainer:** **Tiktakticus** ([`@chrisbinda99-a11y`](https://github.com/chrisbinda99-a11y))
- **Issues & Support:** [GitHub Issues](https://github.com/chrisbinda99-a11y/AegisHorizon/issues) · **Security Advisories:** [Private Vulnerability Reporting](https://github.com/chrisbinda99-a11y/AegisHorizon/security/advisories/new) · **Kontakt:** `chrisbinda99-a11y@users.noreply.github.com`
- **Siehe auch (Ökosystem):** [`Win11_NetMax_WireGuard_Pro`](https://github.com/chrisbinda99-a11y/Win11_NetMax_WireGuard_Pro)
- **Lizenz & Compliance:** Proprietäre Software (**All Rights Reserved**, siehe [LICENSE](LICENSE)). Unbefugtes Kopieren, Re-Hosting oder Weiterverbreiten ist untersagt. Siehe [legal/EULA_AND_DISCLAIMER_DE_EN.md](legal/EULA_AND_DISCLAIMER_DE_EN.md), [legal/PRIVACY.md](legal/PRIVACY.md), [legal/SECURITY.md](legal/SECURITY.md), [legal/THIRD_PARTY_NOTICES.md](legal/THIRD_PARTY_NOTICES.md) und [CHANGELOG.md](CHANGELOG.md).
