# Datenschutzerklärung / Privacy Policy (DSGVO, TDDDG & EU AI Act)

**Software:** AegisHorizon — Ultimate System & Network Suite (v1.0.0)  
**Verantwortlicher / Ansprechpartner:** Tiktakticus (GitHub: [@chrisbinda99-a11y](https://github.com/chrisbinda99-a11y/AegisHorizon)) · `chrisbinda99-a11y@users.noreply.github.com` · [GitHub Issues](https://github.com/chrisbinda99-a11y/AegisHorizon/issues)

---

## 1. Null-Telemetrie-Garantie (Zero-Telemetry / 100 % Offline-First)
AegisHorizon erhebt, speichert und überträgt **keinerlei personenbezogene Nutzungsdaten, Telemetrie, Absturzberichte, IP-Adressen, DNS-Verläufe oder Werbe-IDs** an den Entwickler oder Dritte. Es sind keine Analyse-SDKs, Tracking-Pixel oder Cloud-Backends eingebunden.

## 2. Lokale Datenspeicherung (TDDDG § 25 Abs. 2 Nr. 2)
Alle Einstellungen, Transaktions-Protokolle und Whitelist-Einträge werden ausschließlich lokal gespeichert, um die vom Nutzer ausdrücklich gewünschte Funktion bereitzustellen:
- **Web-/WebView2-Oberfläche:** `localStorage` unter Schlüssel `aegishorizon_suite_state_v1` (verlässt das Endgerät nie).
- **Windows-System-Snapshots (bei Skript-Nutzung):** `%ProgramData%\AegisHorizon\recovery_snapshot.json` (lokal auf der Systempartition).

## 3. Vollständige Auflistung optionaler Netzwerkverbindungen
Im Standardbetrieb arbeitet die Anwendung vollständig offline. Nur wenn der Nutzer auf einem Windows-Zielsystem explizit optionale Netzwerkfunktionen aktiviert, entstehen direkte Verbindungen zum jeweils selbst gewählten Ziel:
1. **DNS-over-HTTPS (DoH) Upstream (optional):** z. B. Quad9 (`9.9.9.9`), Mullvad DNS oder Cloudflare (`1.1.1.2`) – direkt zwischen Endgerät und gewähltem Resolver.
2. **WireGuard®-VPN-Tunnel (optional):** Direktverbindung zu dem vom Nutzer lokal hinterlegten WireGuard-Endpunkt (keine Schlüssel im Code).
3. **Windows Update Agent / WHQL-Prüfung (optional):** Standard-Microsoft-Schnittstelle des Betriebssystems bei manueller Treiberprüfung.
4. **Google Fonts (Web-Schriftarten beim Online-Aufruf der Web-Ansicht):** Optionales Laden von *Plus Jakarta Sans*, *Public Sans* und *JetBrains Mono*; in der Offline-Windows-EXE können System-Fallback-Schriften ohne Internetverbindung genutzt werden.

## 4. Transparenz zur 100 % lokalen KI (EU AI Act Art. 50 & Human-in-the-Loop)
Das Modul **Event Horizon AI DNS-Blackhole** (`src/core/entropyAi.ts`) klassifiziert Domainnamen (DGA-Entropie $H(X)$, Bigramm-Anomalie, CNAME-Cloaking) **ausschließlich deterministisch und lokal auf dem Endgerät (< 2 ms Latenz)**.
- **Kein Cloud-Upload:** Keine abgefragte Domain verlässt das Gerät für KI-Inferenz.
- **Erklärbarkeit & Human-in-the-Loop:** Jeder Entscheid zeigt exakt Entropiewert, N-Gramm-Wert und Begründung an und kann vom Nutzer jederzeit per 1-Klick-Whitelist übersteuert werden.

## 5. Betroffenenrechte (DSGVO)
Da der Entwickler keinerlei personenbezogene Daten verarbeitet oder empfängt, liegen beim Entwickler keine Nutzerdaten vor. Bei Fragen zum Datenschutz erreichst du den Projekt-Maintainer **Tiktakticus (`@chrisbinda99-a11y`)** über `chrisbinda99-a11y@users.noreply.github.com` oder über das Repository unter `https://github.com/chrisbinda99-a11y/AegisHorizon`.
