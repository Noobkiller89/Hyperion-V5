#!/usr/bin/env bash
# Runs the test suite with the official Windows build of Node.js under Wine, from Linux.
# The code then sees process.platform === 'win32', backslash paths and cmd.exe, which catches
# Windows-only breakage without a Windows machine. Not a full Windows: there is no git.exe,
# python.exe, PowerShell, Win32 desktop or Outlook, so tests that need those fail here by design.
#
# Usage: scripts/diagnostics/test_windows_wine.sh [vitest args...]
# Needs: wine (apt install wine), curl, unzip. Uses a throwaway clone of HEAD, never your checkout.
set -euo pipefail

repo="$(git rev-parse --show-toplevel)"
work="${HYPERION_WINE_DIR:-${TMPDIR:-/tmp}/hyperion-wine}"
node_version="$(node -p process.version)"
node_dir="$work/node-$node_version-win-x64"

command -v wine >/dev/null || { echo "wine is not installed (apt install wine)" >&2; exit 1; }
mkdir -p "$work"

if [ ! -x "$node_dir/node.exe" ]; then
  echo "Downloading Node.js $node_version for Windows..." >&2
  curl -fsSL -o "$work/node-win.zip" "https://nodejs.org/dist/$node_version/node-$node_version-win-x64.zip"
  unzip -q -o "$work/node-win.zip" -d "$work"
fi

rm -rf "$work/repo"
git clone -q "$repo" "$work/repo"
cd "$work/repo"
# Linux npm can install the win32-x64 native packages (sharp, esbuild, rollup) directly.
npm ci --os=win32 --cpu=x64 --ignore-scripts >/dev/null

export WINEPREFIX="$work/prefix" WINEDEBUG=-all
# Windows node.exe under Wine cannot use a Linux pipe as stdin or stdout (EBADF): read from
# /dev/null and write to a file.
status=0
wine "$node_dir/node.exe" node_modules/vitest/vitest.mjs run --no-color "$@" < /dev/null > "$work/result.txt" 2>&1 || status=$?
cat "$work/result.txt"
exit "$status"
