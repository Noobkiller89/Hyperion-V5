import fs from 'node:fs';
import path from 'node:path';
import { statePath } from '../core/StatePaths.js';
import { logger } from '../core/Logger.js';

export interface CloneOptions {
  sourceUserDataDir?: string;
  targetBaseDir?: string;
  forceFresh?: boolean;
  /** Chrome profile folder to clone/use (e.g. "Default", "Profile 2"). Defaults to "Default". */
  profileName?: string;
}

export class ProfileCloner {
  private static instance: ProfileCloner;

  // Strict blacklist of lock files, temporary journals, and heavy cache folders
  private static readonly BLACKLIST_FILENAMES = new Set([
    'SingletonLock',
    'SingletonCookie',
    'SingletonSocket',
    'lockfile',
    'parent.lock',
    'LOCK',
  ]);

  private static readonly BLACKLIST_DIRS = new Set([
    'Cache',
    'Code Cache',
    'GPUCache',
    'DawnCache',
    'ShaderCache',
    'GrShaderCache',
    'Crashpad',
    'Crash Reports',
    'BrowserMetrics',
  ]);

  public static getInstance(): ProfileCloner {
    if (!ProfileCloner.instance) {
      ProfileCloner.instance = new ProfileCloner();
    }
    return ProfileCloner.instance;
  }

  public getDefaultChromeUserDataDir(): string {
    if (process.platform === 'win32') {
      const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || 'C:\\Users\\Default', 'AppData\\Local');
      return path.join(localAppData, 'Google', 'Chrome', 'User Data');
    }
    if (process.platform === 'darwin') {
      return path.join(process.env.HOME || '', 'Library', 'Application Support', 'Google', 'Chrome');
    }
    return path.join(process.env.HOME || '', '.config', 'google-chrome');
  }

  public getTargetProfilePath(targetPort: number, baseDir?: string): string {
    const base = baseDir || statePath('profiles');
    return path.join(base, `port_${targetPort}`);
  }

  public shouldExclude(entryName: string, isDirectory: boolean): boolean {
    if (isDirectory && ProfileCloner.BLACKLIST_DIRS.has(entryName)) {
      return true;
    }
    if (!isDirectory) {
      if (ProfileCloner.BLACKLIST_FILENAMES.has(entryName)) return true;
      if (entryName.endsWith('-journal') || entryName.endsWith('.tmp') || entryName.endsWith('.lock')) return true;
    }
    return false;
  }

  private copySelective(src: string, dest: string, depth = 0): void {
    if (depth > 4) return; // Prevent deep recursion
    if (!fs.existsSync(src)) return;

    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }

    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      if (this.shouldExclude(entry.name, entry.isDirectory())) {
        continue;
      }

      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      try {
        if (entry.isDirectory()) {
          this.copySelective(srcPath, destPath, depth + 1);
        } else {
          // Only copy essential session/cookie/state files to save time and prevent locking
          fs.copyFileSync(srcPath, destPath);
        }
      } catch (err: any) {
        // Non-fatal: Chrome locks some temporary files, skip them safely
        logger.debug('CLONER', `Skipped locked file ${entry.name}: ${err.message}`);
      }
    }
  }

  /**
   * seedProfileIfNew: Clones active Chrome cookies/session to an isolated directory for the given port
   * if it does not already exist.
   */
  public seedProfileIfNew(targetPort: number, options?: CloneOptions): string {
    const sourceDir = options?.sourceUserDataDir || this.getDefaultChromeUserDataDir();
    const targetDir = this.getTargetProfilePath(targetPort, options?.targetBaseDir);

    const profileName = options?.profileName || 'Default';

    if (fs.existsSync(targetDir) && !options?.forceFresh) {
      const defaultDir = path.join(targetDir, profileName);
      if (fs.existsSync(defaultDir)) {
        logger.debug('CLONER', `Isolated profile for port ${targetPort} already exists at ${targetDir}`);
        return targetDir;
      }
    }

    logger.info('CLONER', `Seeding isolated profile for port ${targetPort} from ${sourceDir}...`);

    if (!fs.existsSync(sourceDir)) {
      logger.warn('CLONER', `Source Chrome profile not found at ${sourceDir}. Creating clean isolated dir.`);
      fs.mkdirSync(targetDir, { recursive: true });
      return targetDir;
    }

    fs.mkdirSync(targetDir, { recursive: true });

    // Copy root state files (Local State)
    const localStateSrc = path.join(sourceDir, 'Local State');
    if (fs.existsSync(localStateSrc)) {
      try {
        fs.copyFileSync(localStateSrc, path.join(targetDir, 'Local State'));
      } catch {}
    }

    // Copy the selected profile's cookies and preferences (same folder name,
    // so Chrome's --profile-directory matches it inside the clone)
    const defaultSrc = path.join(sourceDir, profileName);
    const defaultDest = path.join(targetDir, profileName);

    if (fs.existsSync(defaultSrc)) {
      fs.mkdirSync(defaultDest, { recursive: true });
      const essentialItems = ['Preferences', 'Cookies', 'Network', 'Login Data', 'Web Data', 'Bookmarks'];

      for (const item of essentialItems) {
        const itemSrc = path.join(defaultSrc, item);
        const itemDest = path.join(defaultDest, item);
        if (fs.existsSync(itemSrc)) {
          const stat = fs.statSync(itemSrc);
          if (stat.isDirectory()) {
            this.copySelective(itemSrc, itemDest, 1);
          } else {
            try {
              fs.copyFileSync(itemSrc, itemDest);
            } catch {}
          }
        }
      }
    }

    logger.info('CLONER', `Successfully seeded profile at ${targetDir} (Zero-Taskkill compliant)`);
    return targetDir;
  }
}

export const profileCloner = ProfileCloner.getInstance();
