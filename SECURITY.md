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
1. **Encrypted Dynamic Vault**: All secrets, session tokens, passwords, and banking data are encrypted with AES-256-GCM in `.hyperion/vault/credentials.enc`. The key is 32 random bytes kept outside the project, in the user's profile (`%APPDATA%\hyperion-v5\keys` on Windows, `~/.config/hyperion-v5/keys` elsewhere), so copying or syncing the project folder never carries it. Vaults from before this change (key derived from host name + user name) are upgraded on first start and the original is kept as `credentials.enc.v1.bak`; delete that backup once you have checked your credentials. An unreadable vault is moved aside, never overwritten.
2. **Strict Git Exclusion**: `configs/credentials.local.json`, `*.local.json`, `*.secret.*`, and `.hyperion/vault/` are permanently excluded in `.gitignore`.
3. **No Process Sabotage**: Hyperion strictly prohibits killing user browsers or destroying user desktop sessions.
4. **Mission Control is local-only and authenticated**: the dashboard listens on `127.0.0.1` and every `/api/*` call and Socket.IO connection (except `/api/health`) needs the per-run session token. The dashboard receives it as an `HttpOnly; SameSite=Strict` cookie when the page loads; local scripts can read it from `.hyperion/runtime/mission_control.token` and send it as `X-Hyperion-Token`. Requests from another website (`Origin`) or through another host name (`Host`, DNS rebinding) are refused. `--lan` (or `HYPERION_UI_LAN=1`) opens it to the network; other devices must open the `?t=<token>` URL printed at boot once.
5. **No host shell for untrusted values**: `adb` runs with an argument array (`src/mobile/adbExec.ts`), so serials, paths and typed text are never parsed by `cmd.exe`/`sh` on the PC.
