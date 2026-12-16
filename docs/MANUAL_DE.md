# AegisHorizon — Benutzerhandbuch (Deutsch)

**Version:** 1.0.0 · **Lizenz:** Proprietary (All Rights Reserved, siehe `LICENSE`) · **Datenschutz:** 100 % Offline-First / Null-Telemetrie

## 1. Übersicht & Sicherheitsphilosophie

AegisHorizon vereint System-Datenschutz, wissenschaftliche PC-Wartung, Browser-Enterprise-Hardening, WireGuard®-Koordination und lokales Event Horizon AI DNS-Blackholing in einer einzigen Oberfläche.

Grundprinzipien („Do No Harm“):
- Keine Telemetrie, kein Cloud-Upload, keine Nutzerkonten.
- Keine destruktiven Registry-Cleaner, keine SSD-Defragmentierung, kein Abschalten von Windows Defender, Windows Update, OCSP oder NTP.
- Keine HTTPS-Aufbrechung (Zero-MITM, keine Installation fremder Root-Zertifikate).
- Jede Änderung ist über den `UnifiedRecoveryCoordinator` vollständig reversibel.

## 2. Alle Ansichten & Bedienelemente im Detail

### 2.1 Command Center (Übersicht)
- **Gesamt-Compliance-Score:** Gewichteter Index aus System-Datenschutz (28 %), Browser-Härtung (22 %), Netzwerk/DNS (28 %) und PC-Doktor (22 %).
- **Live-Vorschau:** Öffnet den Transparenz-Inspektor mit jedem geplanten Registry-/Policy-Pfad und Norm-Nachweis (BSI/CIS/NIST).
- **Auto-Pilot anwenden:** Aktiviert risikoarme Standards in einer atomaren Transaktion.
- **Cross-Domain-Schnellschalter:**
  - *WireGuard Tunnel + Blackhole-Kopplung*
  - *Reversibler Game- & Fokus-Modus*
  - *Einziger 24/7-Watchdog-Agent*

### 2.2 System-Datenschutz (AegisCare Engine)
- **Editions-Umschalter (`Win 11 Home` / `Pro` / `Enterprise`):** Passt anwendbare Regeln automatisch an die OS-Edition an (z. B. `PRIV-005` nur für Pro/Enterprise; `AllowTelemetry` 0 auf Enterprise, 1 auf Home/Pro).
- **Drift-Schutz:** Erkennt, wenn Windows-Updates Datenschutz-Richtlinien zurücksetzen.
- **Apply-Skript (.ps1):** Exportiert ein direkt prüfbares PowerShell-Skript mit `Checkpoint-Computer`-Wiederherstellungspunkt.

### 2.3 PC-Doktor (Wissenschaftliche Wartung, Firmware-Suche & Anti-Brick-Fix)
- **Zuverlässigkeitsindex (`Win32_ReliabilityStabilityMetrics`) & Akku-Gesundheit.**
- **Hardware-Auswahl, „Firmware suchen“ & „Auswahl sicher fixen“:**
  - **Auswählbare Kategorien:** NVMe/SATA SSDs (`Get-PhysicalDisk` / `Get-StorageFirmwareInformation`), Grafikkarten (GPU), Netzwerkadapter (LAN/WLAN), erkannte PnP-Geräte mit `ConfigManagerErrorCode != 0` sowie Mainboard / UEFI-BIOS (`Win32_BIOS`, als **Hochrisiko-Firmware** markiert). Kritische Kerngeräte (z. B. TPM 2.0 / ACPI-Systemkern) sind dauerhaft mit Schutzsperre versehen.
  - **„Firmware suchen“:** Liest lokale Firmware-/Treiberstände aus und prüft ausschließlich offizielle Quellen (Windows Update / WHQL-Katalog, `Get-StorageFirmwareInformation`, verifizierte OEM-Portale — keine Drittanbieter-Scraper).
  - **„Auswahl sicher fixen“ (Anti-Brick-Schutzschild):** Prüft zwingend Netzteil-Anschluss / Akkustand (Blockade bei niedrigem Akku ohne Netzteil), warnt bei aktivem BitLocker, legt vorab einen Wiederherstellungspunkt / Snapshot an und trennt zwischen automatisierten Treiber-/PnP-Resets und geführtem UEFI/Controller-Schutz (niemals blindes Roh-Flashen!).
- **S.M.A.R.T./NVMe-Tabelle:** Bietet für SSDs ausschließlich **TRIM ausführen** an. Magnet-HDDs werden erst ab > 10 % Fragmentierung zur Defragmentierung markiert.
- **DISM / SFC & WHQL-Audit:** Prüft Systemdateien und Treibersignaturen über offizielle Microsoft-Schnittstellen.
- **NIST SP 800-88 Rev. 2 Datenlösch-Assistent:** Erläutert für SSDs den Verzicht auf schädliches Überschreiben zugunsten von BitLocker Cryptographic Erase / NVMe Sanitize und für HDDs 1-Pass-Clear + Verifizierung.

### 2.4 Browser-Härtung (All-Browser-Hardening & Zero-RAM Browser-Shield)
- Unterstützt Chrome, Edge, Firefox, Brave, Vivaldi und Opera über offizielle Enterprise-Policies (`HKLM\SOFTWARE\Policies\...` bzw. `distribution\policies.json`) — inkl. `RemoteDebuggingAllowed = 0`, `ApplicationBoundEncryptionEnabled = 1`, Site-Isolation und RAM-Spar-Policies.
- **Tor Browser** ist dauerhaft als *Gesperrt (Unverändert)* markiert, um seinen einheitlichen Anonymitäts-Fingerprint zu bewahren.

### 2.4b Native .NET 8 WPF Desktop-Variante (`/native-wpf/`)
- Läuft komplett ohne Browser/WebView2 mit minimalem Eigen-RAM und nativem Windows-Tasksymbol (`NotifyIcon`), Single-Instance-Mutex, JSON-Snapshot-Rollback und Autostart-Option `--minimized`.

### 2.5 Event Horizon AI DNS-Blackhole
- **Live-Visualisierung (2D Canvas):** Zeigt eingehende Queries; Tracker/CNAME-Cloaks/DGA-Domains werden in den Kern (`0.0.0.0`) versenkt, erlaubte Queries laufen verschlüsselt über DoH/WireGuard.
- **Live-Domain-Inspektor:** Gib eine beliebige Domain ein (z. B. `x9k2m8q7p4z1.top`). Die lokale Engine berechnet Shannon-Entropie $H(X)$, Bigramm-Anomalie und Ziffernanteil in unter 2 ms.
- **Zero-Breakage Whitelist:** Füge eigene lokale Hosts (z. B. `nas.local`) hinzu oder entferne Einträge jederzeit.

### 2.6 VPN & Firewall
- **WireGuard®-Tunnel-Schalter**, **WFP-Notfall-Kill-Switch**, **Split-LAN-Ausnahme (RFC1918 & fritz.box)**, **IPv6-Leak-Schutz** sowie **CIS Netzwerk-Härtung** (LLMNR, NetBIOS, WPAD aus).
- **Defensive Lokal-Diagnose:** Prüft MTU (1420), lokale Resolver-Latenz und DNS-Leak-Freiheit ausschließlich auf dem eigenen Gerät (§ 202a–c StGB).

### 2.7 Rollback-Center & Fusions-Matrix
- Listet jede durchgeführte Transaktion mit Zeitstempel, Pfad und individuellem **Rückgängig**-Button auf.
- **1-Klick Gesamt-Rollback** stellt die Ausgangs-Baseline sofort wieder her.
- Exportiert `recovery_snapshot.json`, `AegisHorizon_Apply.ps1` und `AegisHorizon_Full_Rollback.ps1`.

## 3. Praxis-Workflows

1. **Neuen Windows-11-PC sicher einrichten:** Edition wählen → Command Center → *Live-Vorschau* prüfen → *Auto-Pilot anwenden* → `AegisHorizon_Apply.ps1` exportieren und als Administrator ausführen.
2. **Verdächtige Domain lokal prüfen:** Tab *Event Horizon DNS* → Domain eingeben → *Analysieren* → Entropie & Begründung ablesen; bei Fehlalarm direkt in die Whitelist übernehmen.
3. **Gaming ohne Hintergrund-Ruckler:** Im Command Center oder PC-Doktor *Game- & Fokus-Modus* starten; nach dem Spielen per Klick vollständig zurücksetzen.
4. **Vollständige Deinstallation / Rückbau:** *Rollback-Center* → `AegisHorizon_Full_Rollback.ps1` ausführen oder AegisHorizon über *Windows Apps & Features* deinstallieren (der Uninstaller führt den Netzwerk-/DNS-Reset automatisch durch).

## 4. Tastenkürzel & Hilfe

- `Alt + H`: Öffnet das Offline-Handbuch, die DSGVO-/EU-AI-Act-Datenschutzerklärung, EULA und Drittanbieter-Lizenzen.
- `Esc`: Schließt geöffnete Dialoge.

## 5. Windows-Build-Hinweise (Pfad-Sonderzeichen & Node.js v26 `allowScripts`)

- **Pfad mit `&`, `^`, `%`, `!` oder Klammern:** `build-exe\build_exe.ps1` erkennt `cmd.exe`-kritische Zeichen im Projektpfad automatisch, erstellt für den Build eine temporäre NTFS-Junction unter `%TEMP%` und ruft TypeScript (`tsc`), `tsx` und `vite` direkt über `node` (ohne `.cmd`-Shims) auf. Empfehlung: Projektordner ohne Sonderzeichen benennen (z. B. `aegishorizon-suite`).
- **`esbuild` / `npm warn install-scripts`:** Blockiert modernes npm (Node.js v26+) das Postinstall-Skript von `esbuild`, meldet `build_exe.ps1` dies sofort vor dem Vite-Build. Behebung über `npm install-scripts approve esbuild && npm rebuild esbuild` oder direkt via `build-exe\BUILD_EXE.bat -ApproveEsbuild`.
