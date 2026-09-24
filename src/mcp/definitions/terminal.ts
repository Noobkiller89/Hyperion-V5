// Tool schemas: terminal. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [
  {
    name: 'omni_terminal_exec',
    description: 'Executes a command synchronously or asynchronously with custom shell (PowerShell, CMD, Bash), timeout, and cwd.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command string to execute' },
        cwd: { type: 'string', description: 'Working directory path' },
        timeout_ms: { type: 'number', description: 'Timeout in milliseconds (default 30000)' },
        shell: { type: 'string', enum: ['powershell', 'cmd', 'bash', 'default'] },
      },
      required: ['command'],
    },
  },
  {
    name: 'omni_terminal_spawn',
    description: 'Spawns a long-running background process (daemon, dev server, watcher) and returns a managed task ID.',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Command to run in background' },
        cwd: { type: 'string', description: 'Working directory' },
      },
      required: ['command'],
    },
  },
  {
    name: 'omni_terminal_input',
    description: 'Sends input text to the standard input (stdin) of a running background process.',
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'The managed task ID' },
        input: { type: 'string', description: 'Input text to send' },
      },
      required: ['task_id', 'input'],
    },
  },
  {
    name: 'omni_terminal_write',
    description:
      'Writes raw text to the stdin of a spawned terminal task (no newline unless newline:true; omni_terminal_input always sends a full line).',
    inputSchema: {
      type: 'object',
      properties: { task_id: { type: 'string' }, text: { type: 'string' }, newline: { type: 'boolean' } },
      required: ['task_id', 'text'],
    },
  },
  {
    name: 'omni_terminal_list',
    description: 'Lists the background terminal tasks started with omni_terminal_spawn (id, command, status, uptime).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_terminal_status',
    description: 'Checks status, uptime, PID, and exitCode of a background task or lists all tasks.',
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'Optional task ID to inspect (if omitted, lists all)' },
      },
    },
  },
  {
    name: 'omni_terminal_logs',
    description: 'Retrieves the last N lines of stdout and stderr from a background process.',
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'The task ID' },
        lines: { type: 'number', description: 'Number of recent lines to retrieve (default 50)' },
      },
      required: ['task_id'],
    },
  },
  {
    name: 'omni_terminal_kill',
    description: 'Terminates a background process and its entire child process tree cleanly without leaving orphan zombies.',
    inputSchema: {
      type: 'object',
      properties: {
        task_id: { type: 'string', description: 'The task ID to kill' },
      },
      required: ['task_id'],
    },
  },
];

export const phase4: any[] = [
  {
    name: 'code_view_file',
    description: 'Reads local file with 1-indexed line numbering, line range [startLine..endLine], and byte offsets.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        start_line: { type: 'number' },
        end_line: { type: 'number' },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'code_write_file',
    description: 'Writes content to a file, creating parent directories automatically.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        content: { type: 'string' },
        overwrite: { type: 'boolean' },
      },
      required: ['file_path', 'content'],
    },
  },
  {
    name: 'code_edit_file',
    description: 'Surgical search-and-replace edit on file content with target block matching.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        target_content: { type: 'string' },
        replacement_content: { type: 'string' },
        allow_multiple: { type: 'boolean' },
      },
      required: ['file_path', 'target_content', 'replacement_content'],
    },
  },
  {
    name: 'code_grep_search',
    description: 'Fast regex or literal search across files in a directory or file.',
    inputSchema: {
      type: 'object',
      properties: {
        search_path: { type: 'string' },
        query: { type: 'string' },
        is_regex: { type: 'boolean' },
        case_insensitive: { type: 'boolean' },
      },
      required: ['search_path', 'query'],
    },
  },
  {
    name: 'code_list_dir',
    description: 'Lists directory contents with file sizes and child directory counts.',
    inputSchema: {
      type: 'object',
      properties: {
        dir_path: { type: 'string' },
      },
      required: ['dir_path'],
    },
  },
  {
    name: 'git_ops',
    description: 'Executes atomic Git operations (status, diff, log, commit).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'diff', 'log', 'commit'] },
        message: { type: 'string', description: 'Commit message (for commit)' },
        staged: { type: 'boolean', description: 'Diff staged files (for diff)' },
        count: { type: 'number', description: 'Number of commits (for log)' },
        cwd: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'toolchain_run',
    description: 'Executes package manager / toolchain commands (uv, npm, pip, cargo, python, node, docker).',
    inputSchema: {
      type: 'object',
      properties: {
        tool: { type: 'string' },
        args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' },
      },
      required: ['tool', 'args'],
    },
  },
  {
    name: 'terminal_interactive_start',
    description: 'Spawns a persistent interactive TTY session (for OpenCode, Aider, REPLs, shells).',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string' },
        cwd: { type: 'string' },
      },
      required: ['command'],
    },
  },
  {
    name: 'terminal_interactive_send',
    description: 'Sends command to an interactive session and waits for a prompt regex match.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: { type: 'string' },
        input: { type: 'string' },
        prompt_regex: { type: 'string' },
        timeout_ms: { type: 'number' },
      },
      required: ['session_id', 'input'],
    },
  },
  {
    name: 'terminal_interactive_signal',
    description: 'Sends control signals to an interactive session: CTRL_C, EOF, ESCAPE, ENTER.',
    inputSchema: {
      type: 'object',
      properties: {
        session_id: { type: 'string' },
        signal: { type: 'string', enum: ['CTRL_C', 'EOF', 'ESCAPE', 'ENTER'] },
      },
      required: ['session_id', 'signal'],
    },
  },
  {
    name: 'terminal_repl_eval',
    description: 'Evaluates stateful code in persistent Python, Node.js, or PowerShell REPL keeping variables across turns.',
    inputSchema: {
      type: 'object',
      properties: {
        language: { type: 'string', enum: ['python', 'node', 'powershell'] },
        code: { type: 'string' },
      },
      required: ['language', 'code'],
    },
  },
  {
    name: 'terminal_cli_run',
    description: 'Runs specialized CLI coding agents (OpenCode, Aider, Claude Code, GH CLI) with injected API keys.',
    inputSchema: {
      type: 'object',
      properties: {
        agent: { type: 'string', enum: ['opencode', 'aider', 'claude', 'gh'] },
        args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' },
      },
      required: ['agent', 'args'],
    },
  },
];

export const menu: any[] = [
  {
    name: 'omni_janitor_run',
    description: 'Process Janitor: Hunts and terminates orphaned zombie processes, truncates terminal buffers, and sanitizes ANSI escapes.',
    inputSchema: { type: 'object', properties: {} },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
