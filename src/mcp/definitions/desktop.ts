// Tool schemas: desktop. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [
  {
    name: 'omni_windows_list',
    description: 'Lists all open desktop windows with HWND, titles, bounds, PID, and virtual desktop cloaked status (Regla 18).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_windows_focus',
    description: 'Brings a native Windows window to the foreground and focuses it by HWND.',
    inputSchema: {
      type: 'object',
      properties: {
        hwnd: { type: 'number', description: 'Window handle HWND' },
      },
      required: ['hwnd'],
    },
  },
  {
    name: 'omni_windows_click',
    description: 'Simulates a physical mouse click at (X, Y) physical coordinates with DPI awareness.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number', description: 'X coordinate' },
        y: { type: 'number', description: 'Y coordinate' },
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'omni_windows_press',
    description:
      'Sends hardware scancodes via SendInput for direct physical keyboard input (DirectInput compatible for games & native apps).',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'Key name (e.g., "Enter", "Space", "F5", "a")' },
        modifiers: { type: 'array', items: { type: 'string' }, description: 'Modifier keys (e.g., ["ctrl", "alt"])' },
      },
      required: ['key'],
    },
  },
  {
    name: 'omni_windows_clipboard',
    description: 'Reads or writes atomic text from/to the Windows clipboard.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'If provided, writes this text to clipboard; if omitted, reads clipboard' },
      },
    },
  },
  {
    name: 'omni_switch_desktop',
    description: 'Cleanly switches between Windows Virtual Desktops (Regla 18 compliant) without killing apps.',
    inputSchema: {
      type: 'object',
      properties: {
        desktop_id: { type: 'number', description: 'Desktop index (e.g., 0, 1)' },
      },
      required: ['desktop_id'],
    },
  },
];

export const phase4: any[] = [
  {
    name: 'desktop_mouse_move',
    description: 'Smooth human-like Bezier mouse movement to (X, Y) physical coordinates with customizable duration.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        duration: { type: 'number', description: 'Duration in seconds (e.g. 0.25)' },
        smooth: { type: 'boolean' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'desktop_mouse_click',
    description: 'Simulates physical mouse clicks (left, right, middle, double, triple) with realistic intervals.',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
        clicks: { type: 'number' },
      },
    },
  },
  {
    name: 'desktop_mouse_drag',
    description: 'Smoothly drags mouse from (fromX, fromY) to (toX, toY).',
    inputSchema: {
      type: 'object',
      properties: {
        from_x: { type: 'number' },
        from_y: { type: 'number' },
        to_x: { type: 'number' },
        to_y: { type: 'number' },
        duration: { type: 'number' },
      },
      required: ['to_x', 'to_y'],
    },
  },
  {
    name: 'desktop_mouse_scroll',
    description: 'Scrolls mouse wheel by N clicks at optional coordinates.',
    inputSchema: {
      type: 'object',
      properties: {
        clicks: { type: 'number' },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['clicks'],
    },
  },
  {
    name: 'desktop_mouse_pos',
    description: 'Gets current cursor position on Windows desktop.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'desktop_keyboard_type',
    description: 'Types text into active Windows window with stochastic human delay.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        interval: { type: 'number' },
        hwnd: { type: 'number', description: 'Optional window to focus first; if focusing fails nothing is typed (safe).' },
      },
      required: ['text'],
    },
  },
  {
    name: 'desktop_keyboard_hotkey',
    description: 'Sends keyboard hotkey combination (e.g. ["ctrl", "c"], ["alt", "tab"]).',
    inputSchema: {
      type: 'object',
      properties: {
        keys: { type: 'array', items: { type: 'string' } },
      },
      required: ['keys'],
    },
  },
  {
    name: 'desktop_locate_image',
    description: 'OpenCV Template Matching (PyAutoGUI style): finds an image/button template on screen.',
    inputSchema: {
      type: 'object',
      properties: {
        template_path: { type: 'string' },
        confidence: { type: 'number', description: 'Matching threshold (0.0 to 1.0, default 0.8)' },
      },
      required: ['template_path'],
    },
  },
  {
    name: 'desktop_pixel_color',
    description: 'Gets RGB and HEX color of a screen pixel at (x, y).',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'desktop_screenshot_fast',
    description: 'Fast MSS framebuffer desktop capture in sub-15ms returning base64 PNG.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'desktop_window_control',
    description: 'Controls native Windows windows: minimize, maximize, restore, close, focus by HWND.',
    inputSchema: {
      type: 'object',
      properties: {
        hwnd: { type: 'number' },
        subaction: { type: 'string', enum: ['minimize', 'maximize', 'restore', 'close', 'focus'] },
      },
      required: ['hwnd', 'subaction'],
    },
  },
  {
    name: 'desktop_vision_locate_all',
    description: 'OpenCV Template Matching: locates all occurrences of a UI template or icon across the desktop.',
    inputSchema: {
      type: 'object',
      properties: {
        template_path: { type: 'string' },
        confidence: { type: 'number' },
      },
      required: ['template_path'],
    },
  },
  {
    name: 'desktop_bridge_call',
    description: 'REST call to Desktop Bridge (status, click, move, type, switch_desktop).',
    inputSchema: {
      type: 'object',
      properties: {
        method: { type: 'string', enum: ['status', 'click', 'move', 'type', 'switch_desktop'] },
        x: { type: 'number' },
        y: { type: 'number' },
        text: { type: 'string' },
        desktop_id: { type: 'number' },
      },
      required: ['method'],
    },
  },
  {
    name: 'desktop_switch_virtual_desktop',
    description:
      'Windows 10/11 Rule 18 Multi-Desktop Switcher. Safely switches between virtual desktops (1..N) without false window closures.',
    inputSchema: {
      type: 'object',
      properties: {
        desktop_id: { type: 'number', description: 'Target virtual desktop index (1..N)' },
      },
      required: ['desktop_id'],
    },
  },
  {
    name: 'desktop_list_windows_by_desktop',
    description:
      'Enumerates all open windows partitioned by virtual desktop (1..N), accurately identifying cloaked windows in (-32000, -32000) coordinates per Rule 18.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'desktop_focus_uncloak',
    description: 'Safely uncloaks and focuses a window, switching virtual desktops if necessary and restoring foreground visibility.',
    inputSchema: {
      type: 'object',
      properties: {
        hwnd: { type: 'number', description: 'Window HWND handle' },
        target_desktop_id: { type: 'number', description: 'Optional target virtual desktop ID' },
      },
      required: ['hwnd'],
    },
  },
  {
    name: 'desktop_send_scancode',
    description:
      'DirectInput Hardware Scancode Injector (Set 1 / Set 2 with 0xE0 flags). Essential for legacy games (GTA SA Mixed, C&C Generals) and emulators (PCSX2, RPCS3) that ignore synthetic WM_KEYDOWN.',
    inputSchema: {
      type: 'object',
      properties: {
        key_or_chord: {
          type: 'string',
          description: 'Key name (e.g. "Space", "W", "Up") or multi-key chord (e.g. "Ctrl+Alt+Del", "Alt+F4")',
        },
        action: { type: 'string', enum: ['press', 'down', 'up'], default: 'press' },
        duration_ms: { type: 'number', description: 'Key hold duration in milliseconds (default: 50)' },
      },
      required: ['key_or_chord'],
    },
  },
  {
    name: 'desktop_inspect_uia_tree',
    description:
      'Inspects native Windows UIAutomation accessibility hierarchy in sub-50ms (Win32, WPF, UWP, Electron), returning accessible controls without OCR latency.',
    inputSchema: {
      type: 'object',
      properties: {
        hwnd: { type: 'number', description: 'Optional HWND handle to scope tree inspection' },
      },
    },
  },
  {
    name: 'desktop_clipboard_atomic',
    description: 'Atomic read and write to Windows Win32 clipboard with full Unicode UTF-8 support.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['get', 'set'] },
        text: { type: 'string', description: 'Text to copy (required if action is "set")' },
      },
      required: ['action'],
    },
  },
  {
    name: 'desktop_admin_terminal_exec',
    description:
      'Executes administrative commands via AdminTerminalWorker on Power-Grid Terminal Admin port (dynamic terminal_admin port, see hyperion_status), bypassing Windows UIPI (User Interface Privilege Isolation).',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'PowerShell / cmd command line to execute with elevated rights' },
        cwd: { type: 'string', description: 'Optional working directory' },
        shell: { type: 'string', enum: ['cmd', 'powershell'], description: 'Shell to run the command in (default cmd). The result reports whether the worker is really elevated.' },
      },
      required: ['command'],
    },
  },
  {
    name: 'desktop_bridge_status',
    description:
      'Queries the health, active desktop ID, mouse coordinates, and resolution of the Win32 Desktop Bridge (dynamic desktop_bridge port, see hyperion_status).',
    inputSchema: { type: 'object', properties: {} },
  },
];

export const menu: any[] = [
  {
    name: 'omni_desktop_switch',
    description:
      'Windows 10/11 Rule 18 Multi-Desktop Switcher. Safely switches between virtual desktops (1..N) without false window closures.',
    inputSchema: {
      type: 'object',
      properties: { desktop_id: { type: 'number' } },
      required: ['desktop_id'],
    },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
