# Security Policy & Responsible Disclosure (EU Cyber Resilience Act)

## Supported Versions

| Version | Security Updates |
| :--- | :--- |
| `1.0.x` | Supported |

## Reporting a Vulnerability
If you discover a security vulnerability, privilege-escalation bug, DNS leak, or rollback flaw in **AegisHorizon**, please report it responsibly **before** public disclosure:

- **Private Vulnerability Reporting:** [GitHub Security Advisories](https://github.com/chrisbinda99-a11y/AegisHorizon/security/advisories/new)
- **Contact:** Tiktakticus (`@chrisbinda99-a11y`) — `chrisbinda99-a11y@users.noreply.github.com`
- **Expected Acknowledgement:** Within 72 hours
- **Remediation Target:** Coordinated fix and security advisory within 30 days (aligned with EU Cyber Resilience Act vulnerability handling practices)

## Binary Integrity Verification (SHA-256)
Every official GitHub release publishes `AegisHorizon_v1.0.0_Setup_x64.exe` and `dist/SHA256SUMS.txt` alongside CycloneDX (`sbom.cdx.json`) and SPDX (`sbom.spdx.json`) Software Bills of Materials (Portable & Native binaries are excluded from public GitHub releases; end-user Store builds are signed directly by the Microsoft Store):

```powershell
Get-FileHash .\AegisHorizon_v1.0.0_Setup_x64.exe -Algorithm SHA256
```

Compare the output strictly against `SHA256SUMS.txt`. AegisHorizon binaries are **never** packed with UPX, obfuscated, or crypter-wrapped.
