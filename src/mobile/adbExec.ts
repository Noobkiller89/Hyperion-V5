import { execFileSync, ExecFileSyncOptions } from 'node:child_process';
import { config } from '../core/Config.js';

/**
 * The one way Hyperion runs `adb`: arguments go to adb.exe as an array (execFile, no host shell),
 * so a device serial, a file path or typed text can never be read as a command by cmd.exe or sh on
 * the PC. Whatever follows `shell` is still interpreted by the phone's own shell, by design.
 */

/** `-s <serial>` for the target device. Precedence matches DeviceManager.getActiveDevice(). */
export function adbDeviceArgs(targetDevice?: string): string[] {
  const target = targetDevice || config.android.preferred_device_serial || config.android.wireless_fallback;
  return target ? ['-s', target] : [];
}

export function runAdb(args: string[], opts: ExecFileSyncOptions = {}): string {
  return execFileSync('adb', args, { encoding: 'utf8', windowsHide: true, ...opts }) as unknown as string;
}

/** Quotes one word for the phone's POSIX shell (everything inside single quotes is literal). */
export function quoteForDeviceShell(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
