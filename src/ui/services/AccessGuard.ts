import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingHttpHeaders } from 'node:http';
import { statePath } from '../../core/StatePaths.js';
import { logger } from '../../core/Logger.js';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const LOOPBACK_ADDRS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Who may talk to Mission Control. Its API can run shell commands, move the mouse and read the
 * credential vault, so three checks guard every request:
 *  1. Host header: only the loopback names on our own port (blocks DNS rebinding).
 *  2. Origin header, when present: only Mission Control's own page (blocks any other website).
 *  3. Session token: a random per-run token, delivered to the dashboard as an HttpOnly,
 *     SameSite=Strict cookie when the page loads, or sent by scripts as X-Hyperion-Token.
 * In LAN mode (--lan) any Host is accepted, but a device that is not this machine must open the
 * dashboard once with ?t=<token> (the URL is printed at boot) before it gets the cookie.
 */
export class AccessGuard {
  public readonly token = crypto.randomBytes(24).toString('hex');
  private port = 0;
  private lan = false;

  public configure(opts: { port: number; lan: boolean }): void {
    this.port = opts.port;
    this.lan = opts.lan;
    this.writeTokenFile();
  }

  public isLan(): boolean {
    return this.lan;
  }

  public cookieName(): string {
    return `hyperion_mc_${this.port}`;
  }

  public cookieHeader(): string {
    return `${this.cookieName()}=${this.token}; HttpOnly; SameSite=Strict; Path=/`;
  }

  public isAllowedHost(host: string | undefined): boolean {
    if (this.lan) return true;
    if (!host) return false;
    const idx = host.lastIndexOf(':');
    if (idx === -1) return false;
    return LOOPBACK_HOSTS.has(host.slice(0, idx).toLowerCase()) && host.slice(idx + 1) === String(this.port);
  }

  public isAllowedOrigin(origin: string | undefined): boolean {
    if (!origin) return true; // same-origin GETs and non-browser clients send no Origin
    try {
      const u = new URL(origin);
      if (u.protocol !== 'http:' || u.port !== String(this.port)) return false;
      return this.lan || LOOPBACK_HOSTS.has(u.hostname === '::1' ? '[::1]' : u.hostname);
    } catch {
      return false;
    }
  }

  public isLoopbackAddress(addr: string | undefined): boolean {
    return !!addr && LOOPBACK_ADDRS.has(addr);
  }

  public matches(candidate: unknown): boolean {
    if (typeof candidate !== 'string' || candidate.length !== this.token.length) return false;
    return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(this.token));
  }

  public hasValidToken(headers: IncomingHttpHeaders): boolean {
    const header = headers['x-hyperion-token'];
    if (this.matches(Array.isArray(header) ? header[0] : header)) return true;
    const auth = headers.authorization;
    if (auth?.startsWith('Bearer ') && this.matches(auth.slice(7))) return true;
    return this.matches(this.readCookie(headers.cookie));
  }

  private readCookie(cookieHeader: string | undefined): string | undefined {
    if (!cookieHeader) return undefined;
    const name = this.cookieName();
    for (const part of cookieHeader.split(';')) {
      const eq = part.indexOf('=');
      if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
    }
    return undefined;
  }

  /** Lets local scripts authenticate without scraping logs. Lives in the gitignored runtime dir. */
  private writeTokenFile(): void {
    try {
      const file = statePath('runtime', 'mission_control.token');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, this.token, { encoding: 'utf8', mode: 0o600 });
    } catch (err: any) {
      logger.warn('MISSION_CONTROL', `Could not write the session token file: ${err.message}`);
    }
  }
}
