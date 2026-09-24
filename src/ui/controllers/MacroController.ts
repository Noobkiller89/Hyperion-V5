import { getPluginMacroDefs } from '../../core/PluginLoader.js';
import { Request, Response } from 'express';
import { TacticalMacro } from '../types/MissionControlTypes.js';
import { telemetryBroadcaster } from '../services/TelemetryBroadcaster.js';
import { workflowArchiver } from '../../workflow/WorkflowArchiver.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';
import { chromeConnection } from '../../browser/ChromeConnection.js';
import { logger } from '../../core/Logger.js';

export const TACTICAL_MACROS: TacticalMacro[] = [
  {
    id: 'web_manus_inject',
    name: 'Activar Capa Manus V5',
    category: 'web',
    description: 'Inyecta overlay visual con badges [1..N] y bucle de 250ms',
    icon: '⚡',
    command: 'browser_overlay_inject',
  },
  {
    id: 'web_manus_kill',
    name: 'Desactivar Capa Manus',
    category: 'web',
    description: 'Destruye el singleton del overlay y limpia el DOM',
    icon: '🛑',
    command: 'browser_overlay_kill',
  },
  {
    id: 'desktop_switch_pos',
    name: 'Conmutar a POS (Escritorio Virtual)',
    category: 'desktop',
    description: 'Cambia limpiamente de escritorio virtual y enfoca ventana POS',
    icon: '🖥️',
    command: 'desktop_switch_pos',
    paramsSchema: {
      desktopId: { type: 'number', label: 'ID de Escritorio', default: 2 },
    },
  },
  {
    id: 'enterprise_odoo_sync',
    name: 'Sincronizar Odoo 18',
    category: 'enterprise',
    description: 'Verifica sesión RPC viva con el servidor Odoo configurado',
    icon: '📊',
    command: 'enterprise_odoo_sync',
  },
  {
    id: 'enterprise_outlook_outbox',
    name: 'Vaciar Outbox Outlook',
    category: 'enterprise',
    description: 'Fuerza sincronización MAPI y verifica Outbox == 0',
    icon: '📧',
    command: 'enterprise_outlook_outbox',
  },
];

export class MacroController {
  public static async getCatalog(_req: Request, res: Response): Promise<void> {
    const macros = [...TACTICAL_MACROS, ...(await getPluginMacroDefs())];
    res.json({ success: true, count: macros.length, macros });
  }

  public static async executeMacro(req: Request, res: Response): Promise<void> {
    const { id, params } = req.body;
    const macro = [...TACTICAL_MACROS, ...(await getPluginMacroDefs())].find((m) => m.id === id);

    if (!macro) {
      res.status(404).json({ error: `Tactical macro '${id}' not found in registry.` });
      return;
    }

    try {
      logger.info('MACRO_CONTROLLER', `Executing tactical macro: ${macro.name} (${macro.id})`);
      let result: any = { executed: true, macroId: id };

      switch (id) {
        case 'web_manus_inject': {
          if (chromeConnection.isSocketConnected()) {
            const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
            const resVal = await ManusOverlayEngine.getInstance().injectOverlay();
            result = { success: true, badgeCount: resVal.count };
          } else {
            result = { success: false, reason: 'Chrome CDP not connected' };
          }
          break;
        }

        case 'web_manus_kill': {
          if (chromeConnection.isSocketConnected()) {
            const { ManusOverlayEngine } = await import('../../overlay/ManusOverlayEngine.js');
            const ok = await ManusOverlayEngine.getInstance().killOverlay();
            result = { success: ok };
          } else {
            result = { success: false, reason: 'Chrome CDP not connected' };
          }
          break;
        }

        case 'desktop_switch_pos': {
          const deskId = Number(params?.desktopId ?? 2);
          const ok = await win32Superpowers.switchDesktop(deskId);
          result = { success: ok, targetDesktop: deskId };
          break;
        }

        case 'enterprise_odoo_sync': {
          const { odooSuperpowers } = await import('../../enterprise/OdooSuperpowers.js');
          const version = await odooSuperpowers.checkVersion();
          result = { success: true, odooVersion: version };
          break;
        }

        case 'enterprise_outlook_outbox': {
          const { outlookSuperpowers } = await import('../../enterprise/OutlookSuperpowers.js');
          const status = await outlookSuperpowers.getOutboxStatus();
          // success must reflect whether the outbox was genuinely inspected
          // AND found empty — this used to hardcode true even when the
          // underlying MAPI check failed outright.
          result = { success: status.checked && status.clean, outbox: status };
          break;
        }

        default: {
          // Macros contributed by an optional plugin; unknown names are reported honestly.
          const { getPluginMacro } = await import('../../core/PluginLoader.js');
          const pluginMacro = await getPluginMacro(String(id));
          result = pluginMacro ? await pluginMacro(params) : { success: false, error: `Unknown macro "${id}"` };
        }
      }

      telemetryBroadcaster.recordMacroExecution();
      workflowArchiver.recordEvent({
        area: 'SYSTEM',
        action: `pilot:macro:${macro.id}`,
        summary: `Executed tactical macro ${macro.name}`,
        outcome: 'SUCCESS',
      });

      res.json({ success: true, macro: macro.name, result });
    } catch (err: any) {
      logger.error('MACRO_CONTROLLER', `Macro execution failed: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async compilePlaybook(req: Request, res: Response): Promise<void> {
    const { name, description, surface, steps } = req.body;
    try {
      const { playbookSynthesizer } = await import('../../core/PlaybookSynthesizer.js');
      const parsedSteps = typeof steps === 'string' ? JSON.parse(steps) : steps;
      const result = await playbookSynthesizer.compilePlaybook({
        name,
        description,
        surface,
        steps: parsedSteps,
      });
      res.json(result);
    } catch (err: any) {
      logger.error('MACRO_CONTROLLER', `Playbook synthesis failed: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  }

  public static async listPlaybooks(_req: Request, res: Response): Promise<void> {
    try {
      const { playbookSynthesizer } = await import('../../core/PlaybookSynthesizer.js');
      const playbooks = playbookSynthesizer.listPlaybooks();
      res.json({ success: true, playbooks });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}
