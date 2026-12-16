# Upload Safety Checklist & Anti-False-Positive Guide

Vor jedem Release-Upload auf GitHub, Winget, Scoop, Chocolatey, Microsoft Store oder Download-Portale:

1. **GitHub Privacy & Secret Audit ausführen:**
   ```powershell
   pwsh -File tools/github-clean/clean_for_github.ps1
   ```
2. **Release-Vollständigkeit, IP-Schutz, Lizenz & Anti-UPX prüfen:**
   ```powershell
   pwsh -File release/verify_release.ps1 -StrictRelease
   ```
3. **Code-Signing einrichten (SmartScreen-Reputation):**
   - **Empfohlen für proprietäre Software:** **Azure Trusted Signing** oder ein reguläres OV-/EV-Code-Signing-Zertifikat (`SignTool.exe`-Hook ist in `build-exe/build_exe.ps1` integriert; Microsoft Store signiert MSIX-/Store-Pakete automatisch).
4. **VirusTotal & Microsoft Defender WDSI-Vorabprüfung:**
   - Lade `AegisHorizon_v1.0.0_Setup_x64.exe` vor der Veröffentlichung bei **VirusTotal** hoch (Portable-/Native-EXEs sind strikt von öffentlichen GitHub-Releases ausgeschlossen).
   - Reiche den Setup-Installer als *Software Developer* bei [Microsoft Security Intelligence (WDSI)](https://www.microsoft.com/en-us/wdsi/filesubmission) ein, um SmartScreen-/Defender-Fehlalarme proaktiv auszuschließen.
5. **SHA-256-Hashes & Upload-Paket synchronisieren:**
   - Nach dem finalen Windows-Build `pwsh -File release/sync_release_manifests.ps1 -Version 1.0.0` ausführen, um alle realen SHA-256-Werte automatisiert nach `dist/upload-ready/` zu übertragen.
