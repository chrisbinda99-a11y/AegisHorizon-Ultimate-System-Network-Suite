# Upload Safety Checklist & Anti-False-Positive Guide

Vor jedem Release-Upload auf GitHub, Winget, Scoop, Chocolatey, Microsoft Store oder Download-Portale:

1. **GitHub Privacy & Secret Audit ausführen:**
   ```powershell
   pwsh -File tools/github-clean/clean_for_github.ps1
   ```
2. **Release-Vollständigkeit & Anti-UPX prüfen:**
   ```powershell
   pwsh -File release/verify_release.ps1
   ```
3. **Code-Signing einrichten (SmartScreen-Reputation):**
   - **Kostenlos für Open Source:** [SignPath.io Foundation](https://signpath.org/) (verknüpft mit `.github/workflows/release.yml` und GitHub Build Provenance Attestations).
   - **Alternativ:** Azure Trusted Signing (`SignTool.exe` Hook ist in `build-exe/build_exe.ps1` bereits integriert).
4. **VirusTotal & Microsoft Defender WDSI-Vorabprüfung:**
   - Lade `AegisHorizon_v1.0.0_Portable_x64.exe` und `AegisHorizon_v1.0.0_Setup_x64.exe` vor der Veröffentlichung bei **VirusTotal** hoch.
   - Reiche beide Dateien als *Software Developer* bei [Microsoft Security Intelligence (WDSI)](https://www.microsoft.com/en-us/wdsi/filesubmission) ein, um SmartScreen-/Defender-Fehlalarme proaktiv auszuschließen.
5. **SHA-256-Hashes in Paketmanager-Manifeste übertragen:**
   - Nach dem finalen Windows-Build die realen Werte aus `dist/SHA256SUMS.txt` in `release/winget/AegisHorizon.Suite.installer.yaml`, `release/scoop/aegishorizon.json` und `release/chocolatey/tools/chocolateyinstall.ps1` übernehmen.
