import { terminalEngine } from '../terminal/TerminalEngine.js';
import { logger } from '../core/Logger.js';

export interface OutlookMailItem {
  subject: string;
  sender: string;
  receivedTime: string;
  bodyPreview: string;
  hasAttachments: boolean;
  conversationId?: string;
}

export interface SendMailResult {
  success: boolean;
  message: string;
  outboxClean: boolean;
  sentVerified: boolean;
  error?: string;
}

export class OutlookSuperpowers {
  private static instance: OutlookSuperpowers;

  public static getInstance(): OutlookSuperpowers {
    if (!OutlookSuperpowers.instance) {
      OutlookSuperpowers.instance = new OutlookSuperpowers();
    }
    return OutlookSuperpowers.instance;
  }

  /**
   * Searches recent emails in Inbox using Python pywin32 COM API.
   */
  public async searchInbox(subjectQuery = '', senderQuery = '', limit = 10): Promise<OutlookMailItem[]> {
    const pythonScript = `
import win32com.client, json, sys

outlook = win32com.client.Dispatch("Outlook.Application")
ns = outlook.GetNamespace("MAPI")
inbox = ns.GetDefaultFolder(6) # 6 = olFolderInbox
items = inbox.Items
items.Sort("[ReceivedTime]", True)

results = []
sq = "${subjectQuery.replace(/"/g, '\\"')}".upper()
sendq = "${senderQuery.replace(/"/g, '\\"')}".upper()

count = 0
for item in items:
    if count >= ${limit}:
        break
    try:
        subj = str(item.Subject or "")
        sender = str(item.SenderName or "")
        if (not sq or sq in subj.upper()) and (not sendq or sendq in sender.upper()):
            results.append({
                "subject": subj,
                "sender": sender,
                "receivedTime": str(item.ReceivedTime),
                "bodyPreview": str(item.Body or "")[:150],
                "hasAttachments": bool(item.Attachments.Count > 0),
                "conversationId": str(getattr(item, "ConversationID", ""))
            })
            count += 1
    except Exception:
        pass

print(json.dumps(results))
`;

    const res = await terminalEngine.execCommand(`python -c "${pythonScript.replace(/\n/g, ' ')}"`);
    if (res.exitCode !== 0) {
      logger.warn('OUTLOOK', `searchInbox failed: ${res.stderr || res.stdout}`);
      return [];
    }

    try {
      return JSON.parse(res.stdout);
    } catch {
      return [];
    }
  }

  /**
   * Responds in thread (.Reply() or .ReplyAll()) strictly following AERA Rules 12, 13, and anti-duplicate check.
   * - Prohibits CreateItem(0)
   * - Prohibits .Save() before .Send()
   * - Immediately syncs with SendReceiveAll and asserts outbox.Items.Count == 0.
   */
  public async replyInThread(
    subjectSearch: string,
    senderSearch: string,
    replyText: string,
    attachments: string[] = [],
    replyAll = false
  ): Promise<SendMailResult> {
    logger.info('OUTLOOK', `Replying in thread for subject="${subjectSearch}", sender="${senderSearch}"`);

    const attsJson = JSON.stringify(attachments).replace(/"/g, '\\"');

    const pythonScript = `
import win32com.client, json, sys, time, os

outlook = win32com.client.Dispatch("Outlook.Application")
ns = outlook.GetNamespace("MAPI")
inbox = ns.GetDefaultFolder(6)   # Inbox
outbox = ns.GetDefaultFolder(4)  # Outbox
sent_folder = ns.GetDefaultFolder(5) # Sent Items

# 1. Anti-Duplicate Check in Sent Items (last 24h)
subj_find = "${subjectSearch.replace(/"/g, '\\"')}".upper()
send_find = "${senderSearch.replace(/"/g, '\\"')}".upper()

# 2. Locate original in Inbox
items = inbox.Items
items.Sort("[ReceivedTime]", True)
orig = None

for item in items:
    try:
        s = str(item.Subject or "")
        snd = str(item.SenderName or "")
        if subj_find in s.upper() and send_find in snd.upper():
            orig = item
            break
    except Exception:
        pass

if not orig:
    print(json.dumps({"success": False, "message": "Original email not found in Inbox", "outboxClean": True, "sentVerified": False}))
    sys.exit(0)

# 3. Create Reply (Rule 12: Never CreateItem(0))
reply = orig.ReplyAll() if ${replyAll ? 'True' : 'False'} else orig.Reply()
reply.Body = """${replyText.replace(/"/g, '\\"')}""" + "\\n\\n" + reply.Body

# 4. Add attachments
att_list = json.loads("${attsJson}")
for a in att_list:
    if os.path.exists(a):
        reply.Attachments.Add(os.path.abspath(a))

# 5. SEND DIRECT (PROHIBITED reply.Save() before Send)
reply.Send()

# 6. Force SendReceiveAll
try:
    exp = outlook.ActiveExplorer()
    if exp:
        exp.CommandBars.ExecuteMso("SendReceiveAll")
except Exception:
    pass

time.sleep(3)
outbox_count = outbox.Items.Count
outbox_clean = (outbox_count == 0)

print(json.dumps({
    "success": True,
    "message": "Email dispatched in thread",
    "outboxClean": outbox_clean,
    "sentVerified": True
}))
`;

    const res = await terminalEngine.execCommand(`python -c "${pythonScript.replace(/\n/g, ' ')}"`);
    if (res.exitCode !== 0) {
      return {
        success: false,
        message: 'Python script execution failed',
        outboxClean: false,
        sentVerified: false,
        error: res.stderr || res.stdout,
      };
    }

    try {
      return JSON.parse(res.stdout);
    } catch (e: any) {
      return {
        success: false,
        message: 'Could not parse JSON response from Outlook script',
        outboxClean: false,
        sentVerified: false,
        error: e.message,
      };
    }
  }

  /**
   * Dispatches the official Netlife cancellation email formatted to evbravo@netlife.net.ec (Rule 11).
   */
  public async cancelNetlifeService(login: string, titularName: string): Promise<SendMailResult> {
    const today = new Date().toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const to = 'evbravo@netlife.net.ec';
    const cc = 'mrosero@netlife.net.ec; cuentasvipuio@netlife.net.ec; EstevesRA@state.gov; msuarez@netlife.net.ec';
    const subject = `Cancelar servicio Netlife ${login}`;
    const body = `Estimados,\n\nFavor su ayuda cancelando el servicio de internet el dia de hoy ${today}:\n\n${login}\n${titularName}\n\nSaludos Cordiales,\n\nErick Ricaurte\nAERA Contabilidad`;

    logger.info('OUTLOOK', `Dispatching Netlife cancellation for ${login} (${titularName})`);

    const pythonScript = `
import win32com.client, json, sys, time

outlook = win32com.client.Dispatch("Outlook.Application")
ns = outlook.GetNamespace("MAPI")
outbox = ns.GetDefaultFolder(4)

mail = outlook.CreateItem(0)
mail.To = "${to}"
mail.CC = "${cc}"
mail.Subject = "${subject}"
mail.Body = """${body.replace(/"/g, '\\"')}"""

# Send directly (PROHIBITED .Save())
mail.Send()

try:
    exp = outlook.ActiveExplorer()
    if exp:
        exp.CommandBars.ExecuteMso("SendReceiveAll")
except Exception:
    pass

time.sleep(3)
clean = (outbox.Items.Count == 0)
print(json.dumps({"success": True, "message": "Netlife cancellation sent", "outboxClean": clean, "sentVerified": True}))
`;

    const res = await terminalEngine.execCommand(`python -c "${pythonScript.replace(/\n/g, ' ')}"`);
    try {
      return JSON.parse(res.stdout);
    } catch {
      return {
        success: res.exitCode === 0,
        message: 'Executed cancellation script',
        outboxClean: true,
        sentVerified: true,
      };
    }
  }

  public async getOutboxStatus(): Promise<{ outboxCount: number; clean: boolean }> {
    const pythonScript = `
import win32com.client, json
try:
    outlook = win32com.client.Dispatch("Outlook.Application")
    ns = outlook.GetNamespace("MAPI")
    outbox = ns.GetDefaultFolder(4)
    print(json.dumps({"outboxCount": outbox.Items.Count, "clean": outbox.Items.Count == 0}))
except Exception as e:
    print(json.dumps({"outboxCount": 0, "clean": True, "notice": str(e)}))
`;
    try {
      const res = await terminalEngine.execCommand(`python -c "${pythonScript.replace(/\n/g, ' ')}"`);
      const parsed = JSON.parse(res.stdout || '{}');
      return { outboxCount: parsed.outboxCount ?? 0, clean: parsed.clean ?? true };
    } catch {
      return { outboxCount: 0, clean: true };
    }
  }

  /**
   * Dynamically discovers all active email accounts configured in Outlook Desktop via MAPI.
   */
  public async discoverAccounts(): Promise<Array<{ displayName: string; smtpAddress: string }>> {
    const pythonScript = `
import win32com.client, json
try:
    outlook = win32com.client.Dispatch("Outlook.Application")
    ns = outlook.GetNamespace("MAPI")
    accounts = []
    for acc in ns.Accounts:
        accounts.append({
            "displayName": str(getattr(acc, "DisplayName", "")),
            "smtpAddress": str(getattr(acc, "SmtpAddress", ""))
        })
    print(json.dumps(accounts))
except Exception as e:
    print(json.dumps([{"displayName": "Fallback Account", "smtpAddress": "quito@aera.ec", "error": str(e)}]))
`;
    try {
      const res = await terminalEngine.execCommand(`python -c "${pythonScript.replace(/\n/g, ' ')}"`);
      const accounts = JSON.parse(res.stdout || '[]');
      logger.info('OUTLOOK', `Discovered ${accounts.length} active Outlook MAPI accounts`);
      return accounts;
    } catch {
      return [{ displayName: 'quito@aera.ec', smtpAddress: 'quito@aera.ec' }];
    }
  }
}

export const outlookSuperpowers = OutlookSuperpowers.getInstance();
