#!/usr/bin/env bash
set -e

echo "==============================================================================="
echo "           HYPERION V5: OMNI-CONTROL TRINITY ENGINE SETUP                      "
echo "==============================================================================="

# 1. Check Node.js
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js is required. Please install Node.js v20+ from https://nodejs.org/"
    exit 1
fi

echo "[1/4] Installing Node.js dependencies..."
npm install

echo "[2/4] Installing Playwright Chromium browser..."
npx playwright install chromium || true

# 3. Check Python
if command -v python3 &> /dev/null; then
    echo "[3/4] Installing Python requirements..."
    pip3 install -r requirements.txt || pip install -r requirements.txt || true
else
    echo "[WARNING] python3 not found. Skipping Python dependencies."
fi

# 4. Build TypeScript
echo "[4/4] Building TypeScript to dist/..."
npm run build

echo "==============================================================================="
echo "       HYPERION V5 SETUP COMPLETED SUCCESSFULLY                                "
echo "==============================================================================="
echo "Run 'npm start' to start the MCP server."
