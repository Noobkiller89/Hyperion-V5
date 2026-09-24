import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { logger } from '../core/Logger.js';
import { BrowserId, findExe, getBrowser } from './BrowserCatalog.js';

export interface TakeControlResult {
  browser: BrowserId;
  success: boolean;
  needsConfirm?: boolean;
  relaunched?: boolean;
  port: number;
  profile: string;
  note: string;
}

/**
 * Attaches over CDP to the user's REAL browser (Chrome, Chromium, Brave, Edge)
 * exactly as they already have it open: same window, same profile, nothing
 * cloned, nothing relaunched, nothing closed.
 *
 * Chromium 136+ ignores --remote-debugging-port on the default user-data-dir,
 * and pointing --user-data-dir at a junction/copy makes Chrome treat it as a
 * different (cloned) profile that asks for verification and can rewrite
 * "last used profile". So this class NEVER launches or closes the real
 * browser. Chrome's own consent mechanism is used instead: the user turns on
 * chrome://inspect/#remote-debugging once, Chrome writes DevToolsActivePort in
 * its real data directory, and we attach to the port found there.
 */
export class RealChromeManager {
  private static instance: RealChromeManager;

  public static getInstance(): RealChromeManager {
    if (!RealChromeManager.instance) RealChromeManager.instance = new RealChromeManager();
    return RealChromeManager.instance;
  }

  public async isCdpReady(port: number, timeoutMs = 800): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/json/version', timeout: timeoutMs }, (res) => {
        resolve(res.statusCode === 200);
        res.resume();
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  /** Port Chrome published in the real data dir's DevToolsActivePort file, if any. */
  public readActivePort(browser: BrowserId): number | null {
    try {
      const file = path.join(getBrowser(browser).userDataDir, 'DevToolsActivePort');
      const port = parseInt(fs.readFileSync(file, 'utf8').split(/\r?\n/)[0], 10);
      return Number.isFinite(port) && port > 0 ? port : null;
    } catch {
      return null;
    }
  }

  /**
   * Attaches to the already-open real browser. `confirm` is kept for API
   * compatibility; there is nothing destructive left to confirm.
   */
  public async takeControl(browser: BrowserId, profile: string, port: number, _confirm = false): Promise<TakeControlResult> {
    const def = getBrowser(browser);
    const base = { browser, port, profile, relaunched: false };
    if (!findExe(def)) return { ...base, success: false, note: `${def.name} no esta instalado en una ruta conocida.` };

    const candidates = [port, this.readActivePort(browser)].filter((p): p is number => !!p);
    for (const p of [...new Set(candidates)]) {
      if (await this.isCdpReady(p)) {
        logger.info('REAL_CHROME', `Attached to the running ${def.name} on :${p} (untouched: same window and profile)`);
        return { ...base, port: p, success: true, note: `Conectado a tu ${def.name} abierto en :${p}, con su perfil y ventana tal como estan. No se cerro ni se relanzo nada.` };
      }
    }
    return {
      ...base,
      success: false,
      note: `No hay control CDP disponible en ${def.name}. Hyperion NO lo relanza ni cambia de perfil. Abre ${def.name} con tu perfil normal, ve a chrome://inspect/#remote-debugging (edge://inspect en Edge), activa "Allow remote debugging for this browser instance" y acepta el permiso; luego reintenta.`,
    };
  }
}

export const realChromeManager = RealChromeManager.getInstance();
