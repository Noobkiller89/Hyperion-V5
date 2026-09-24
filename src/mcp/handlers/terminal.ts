// Tool handlers: terminal. Generated from the former giant dispatch switches; edit freely.

import { chiefDesktopOfficer } from '../../agents/subchiefs/ChiefDesktopOfficer.js';

import { codeFileSystem } from '../../code/CodeFileSystem.js';
import { gitSuperpowers } from '../../code/GitSuperpowers.js';
import { runtimeToolchain } from '../../code/RuntimeToolchain.js';

import { cliAgentRunner } from '../../terminal/CliAgentRunner.js';
import { interactiveTerminalSession } from '../../terminal/InteractiveTerminalSession.js';
import { persistentReplEngine } from '../../terminal/PersistentReplEngine.js';
import { processManager } from '../../terminal/ProcessManager.js';
import { terminalEngine } from '../../terminal/TerminalEngine.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  omni_terminal_exec: async (args: any, name: string) => {
    {
      const cmd = args?.command as string;
      const res = await terminalEngine.execCommand(cmd, {
        cwd: args?.cwd as string,
        timeoutMs: args?.timeout_ms as number,
        shell: args?.shell as any,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(res, null, 2) }],
      };
    }
  },

  omni_terminal_spawn: async (args: any, name: string) => {
    {
      const cmd = args?.command as string;
      const taskId = processManager.spawnProcess(cmd, { cwd: args?.cwd as string });
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, task_id: taskId, command: cmd }, null, 2) }],
      };
    }
  },

  omni_terminal_input: async (args: any, name: string) => {
    {
      const ok = processManager.sendInput(args?.task_id as string, args?.input as string);
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }],
      };
    }
  },

  omni_terminal_write: async (args: any, name: string) => {
    {
      // Raw stdin: no newline added unless asked (omni_terminal_input always ends the line).
      const ok = processManager.writeRaw(args?.task_id as string, String(args?.text ?? '') + (args?.newline === true ? '\n' : ''));
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, task_id: args?.task_id }) }] };
    }
  },

  omni_terminal_list: async (args: any, name: string) => {
    {
      return { content: [{ type: 'text', text: JSON.stringify({ tasks: processManager.listProcesses() }, null, 2) }] };
    }
  },

  omni_terminal_status: async (args: any, name: string) => {
    {
      if (args?.task_id) {
        const status = processManager.getStatus(args.task_id as string);
        return { content: [{ type: 'text', text: JSON.stringify(status, null, 2) }] };
      }
      const all = processManager.listProcesses();
      return { content: [{ type: 'text', text: JSON.stringify({ processes: all }, null, 2) }] };
    }
  },

  omni_terminal_logs: async (args: any, name: string) => {
    {
      const logs = processManager.getLogs(args?.task_id as string, (args?.lines as number) || 50);
      return { content: [{ type: 'text', text: JSON.stringify({ logs, count: logs.length }, null, 2) }] };
    }
  },

  omni_terminal_kill: async (args: any, name: string) => {
    {
      const ok = processManager.killProcessTree(args?.task_id as string);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, task_id: args?.task_id }, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  code_view_file: async (args: any, name: string) => {
    return codeFileSystem.viewFile(args.file_path, args.start_line, args.end_line);
  },

  code_write_file: async (args: any, name: string) => {
    return codeFileSystem.writeFile(args.file_path, args.content, args.overwrite === true);
  },

  code_edit_file: async (args: any, name: string) => {
    return codeFileSystem.editFile(args.file_path, args.target_content, args.replacement_content, args.allow_multiple);
  },

  code_grep_search: async (args: any, name: string) => {
    return codeFileSystem.grepSearch(args.search_path, args.query, args.is_regex, args.case_insensitive);
  },

  code_list_dir: async (args: any, name: string) => {
    return codeFileSystem.listDir(args.dir_path);
  },

  git_ops: async (args: any, name: string) => {
    {
      if (args.action === 'status') return gitSuperpowers.getStatus(args.cwd);
      if (args.action === 'diff') return gitSuperpowers.getDiff(args.cwd, args.staged);
      if (args.action === 'log') return gitSuperpowers.getLog(args.count ?? 5, args.cwd);
      if (args.action === 'commit') return gitSuperpowers.commit(args.message || 'Auto commit', true, args.cwd);
      throw new Error(`Unknown git action: ${args.action}`);
    }
  },

  toolchain_run: async (args: any, name: string) => {
    return runtimeToolchain.runToolchain(args.tool, args.args || [], args.cwd);
  },

  terminal_interactive_start: async (args: any, name: string) => {
    return { session_id: interactiveTerminalSession.startSession(args.command, { cwd: args.cwd }) };
  },

  terminal_interactive_send: async (args: any, name: string) => {
    return interactiveTerminalSession.sendAndWaitForPrompt(args.session_id, args.input, args.prompt_regex, args.timeout_ms);
  },

  terminal_interactive_signal: async (args: any, name: string) => {
    return { success: interactiveTerminalSession.sendSignal(args.session_id, args.signal) };
  },

  terminal_repl_eval: async (args: any, name: string) => {
    return persistentReplEngine.evaluate(args.language, args.code);
  },

  terminal_cli_run: async (args: any, name: string) => {
    {
      if (args.agent === 'opencode') return cliAgentRunner.runOpenCode(args.args || [], { cwd: args.cwd });
      if (args.agent === 'aider') return cliAgentRunner.runAider(args.args || [], { cwd: args.cwd });
      if (args.agent === 'claude') return cliAgentRunner.runClaudeCode(args.args || [], { cwd: args.cwd });
      if (args.agent === 'gh') return cliAgentRunner.runGhCli(args.args || [], { cwd: args.cwd });
      throw new Error(`Unknown CLI agent: ${args.agent}`);
    }
  },

  omni_janitor_run: async (args: any, name: string) => {
    return chiefDesktopOfficer.executeDirective({ action: 'clean_processes' });
  },
};
