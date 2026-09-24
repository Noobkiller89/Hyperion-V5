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
  // Connection settings come from the credential vault or the ODOO_URL / ODOO_DB / ODOO_USERNAME / ODOO_PASSWORD variables.
  private url = '';
  private db = '';
  private username = '';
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

  /** Exposes the live, propagated credential state — used by tests to
   * verify DynamicCredentialManager.propagateCredential() actually reached
   * this instance instead of only checking the credential vault re-reads
   * its own value back. */
  public getCredentials(): Required<Omit<OdooAuthCredentials, 'password'>> {
    const auth = this.getAuth();
    return { url: auth.url, db: auth.db, username: auth.username };
  }

  private async jsonRpc(endpoint: string, method: string, params: any): Promise<any> {
    const payload = {
      jsonrpc: '2.0',
      method,
      params,
      id: Math.floor(Math.random() * 1000000),
    };

    const baseUrl = this.getAuth().url;
    if (!baseUrl) {
      throw new Error('Odoo is not configured: set the "odoo" credentials (url, db, username, password) or the ODOO_URL / ODOO_DB / ODOO_USERNAME / ODOO_PASSWORD variables.');
    }
    const res = await axios.post(`${baseUrl}${endpoint}`, payload, {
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
    if (!auth.url || !auth.db || !auth.username) {
      throw new Error('Odoo is not configured: set url, db, username and password for the "odoo" service (omni_credential_set) or the ODOO_URL / ODOO_DB / ODOO_USERNAME / ODOO_PASSWORD variables.');
    }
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

  public async getInvoices(partnerId?: number, state = 'posted', limit = 10, invoiceId?: number): Promise<any[]> {
    const domain: any[] = [['move_type', 'in', ['out_invoice', 'in_invoice']]];
    if (partnerId) domain.push(['partner_id', '=', partnerId]);
    if (state) domain.push(['state', '=', state]);
    if (invoiceId) domain.push(['id', '=', invoiceId]);

    return this.executeKw(
      'account.move',
      'search_read',
      [domain],
      { fields: ['name', 'partner_id', 'amount_total', 'amount_residual', 'invoice_date', 'payment_state', 'state'], limit }
    );
  }

  public async checkVersion(): Promise<any> {
    // No more catch-and-fabricate: a genuinely unreachable Odoo instance
    // must propagate, not silently report a fake "18.0-saas" version as if
    // the connection were live (see AeraSystemBridge.getStatus() for the
    // {online:false, error} pattern this should have matched all along).
    return this.jsonRpc('/jsonrpc', 'call', { service: 'common', method: 'version', args: [] });
  }
}

export const odooSuperpowers = OdooSuperpowers.getInstance();
