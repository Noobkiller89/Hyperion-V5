// Tool handlers: desktop. Generated from the former giant dispatch switches; edit freely.

import { chiefDesktopOfficer } from '../../agents/subchiefs/ChiefDesktopOfficer.js';

import { pyAutoGuiEngine } from '../../desktop/PyAutoGuiEngine.js';
import { win32Superpowers } from '../../desktop/Win32Superpowers.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  omni_windows_list: async (args: any, name: string) => {
    {
      const windows = await win32Superpowers.listWindowsStrict();
      return { content: [{ type: 'text', text: JSON.stringify({ windows, count: windows.length }, null, 2) }] };
    }
  },

  omni_windows_focus: async (args: any, name: string) => {
    {
      const ok = await win32Superpowers.focusWindow(args?.hwnd as number);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, hwnd: args?.hwnd }, null, 2) }] };
    }
  },

  omni_windows_click: async (args: any, name: string) => {
    {
      const ok = await win32Superpowers.click(args?.x as number, args?.y as number, args?.button as string);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, x: args?.x, y: args?.y }, null, 2) }] };
    }
  },

  omni_windows_press: async (args: any, name: string) => {
    {
      const ok = await win32Superpowers.sendHardwareScancode(args?.key as string, args?.modifiers as string[]);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, key: args?.key }, null, 2) }] };
    }
  },

  omni_windows_clipboard: async (args: any, name: string) => {
    {
      if (args?.text !== undefined) {
        const ok = await win32Superpowers.setClipboard(args.text as string);
        return { content: [{ type: 'text', text: JSON.stringify({ success: ok, action: 'set' }, null, 2) }] };
      }
      const text = await win32Superpowers.getClipboard();
      return { content: [{ type: 'text', text: JSON.stringify({ text, action: 'get' }, null, 2) }] };
    }
  },

  omni_switch_desktop: async (args: any, name: string) => {
    {
      const ok = await win32Superpowers.switchDesktop(args?.desktop_id as number);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok, desktop_id: args?.desktop_id }, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  desktop_mouse_move: async (args: any, name: string) => {
    return pyAutoGuiEngine.mouseMove(args.x, args.y, args.duration, args.smooth);
  },

  desktop_mouse_click: async (args: any, name: string) => {
    return { success: await pyAutoGuiEngine.mouseClick(args.x, args.y, args.button, args.clicks) };
  },

  desktop_mouse_drag: async (args: any, name: string) => {
    return { success: await pyAutoGuiEngine.mouseDrag(args.from_x, args.from_y, args.to_x, args.to_y, args.duration) };
  },

  desktop_mouse_scroll: async (args: any, name: string) => {
    return { success: await pyAutoGuiEngine.mouseScroll(args.clicks, args.x, args.y) };
  },

  desktop_mouse_pos: async (args: any, name: string) => {
    return pyAutoGuiEngine.getMousePosition();
  },

  desktop_keyboard_type: async (args: any, name: string) => {
    {
      // Typing goes to whatever window has focus. With hwnd we focus it first and refuse to type if that fails,
      // instead of sending keystrokes to the wrong app.
      if (args.hwnd !== undefined) {
        const { win32Superpowers } = await import('../../desktop/Win32Superpowers.js');
        const focused = await win32Superpowers.focusWindow(Number(args.hwnd));
        if (!focused)
          throw new Error(`Could not focus window ${args.hwnd}; nothing was typed. Retry, or omit hwnd to type into the current window.`);
        await new Promise((r) => setTimeout(r, 300));
      }
      return { success: await pyAutoGuiEngine.keyboardType(args.text, args.interval) };
    }
  },

  desktop_keyboard_hotkey: async (args: any, name: string) => {
    return { success: await pyAutoGuiEngine.keyboardHotkey(args.keys) };
  },

  desktop_locate_image: async (args: any, name: string) => {
    return pyAutoGuiEngine.locateImage(args.template_path, args.confidence);
  },

  desktop_pixel_color: async (args: any, name: string) => {
    return pyAutoGuiEngine.getPixelColor(args.x, args.y);
  },

  desktop_screenshot_fast: async (args: any, name: string) => {
    {
      const shot = await pyAutoGuiEngine.screenshotFast();
      if (args?.raw === true) return shot;
      // A raw 1920x1080 PNG as base64 is ~850k characters (hundreds of thousands of tokens): return a light file instead.
      const { lightenImage } = await import('../../vision/LightImage.js');
      const light = await lightenImage(Buffer.from(shot.base64, 'base64'), {
        label: 'desktop',
        maxSide: args?.max_side,
        region: args?.region,
      });
      return { ...light, note: 'Light JPEG (see omni_shot). Pass raw:true only if you really need the full base64 image.' };
    }
  },

  desktop_window_control: async (args: any, name: string) => {
    return { success: await pyAutoGuiEngine.windowControl(args.hwnd, args.subaction) };
  },

  desktop_vision_locate_all: async (args: any, name: string) => {
    {
      const { desktopVisionEngine } = await import('../../desktop/DesktopVisionEngine.js');
      return desktopVisionEngine.locateAllOnScreen(args.template_path, args.confidence);
    }
  },

  desktop_bridge_call: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      if (args.method === 'status') return desktopBridgeClient.getStatus();
      if (args.method === 'click') return desktopBridgeClient.click(args.x, args.y);
      if (args.method === 'move') return desktopBridgeClient.moveTo(args.x, args.y);
      if (args.method === 'type') return desktopBridgeClient.typeText(args.text);
      if (args.method === 'switch_desktop') return desktopBridgeClient.switchDesktop(args.desktop_id);
      throw new Error(`Unknown bridge method: ${args.method}`);
    }
  },

  desktop_switch_virtual_desktop: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      const success = await desktopBridgeClient.switchDesktop(args.desktop_id);
      return { success, desktop_id: args.desktop_id };
    }
  },

  desktop_send_scancode: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      const success = await desktopBridgeClient.pressScancode(args.key_or_chord, args.action || 'press', args.duration_ms || 50);
      return { success, key: args.key_or_chord, action: args.action || 'press' };
    }
  },

  desktop_list_windows_by_desktop: async (args: any, name: string) => {
    {
      const { win32Superpowers } = await import('../../desktop/Win32Superpowers.js');
      const partitioned = await win32Superpowers.getWindowsPartitioned();
      return { success: true, desktops: partitioned };
    }
  },

  desktop_focus_uncloak: async (args: any, name: string) => {
    {
      const { win32Superpowers } = await import('../../desktop/Win32Superpowers.js');
      // target_desktop_id was declared in the schema but never read — the
      // caller-requested override was silently a no-op (focusWindow only
      // auto-detects the window's OWN recorded desktop internally).
      if (args.target_desktop_id !== undefined) {
        await win32Superpowers.switchDesktop(args.target_desktop_id);
      }
      const success = await win32Superpowers.focusWindow(args.hwnd);
      return { success, hwnd: args.hwnd, target_desktop_id: args.target_desktop_id };
    }
  },

  desktop_inspect_uia_tree: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      const tree = await desktopBridgeClient.getUiaTree(args.hwnd);
      return { success: Boolean(tree), tree };
    }
  },

  desktop_clipboard_atomic: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      if (args.action === 'set') {
        const ok = await desktopBridgeClient.setClipboard(args.text || '');
        return { success: ok, text: args.text };
      }
      const text = await desktopBridgeClient.getClipboard();
      return { success: true, text };
    }
  },

  desktop_admin_terminal_exec: async (args: any, name: string) => {
    {
      const { adminTerminalWorker } = await import('../../terminal/AdminTerminalWorker.js');
      const result = await adminTerminalWorker.executeCommand(args.command, args.cwd, args.shell === 'powershell' ? 'powershell' : 'cmd');
      return result;
    }
  },

  desktop_bridge_status: async (args: any, name: string) => {
    {
      const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
      return desktopBridgeClient.getStatus();
    }
  },

  omni_desktop_switch: async (args: any, name: string) => {
    return chiefDesktopOfficer.executeDirective({
      action: 'switch_desktop',
      desktopId: args.desktop_id,
    });
  },
};
