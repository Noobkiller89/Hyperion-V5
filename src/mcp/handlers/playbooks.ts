// Tool handlers: playbooks. Generated from the former giant dispatch switches; edit freely.

import { playbookEngine } from '../../core/PlaybookEngine.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  omni_button_press: async (args: any, name: string) => {
    {
      const buttonName = (args?.button as string) || '';
      const params = (args?.params as Record<string, any>) || {};
      const result = await playbookEngine.pressButton(buttonName, params);
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    }
  },

  omni_button_list: async (args: any, name: string) => {
    {
      const buttons = playbookEngine.listButtons();
      return { content: [{ type: 'text', text: JSON.stringify({ available_buttons: buttons }, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  omni_button_press: async (args: any, name: string) => {
    return playbookEngine.pressButton(args.button, args?.params);
  },

  omni_playbook_compile: async (args: any, name: string) => {
    {
      const { playbookSynthesizer } = await import('../../core/PlaybookSynthesizer.js');
      return playbookSynthesizer.compilePlaybook(args);
    }
  },

  omni_playbook_list: async (args: any, name: string) => {
    {
      const { playbookRuntime } = await import('../../engines/PlaybookRuntime.js');
      return { playbooks: playbookRuntime.listPlaybooks() };
    }
  },

  omni_playbook_run: async (args: any, name: string) => {
    {
      const { playbookRuntime } = await import('../../engines/PlaybookRuntime.js');
      return playbookRuntime.executePlaybook(args.name, args.params || {}, {
        autoRepair: args.autoRepair !== false,
        timeoutMs: args.timeoutMs,
        operator: 'MCP_Agent',
      });
    }
  },

  omni_playbook_repair: async (args: any, name: string) => {
    {
      const { deltaRepairEngine } = await import('../../engines/DeltaRepairEngine.js');
      const proposal = await deltaRepairEngine.analyzeFailure(args.name, args.error, args.context || {});
      if (!proposal.canRepair) {
        return { success: false, reason: proposal.reason, proposal };
      }
      const patchRes = await deltaRepairEngine.applyPatch(args.name, proposal, 'MCP_Agent');
      return { success: patchRes.success, proposal, patchResult: patchRes };
    }
  },

  omni_playbook_metrics: async (args: any, name: string) => {
    {
      const { playbookRuntime } = await import('../../engines/PlaybookRuntime.js');
      return playbookRuntime.getMetrics();
    }
  },

  omni_playbook_rollback: async (args: any, name: string) => {
    {
      const { deltaRepairEngine } = await import('../../engines/DeltaRepairEngine.js');
      const ok = deltaRepairEngine.rollbackPatch(args.name);
      return { success: ok, playbook: args.name };
    }
  },
};
