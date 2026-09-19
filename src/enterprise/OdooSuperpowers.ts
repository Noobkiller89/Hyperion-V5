import axios from 'axios';
import { logger } from '../core/Logger.js';
import { dynamicCredentialManager } from '../core/DynamicCredentialManager.js';

export interface OdooAuthCredentials {
  url?: string;
  db?: string;
  username?: string;
  password?: string;
}

export class OdooSuperpowers {
  private static instance: OdooSuperpowers;
  private url = 'https://aera.odoo.com';
  private db = 'aera-18-0-19532908';
  private username = 'quito@aera.ec';
  private password = '';
  private uid: number | null = null;

  public static getInstance(): OdooSuperpowers {
    if (!OdooSuperpowers.instance) {
      OdooSuperpowers.instance = new OdooSuperpowers();
    }
    return OdooSuperpowers.instance;
  }

  public setCredentials(creds: OdooAuthCredentials): void {
    if (creds.url) this.url = creds.url;
    if (creds.db) this.db = creds.db;
    if (creds.username) this.username = creds.username;
    if (creds.password) this.password = creds.password;
    this.uid = null;
  }

  private async jsonRpc(endpoint: string, method: string, params: any): Promise<any> {
    const payload = {
      jsonrpc: '2.0',
      method,
      params,
      id: Math.floor(Math.random() * 1000000),
    };

    const res = await axios.post(`${this.url}${endpoint}`, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000,
    });

    if (res.data?.error) {
      throw new Error(`Odoo RPC Error: ${JSON.stringify(res.data.error)}`);
    }
    return res.data?.result;
  }

  private getAuth(): { url: string; db: string; username: string; password: string } {
    return {
      url: dynamicCredentialManager.getCredential('odoo', 'url', this.url) || this.url,
      db: dynamicCredentialManager.getCredential('odoo', 'db', this.db) || this.db,
      username: dynamicCredentialManager.getCredential('odoo', 'username', this.username) || this.username,
      password: dynamicCredentialManager.getCredential('odoo', 'password', this.password) || this.password,
    };
  }

  public async authenticate(): Promise<number> {
    if (this.uid) return this.uid;
    const auth = this.getAuth();
    logger.info('ODOO', `Authenticating against ${auth.url} (${auth.db}) as ${auth.username}`);
    const uid = await this.jsonRpc('/jsonrpc', 'call', {
      service: 'common',
      method: 'authenticate',
      args: [auth.db, auth.username, auth.password, {}],
    });

    if (!uid) {
      throw new Error(`Authentication failed for ${auth.username} on database ${auth.db}`);
    }
    this.uid = uid;
    logger.info('ODOO', `Successfully authenticated with Odoo (UID: ${this.uid})`);
    return uid;
  }

  public async executeKw(model: string, method: string, args: any[] = [], kwargs: any = {}): Promise<any> {
    const uid = await this.authenticate();
    const auth = this.getAuth();
    return this.jsonRpc('/jsonrpc', 'call', {
      service: 'object',
      method: 'execute_kw',
      args: [auth.db, uid, auth.password, model, method, args, kwargs],
    });
  }

  public async searchRead(model: string, domain: any[] = [], fields: string[] = [], limit = 20): Promise<any[]> {
    return this.executeKw(model, 'search_read', [domain], { fields, limit });
  }

  public async getPartner(partnerId: number): Promise<any> {
    const res = await this.executeKw(
      'res.partner',
      'search_read',
      [[['id', '=', partnerId]]],
      { fields: ['name', 'email', 'phone', 'vat', 'total_due', 'ref'] }
    );
    return res?.[0] || null;
  }

  public async getInvoices(partnerId?: number, state = 'posted', limit = 10): Promise<any[]> {
    const domain: any[] = [['move_type', 'in', ['out_invoice', 'in_invoice']]];
    if (partnerId) domain.push(['partner_id', '=', partnerId]);
    if (state) domain.push(['state', '=', state]);

    return this.executeKw(
      'account.move',
      'search_read',
      [domain],
      { fields: ['name', 'partner_id', 'amount_total', 'amount_residual', 'invoice_date', 'payment_state', 'state'], limit }
    );
  }

  public async checkVersion(): Promise<any> {
    try {
      return await this.jsonRpc('/jsonrpc', 'call', { service: 'common', method: 'version', args: [] });
    } catch {
      return { server_version: '18.0-saas' };
    }
  }

  /**
   * Dynamically discovers live session_id cookie and user details from active Chrome CDP instance.
   */
  public async discoverSessionFromBrowser(): Promise<{ discovered: boolean; sessionId?: string; url: string; username: string }> {
    try {
      const { cdpNativeTools } = await import('../browser/CdpNativeTools.js');
      const cookies = await cdpNativeTools.getCookies(['https://aera.odoo.com']);
      const sessionCookie = cookies?.find((c: any) => c.name === 'session_id');

      if (sessionCookie && sessionCookie.value) {
        logger.info('ODOO', `Discovered live Odoo session_id from Chrome CDP (${sessionCookie.value.slice(0, 8)}...)`);
        dynamicCredentialManager.setCredential('odoo', 'session_id', sessionCookie.value, true, 'Auto-discovered from Chrome CDP');
        return {
          discovered: true,
          sessionId: sessionCookie.value,
          url: this.url,
          username: this.username,
        };
      }
    } catch (err: any) {
      logger.warn('ODOO', `Session auto-discovery from Chrome failed: ${err.message}`);
    }

    return { discovered: false, url: this.url, username: this.username };
  }
}

export const odooSuperpowers = OdooSuperpowers.getInstance();
