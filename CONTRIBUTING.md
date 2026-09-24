# Contributing to Hyperion V5

Welcome to the **Hyperion V5: Omni-Control Trinity Engine** open source project! We appreciate contributions from the community.

---

## 🏛️ Development Guidelines

1. **Stdio Purity is Sacred**:
   - `stdout` is strictly reserved for the MCP JSON-RPC protocol frames.
   - All logging, debug messages, and traces must go to `stderr` using `logger.info()`, `logger.warn()`, `logger.error()`.
2. **Zero Hardcoding**:
   - Never hardcode ports, screen resolutions, or virtual desktop counts. Use `DynamicPortManager` and relative normalized coordinates ($0.0 \rightarrow 1.0$).
3. **Resilience and Fallbacks**:
   - Every surface interaction must have graceful fallbacks (e.g. if the Python bridge is offline, fall back to PyAutoGUI; if dynamic locators fail, fall back to coordinates).
4. **TypeScript Strictness**:
   - `npx tsc --noEmit` must pass with **0 errors**.
   - Use strict typing for all interfaces and payloads.

---

## 🛠️ Getting Started

```bash
# 1. Clone repository
git clone https://github.com/Noobkiller89/Hyperion-V5.git
cd Hyperion-V5

# 2. Automated Preflight Setup
npm run setup

# 3. Verify System Health
npm run doctor

# 4. Run Vitest Test Suite
npm test

# 5. Launch Mission Control Server UI
npm run pilot
```

---

## 🧪 Submitting Pull Requests
- Ensure all tests pass: `npm test`.
- Add test coverage for any new tool, executor, or surface driver.
- Fill out the provided [Pull Request Template](.github/PULL_REQUEST_TEMPLATE.md).
