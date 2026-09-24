/**
 * 🖥️ desktop.submenu.ts
 * ============================================================================
 * Submenu of tools managed by ChiefDesktopOfficer (Nivel 2).
 * ============================================================================
 */

import { chiefDesktopOfficer } from '../../agents/subchiefs/ChiefDesktopOfficer.js';

export const DESKTOP_SUBMENU_TOOLS = [
  {
    name: 'desktop_switch_virtual_desktop',
    description: 'Switches to virtual desktop 1..N (Rule 18).',
    inputSchema: {
      type: 'object',
      properties: { desktop_id: { type: 'number' } },
      required: ['desktop_id'],
    },
  },
  {
    name: 'desktop_send_scancode',
    description: 'Dispatches DirectInput hardware scancode for games/emulators.',
    inputSchema: {
      type: 'object',
      properties: {
        key_or_chord: { type: 'string' },
        action: { type: 'string', enum: ['press', 'down', 'up'], default: 'press' },
        duration_ms: { type: 'number' },
      },
      required: ['key_or_chord'],
    },
  },
  {
    name: 'desktop_clean_janitor',
    description: 'Kills orphaned zombie processes and sanitizes ANSI buffers.',
    inputSchema: { type: 'object', properties: {} },
  },
];

export async function handleDesktopSubmenu(name: string, args: any): Promise<any> {
  switch (name) {
    case 'desktop_switch_virtual_desktop':
      return chiefDesktopOfficer.executeDirective({ action: 'switch_desktop', desktopId: args.desktop_id });
    case 'desktop_send_scancode':
      return chiefDesktopOfficer.executeDirective({
        action: 'scancode',
        keyOrChord: args.key_or_chord,
        keyAction: args.action,
        durationMs: args.duration_ms,
      });
    case 'desktop_clean_janitor':
      return chiefDesktopOfficer.executeDirective({ action: 'clean_processes' });
    default:
      return null;
  }
}
