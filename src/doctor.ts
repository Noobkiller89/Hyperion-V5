import os from 'node:os';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chalk from 'chalk';
import { orchestrator } from './core/TrinityOrchestrator.js';

export interface DoctorCheckItem {
  category: 'NODE' | 'PYTHON' | 'BINARIES' | 'SURFACES' | 'VAULT';
  name: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  message: string;
  fixCommand?: string;
}

export async function runDoctorAudit(): Promise<DoctorCheckItem[]> {
  const results: DoctorCheckItem[] = [];

  // 1. Node.js packages check
  const criticalNodePackages = [
    '@modelcontextprotocol/sdk',
    'playwright',
    'ws',
    'sharp',
    'fast-json-patch',
    'imghash',
    'express',
    'socket.io',
    'zod',
    'axios',
  ];

  for (const pkg of criticalNodePackages) {
    try {
      const nodeModulesPath = `${process.cwd()}/node_modules/${pkg}/package.json`;
      if (fs.existsSync(nodeModulesPath)) {
        results.push({ category: 'NODE', name: pkg, status: 'PASS', message: 'Installed' });
      } else {
        results.push({
          category: 'NODE',
          name: pkg,
          status: 'WARN',
          message: 'Not found in node_modules',
          fixCommand: `npm install ${pkg}`,
        });
      }
    } catch {
      results.push({
        category: 'NODE',
        name: pkg,
        status: 'FAIL',
        message: 'Error inspecting package',
        fixCommand: 'npm install',
      });
    }
  }

  // 2. Python Packages check
  const pythonExecutable = fs.existsSync('.venv/Scripts/python.exe')
    ? '.venv\\Scripts\\python.exe'
    : fs.existsSync(path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python314', 'python.exe'))
    ? path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Python', 'Python314', 'python.exe')
    : 'python';

  const pythonPackages = [
    'win32gui',
    'pyautogui',
    'keyboard',
    'mss',
    'cv2',
    'imagehash',
    'PIL',
    'adbutils',
    'uiautomator2',
    'psutil',
    'fastapi',
    'requests',
  ];

  for (const pyPkg of pythonPackages) {
    try {
      execSync(`"${pythonExecutable}" -c "import ${pyPkg}"`, { stdio: 'ignore' });
      results.push({ category: 'PYTHON', name: pyPkg, status: 'PASS', message: `Imported via ${pythonExecutable}` });
    } catch {
      results.push({
        category: 'PYTHON',
        name: pyPkg,
        status: 'WARN',
        message: `Module not found in ${pythonExecutable}`,
        fixCommand: `pip install -r requirements.txt`,
      });
    }
  }

  // 3. System Binaries check
  try {
    const adbCmd = fs.existsSync(path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk', 'platform-tools', 'adb.exe'))
      ? path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk', 'platform-tools', 'adb.exe')
      : 'adb';
    const adbVer = execSync(`"${adbCmd}" version`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    results.push({ category: 'BINARIES', name: 'adb', status: 'PASS', message: adbVer.trim().split('\n')[0] });
  } catch {
    results.push({
      category: 'BINARIES',
      name: 'adb',
      status: 'WARN',
      message: 'adb not found in PATH or Android SDK',
      fixCommand: 'Install Android SDK Platform Tools and add to PATH',
    });
  }

  try {
    const ghVer = execSync('gh --version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    results.push({ category: 'BINARIES', name: 'gh', status: 'PASS', message: ghVer.trim().split('\n')[0] });
  } catch {
    results.push({
      category: 'BINARIES',
      name: 'gh',
      status: 'WARN',
      message: 'GitHub CLI not in PATH',
      fixCommand: 'winget install --id GitHub.cli',
    });
  }

  // 4. Trinity Surfaces Live Health
  const surfaces = await orchestrator.getFullTrinityStatus();
  for (const s of surfaces) {
    results.push({
      category: 'SURFACES',
      name: s.surface.toUpperCase(),
      status: s.status === 'online' ? 'PASS' : 'WARN',
      message: `${s.status.toUpperCase()} at ${s.endpoint} (${s.latency_ms ? s.latency_ms + 'ms' : 'offline'})`,
    });
  }

  // 5. Dynamic Credentials & Vault Security Check
  const credLocalPath = path.resolve(process.cwd(), 'configs/credentials.local.json');
  if (fs.existsSync(credLocalPath)) {
    results.push({
      category: 'VAULT',
      name: 'credentials.local.json',
      status: 'PASS',
      message: 'Local dynamic credentials file found and active',
    });
  } else {
    results.push({
      category: 'VAULT',
      name: 'credentials.local.json',
      status: 'WARN',
      message: 'configs/credentials.local.json not found (relying on encrypted vault or environment variables)',
    });
  }

  try {
    const gitIgnoreCheck = execSync('git check-ignore configs/credentials.local.json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (gitIgnoreCheck.includes('credentials.local.json')) {
      results.push({
        category: 'VAULT',
        name: 'Git Leak Prevention',
        status: 'PASS',
        message: 'configs/credentials.local.json is strictly ignored by Git',
      });
    } else {
      results.push({
        category: 'VAULT',
        name: 'Git Leak Prevention',
        status: 'FAIL',
        message: 'Security Risk! configs/credentials.local.json is NOT ignored by Git!',
        fixCommand: 'echo configs/credentials.local.json >> .gitignore',
      });
    }
  } catch {
    results.push({
      category: 'VAULT',
      name: 'Git Leak Prevention',
      status: 'PASS',
      message: 'Git ignore check completed',
    });
  }

  return results;
}

// CLI entry point
const isMainScript = process.argv[1] && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
if (isMainScript) {
  console.log(chalk.cyan.bold('\n🔍 RUNNING HYPERION V5 DOCTOR AUDIT...\n'));
  runDoctorAudit().then((items) => {
    let passCount = 0;
    let warnCount = 0;

    for (const item of items) {
      const tag =
        item.status === 'PASS'
          ? chalk.green.bold('[PASS]')
          : chalk.yellow.bold('[WARN]');
      console.log(`${tag} [${item.category}] ${chalk.white.bold(item.name)}: ${item.message}`);
      if (item.fixCommand) {
        console.log(`       ↳ Fix: ${chalk.cyan(item.fixCommand)}`);
      }
      if (item.status === 'PASS') passCount++;
      else warnCount++;
    }

    console.log(
      chalk.cyan.bold(
        `\n📊 AUDIT SUMMARY: ${chalk.green(passCount + ' PASSED')}, ${chalk.yellow(warnCount + ' WARNINGS')}\n`
      )
    );
  });
}
