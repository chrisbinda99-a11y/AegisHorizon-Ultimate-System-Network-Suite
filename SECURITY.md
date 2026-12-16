# Security Policy

## Supported Versions

Only the latest release of **AegisHorizon — Ultimate System & Network Suite** receives active security updates and patches.

| Version | Supported |
| :--- | :---: |
| `1.0.x` (Latest) | ✅ |
| `< 1.0` | ❌ |

---

## Reporting a Vulnerability

Security and user trust are core principles of AegisHorizon. If you discover a security vulnerability, privilege escalation issue, rollback bug, or unsafe system/network behavior, please report it responsibly.

**Please do NOT open a public GitHub issue for unpatched security vulnerabilities.**

### How to Report
- **Preferred (Private & Encrypted):** Use [GitHub Private Vulnerability Reporting](https://github.com/chrisbinda99-a11y/AegisHorizon/security/advisories/new).
- **Alternative Contact:** Reach out to the maintainer (**Tiktakticus / `@chrisbinda99-a11y`**) via `chrisbinda99-a11y@users.noreply.github.com`.

### What to Include
- Affected version and Windows edition/build (e.g., Windows 11 Pro 24H2)
- Clear steps to reproduce the issue
- Potential impact and (if available) a suggested fix

### Response Timeline (EU Cyber Resilience Act Aligned)
- **Acknowledgment:** Within 72 hours
- **Initial Assessment & Triage:** Within 7 days
- **Fix & Coordinated Disclosure:** As soon as a verified patch is ready and released (target within 30 days)

---

## Security Architecture & Guarantees

- **100% Local-First & Zero Telemetry:** AegisHorizon does not collect, transmit, or sell user data, DNS histories, or system diagnostics. Zero external HTTP requests are made on startup.
- **Zero-MITM Policy:** The suite never installs custom root certificates and never intercepts or decrypts HTTPS/TLS traffic.
- **Reversibility & Anti-Brick Protection:** System, privacy, browser, and network changes create local JSON rollback snapshots prior to modification. High-risk firmware (UEFI/BIOS) is never blindly auto-flashed.
- **Clean Builds:** Official releases are built transparently via GitHub Actions without UPX packers or obfuscators.

---

## Verifying Official Releases

Before running the official installer downloaded from the GitHub Releases page, verify its integrity against `SHA256SUMS.txt` (Portable & Native single-file builds are excluded from public GitHub releases; official signed end-user releases are distributed via Microsoft Store and the Setup installer):

```powershell
Get-FileHash .\AegisHorizon_v1.0.0_Setup_x64.exe -Algorithm SHA256
```

Compare the output strictly with the matching hash in `SHA256SUMS.txt` (and check the attached CycloneDX/SPDX SBOM and GitHub Build Provenance Attestation).

---

## Kurzfassung (Deutsch)

- **Meldeweg:** Sicherheitslücken bitte niemals öffentlich als Issue melden, sondern vertraulich über [GitHub Security Advisories](https://github.com/chrisbinda99-a11y/AegisHorizon/security/advisories/new) einreichen.
- **Erste Rückmeldung:** In der Regel innerhalb von 72 Stunden.
- **Sicherheitsprinzipien:** 100 % lokal, keine Telemetrie, 0 externe Anfragen beim Start, kein Aufbrechen von HTTPS (Zero-MITM), 1-Klick-Rollback und Anti-Brick-Schutz.
- **Download-Prüfung:** Vergleiche vor dem Start immer die SHA-256-Prüfsumme deiner `.exe` mit der offiziellen `SHA256SUMS.txt` im Release.
