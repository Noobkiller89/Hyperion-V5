# Security Policy — Hyperion V5

## Supported Versions
| Version | Supported          |
| ------- | ------------------ |
| 5.0.x   | :white_check_mark: |
| < 5.0.0 | :x:                |

## Reporting a Vulnerability
The Hyperion security team takes the security of our Trinity Engine ecosystem very seriously. If you believe you have found a security vulnerability in Hyperion V5, please do **NOT** open a public issue.

Instead, please send an encrypted report to our team or reach out to the lead maintainer:
- Maintainer: Hyperion Team
- Repository: `Noobkiller89/Hyperion-V5`

Please include:
1. Description of the vulnerability and its potential impact.
2. Step-by-step instructions to reproduce the issue.
3. Proof-of-Concept (PoC) code or script if possible.
4. Information on any mitigating factors.

We will acknowledge receipt within 24 hours and provide a timeline for remediation.

---

## Dogmatic Zero-Leak Principles
1. **Encrypted Dynamic Vault**: All secrets, session tokens, passwords, and banking data are encrypted with AES-256-GCM in `.hyperion/vault/credentials.enc`.
2. **Strict Git Exclusion**: `configs/credentials.local.json`, `*.local.json`, `*.secret.*`, and `.hyperion/vault/` are permanently excluded in `.gitignore`.
3. **No Process Sabotage**: Hyperion strictly prohibits killing user browsers or destroying user desktop sessions.
