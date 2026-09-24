/**
 * 🎮 ScancodeTranslator.ts
 * ============================================================================
 * Hardware DirectInput Scancode Dictionary & Keyboard Translator for Hyperion V5.
 * 
 * Supports Set 1 and Set 2 DirectInput scancodes with extended flag (0xE0) handling.
 * Crucial for legacy DirectX 8/9/11 titles (GTA SA Mixed, C&C Generals, NFS)
 * and console emulators (PCSX2, RPCS3, DuckStation) that discard synthetic WM_KEYDOWN.
 * ============================================================================
 */

export interface ScancodeEntry {
  key: string;
  scancode: number;
  isExtended: boolean;
  vkCode: number;
  description: string;
}

export interface SendInputPayload {
  scancode: number;
  flags: number;
  action: 'press' | 'down' | 'up';
  durationMs: number;
  rawKey: string;
}

// Win32 SendInput KEYEVENTF flags
export const KEYEVENTF_EXTENDEDKEY = 0x0001;
export const KEYEVENTF_KEYUP = 0x0002;
export const KEYEVENTF_UNICODE = 0x0004;
export const KEYEVENTF_SCANCODE = 0x0008;

export class ScancodeTranslator {
  private static readonly SCANCODE_MAP: Record<string, ScancodeEntry> = {
    // Alphanumerics - Letters (Set 1 Make codes)
    a: { key: 'a', scancode: 0x1e, isExtended: false, vkCode: 0x41, description: 'Key A' },
    b: { key: 'b', scancode: 0x30, isExtended: false, vkCode: 0x42, description: 'Key B' },
    c: { key: 'c', scancode: 0x2e, isExtended: false, vkCode: 0x43, description: 'Key C' },
    d: { key: 'd', scancode: 0x20, isExtended: false, vkCode: 0x44, description: 'Key D' },
    e: { key: 'e', scancode: 0x12, isExtended: false, vkCode: 0x45, description: 'Key E' },
    f: { key: 'f', scancode: 0x21, isExtended: false, vkCode: 0x46, description: 'Key F' },
    g: { key: 'g', scancode: 0x22, isExtended: false, vkCode: 0x47, description: 'Key G' },
    h: { key: 'h', scancode: 0x23, isExtended: false, vkCode: 0x48, description: 'Key H' },
    i: { key: 'i', scancode: 0x17, isExtended: false, vkCode: 0x49, description: 'Key I' },
    j: { key: 'j', scancode: 0x24, isExtended: false, vkCode: 0x4a, description: 'Key J' },
    k: { key: 'k', scancode: 0x25, isExtended: false, vkCode: 0x4b, description: 'Key K' },
    l: { key: 'l', scancode: 0x26, isExtended: false, vkCode: 0x4c, description: 'Key L' },
    m: { key: 'm', scancode: 0x32, isExtended: false, vkCode: 0x4d, description: 'Key M' },
    n: { key: 'n', scancode: 0x31, isExtended: false, vkCode: 0x4e, description: 'Key N' },
    o: { key: 'o', scancode: 0x18, isExtended: false, vkCode: 0x4f, description: 'Key O' },
    p: { key: 'p', scancode: 0x19, isExtended: false, vkCode: 0x50, description: 'Key P' },
    q: { key: 'q', scancode: 0x10, isExtended: false, vkCode: 0x51, description: 'Key Q' },
    r: { key: 'r', scancode: 0x13, isExtended: false, vkCode: 0x52, description: 'Key R' },
    s: { key: 's', scancode: 0x1f, isExtended: false, vkCode: 0x53, description: 'Key S' },
    t: { key: 't', scancode: 0x14, isExtended: false, vkCode: 0x54, description: 'Key T' },
    u: { key: 'u', scancode: 0x16, isExtended: false, vkCode: 0x55, description: 'Key U' },
    v: { key: 'v', scancode: 0x2f, isExtended: false, vkCode: 0x56, description: 'Key V' },
    w: { key: 'w', scancode: 0x11, isExtended: false, vkCode: 0x57, description: 'Key W' },
    x: { key: 'x', scancode: 0x2d, isExtended: false, vkCode: 0x58, description: 'Key X' },
    y: { key: 'y', scancode: 0x15, isExtended: false, vkCode: 0x59, description: 'Key Y' },
    z: { key: 'z', scancode: 0x2c, isExtended: false, vkCode: 0x5a, description: 'Key Z' },

    // Numbers (Top Row)
    '1': { key: '1', scancode: 0x02, isExtended: false, vkCode: 0x31, description: '1 Key' },
    '2': { key: '2', scancode: 0x03, isExtended: false, vkCode: 0x32, description: '2 Key' },
    '3': { key: '3', scancode: 0x04, isExtended: false, vkCode: 0x33, description: '3 Key' },
    '4': { key: '4', scancode: 0x05, isExtended: false, vkCode: 0x34, description: '4 Key' },
    '5': { key: '5', scancode: 0x06, isExtended: false, vkCode: 0x35, description: '5 Key' },
    '6': { key: '6', scancode: 0x07, isExtended: false, vkCode: 0x36, description: '6 Key' },
    '7': { key: '7', scancode: 0x08, isExtended: false, vkCode: 0x37, description: '7 Key' },
    '8': { key: '8', scancode: 0x09, isExtended: false, vkCode: 0x38, description: '8 Key' },
    '9': { key: '9', scancode: 0x0a, isExtended: false, vkCode: 0x39, description: '9 Key' },
    '0': { key: '0', scancode: 0x0b, isExtended: false, vkCode: 0x30, description: '0 Key' },

    // Function Keys
    f1: { key: 'f1', scancode: 0x3b, isExtended: false, vkCode: 0x70, description: 'F1' },
    f2: { key: 'f2', scancode: 0x3c, isExtended: false, vkCode: 0x71, description: 'F2' },
    f3: { key: 'f3', scancode: 0x3d, isExtended: false, vkCode: 0x72, description: 'F3' },
    f4: { key: 'f4', scancode: 0x3e, isExtended: false, vkCode: 0x73, description: 'F4' },
    f5: { key: 'f5', scancode: 0x3f, isExtended: false, vkCode: 0x74, description: 'F5' },
    f6: { key: 'f6', scancode: 0x40, isExtended: false, vkCode: 0x75, description: 'F6' },
    f7: { key: 'f7', scancode: 0x41, isExtended: false, vkCode: 0x76, description: 'F7' },
    f8: { key: 'f8', scancode: 0x42, isExtended: false, vkCode: 0x77, description: 'F8' },
    f9: { key: 'f9', scancode: 0x43, isExtended: false, vkCode: 0x78, description: 'F9' },
    f10: { key: 'f10', scancode: 0x44, isExtended: false, vkCode: 0x79, description: 'F10' },
    f11: { key: 'f11', scancode: 0x57, isExtended: false, vkCode: 0x7a, description: 'F11' },
    f12: { key: 'f12', scancode: 0x58, isExtended: false, vkCode: 0x7b, description: 'F12' },

    // Primary Control / Editing Keys
    escape: { key: 'escape', scancode: 0x01, isExtended: false, vkCode: 0x1b, description: 'Escape' },
    esc: { key: 'esc', scancode: 0x01, isExtended: false, vkCode: 0x1b, description: 'Escape' },
    enter: { key: 'enter', scancode: 0x1c, isExtended: false, vkCode: 0x0d, description: 'Enter' },
    return: { key: 'return', scancode: 0x1c, isExtended: false, vkCode: 0x0d, description: 'Return' },
    space: { key: 'space', scancode: 0x39, isExtended: false, vkCode: 0x20, description: 'Spacebar' },
    tab: { key: 'tab', scancode: 0x0f, isExtended: false, vkCode: 0x09, description: 'Tab' },
    backspace: { key: 'backspace', scancode: 0x0e, isExtended: false, vkCode: 0x08, description: 'Backspace' },
    capslock: { key: 'capslock', scancode: 0x3a, isExtended: false, vkCode: 0x14, description: 'Caps Lock' },

    // Modifiers (Left / Right distinction)
    shift: { key: 'shift', scancode: 0x2a, isExtended: false, vkCode: 0x10, description: 'Left Shift' },
    lshift: { key: 'lshift', scancode: 0x2a, isExtended: false, vkCode: 0xa0, description: 'Left Shift' },
    rshift: { key: 'rshift', scancode: 0x36, isExtended: false, vkCode: 0xa1, description: 'Right Shift' },
    ctrl: { key: 'ctrl', scancode: 0x1d, isExtended: false, vkCode: 0x11, description: 'Left Control' },
    lctrl: { key: 'lctrl', scancode: 0x1d, isExtended: false, vkCode: 0xa2, description: 'Left Control' },
    rctrl: { key: 'rctrl', scancode: 0x1d, isExtended: true, vkCode: 0xa3, description: 'Right Control (Extended)' },
    alt: { key: 'alt', scancode: 0x38, isExtended: false, vkCode: 0x12, description: 'Left Alt' },
    lalt: { key: 'lalt', scancode: 0x38, isExtended: false, vkCode: 0xa4, description: 'Left Alt' },
    ralt: { key: 'ralt', scancode: 0x38, isExtended: true, vkCode: 0xa5, description: 'Right Alt / AltGr (Extended)' },
    win: { key: 'win', scancode: 0x5b, isExtended: true, vkCode: 0x5b, description: 'Left Windows (Extended)' },
    lwin: { key: 'lwin', scancode: 0x5b, isExtended: true, vkCode: 0x5b, description: 'Left Windows (Extended)' },
    rwin: { key: 'rwin', scancode: 0x5c, isExtended: true, vkCode: 0x5c, description: 'Right Windows (Extended)' },

    // Arrow Keys (Extended 0xE0 Set)
    up: { key: 'up', scancode: 0x48, isExtended: true, vkCode: 0x26, description: 'Up Arrow' },
    down: { key: 'down', scancode: 0x50, isExtended: true, vkCode: 0x28, description: 'Down Arrow' },
    left: { key: 'left', scancode: 0x4b, isExtended: true, vkCode: 0x25, description: 'Left Arrow' },
    right: { key: 'right', scancode: 0x4d, isExtended: true, vkCode: 0x27, description: 'Right Arrow' },

    // Navigation & Editing Cluster (Extended 0xE0 Set)
    insert: { key: 'insert', scancode: 0x52, isExtended: true, vkCode: 0x2d, description: 'Insert' },
    delete: { key: 'delete', scancode: 0x53, isExtended: true, vkCode: 0x2e, description: 'Delete' },
    del: { key: 'del', scancode: 0x53, isExtended: true, vkCode: 0x2e, description: 'Delete' },
    home: { key: 'home', scancode: 0x47, isExtended: true, vkCode: 0x24, description: 'Home' },
    end: { key: 'end', scancode: 0x4f, isExtended: true, vkCode: 0x23, description: 'End' },
    pageup: { key: 'pageup', scancode: 0x49, isExtended: true, vkCode: 0x21, description: 'Page Up' },
    pgup: { key: 'pgup', scancode: 0x49, isExtended: true, vkCode: 0x21, description: 'Page Up' },
    pagedown: { key: 'pagedown', scancode: 0x51, isExtended: true, vkCode: 0x22, description: 'Page Down' },
    pgdn: { key: 'pgdn', scancode: 0x51, isExtended: true, vkCode: 0x22, description: 'Page Down' },

    // Punctuation & Symbols
    minus: { key: 'minus', scancode: 0x0c, isExtended: false, vkCode: 0xbd, description: 'Minus / Dash' },
    '-': { key: '-', scancode: 0x0c, isExtended: false, vkCode: 0xbd, description: 'Minus / Dash' },
    equals: { key: 'equals', scancode: 0x0d, isExtended: false, vkCode: 0xbb, description: 'Equals' },
    '=': { key: '=', scancode: 0x0d, isExtended: false, vkCode: 0xbb, description: 'Equals' },
    bracketleft: { key: 'bracketleft', scancode: 0x1a, isExtended: false, vkCode: 0xdb, description: 'Left Bracket [' },
    '[': { key: '[', scancode: 0x1a, isExtended: false, vkCode: 0xdb, description: 'Left Bracket [' },
    bracketright: { key: 'bracketright', scancode: 0x1b, isExtended: false, vkCode: 0xdd, description: 'Right Bracket ]' },
    ']': { key: ']', scancode: 0x1b, isExtended: false, vkCode: 0xdd, description: 'Right Bracket ]' },
    semicolon: { key: 'semicolon', scancode: 0x27, isExtended: false, vkCode: 0xba, description: 'Semicolon ;' },
    ';': { key: ';', scancode: 0x27, isExtended: false, vkCode: 0xba, description: 'Semicolon ;' },
    quote: { key: 'quote', scancode: 0x28, isExtended: false, vkCode: 0xde, description: 'Quote \'' },
    "'": { key: "'", scancode: 0x28, isExtended: false, vkCode: 0xde, description: 'Quote \'' },
    backslash: { key: 'backslash', scancode: 0x2b, isExtended: false, vkCode: 0xdc, description: 'Backslash \\' },
    '\\': { key: '\\', scancode: 0x2b, isExtended: false, vkCode: 0xdc, description: 'Backslash \\' },
    comma: { key: 'comma', scancode: 0x33, isExtended: false, vkCode: 0xbc, description: 'Comma ,' },
    ',': { key: ',', scancode: 0x33, isExtended: false, vkCode: 0xbc, description: 'Comma ,' },
    period: { key: 'period', scancode: 0x34, isExtended: false, vkCode: 0xbe, description: 'Period .' },
    '.': { key: '.', scancode: 0x34, isExtended: false, vkCode: 0xbe, description: 'Period .' },
    slash: { key: 'slash', scancode: 0x35, isExtended: false, vkCode: 0xbf, description: 'Slash /' },
    '/': { key: '/', scancode: 0x35, isExtended: false, vkCode: 0xbf, description: 'Slash /' },
  };

  /**
   * Translate a human or symbolic key name into a hardware scancode entry.
   */
  public static translateKey(key: string): ScancodeEntry {
    const normalized = key.toLowerCase().trim();
    const entry = this.SCANCODE_MAP[normalized];
    if (entry) {
      return entry;
    }

    // Fallback: character code approximation
    const charCode = normalized.charCodeAt(0) || 0;
    return {
      key: normalized,
      scancode: charCode,
      isExtended: false,
      vkCode: charCode,
      description: `Unknown Key (${normalized})`,
    };
  }

  /**
   * Parse a chord string like 'Ctrl+Alt+Del' or 'Shift+W' into ordered ScancodeEntry array.
   */
  public static parseChord(chord: string): ScancodeEntry[] {
    const parts = chord.split('+').map((p) => p.trim());
    return parts.map((p) => this.translateKey(p));
  }

  /**
   * Convert key + action into a SendInput hardware scancode payload.
   */
  public static toSendInputPayload(
    key: string,
    action: 'press' | 'down' | 'up' = 'press',
    durationMs = 50
  ): SendInputPayload {
    const entry = this.translateKey(key);
    let flags = KEYEVENTF_SCANCODE;

    if (entry.isExtended) {
      flags |= KEYEVENTF_EXTENDEDKEY;
    }
    if (action === 'up') {
      flags |= KEYEVENTF_KEYUP;
    }

    return {
      scancode: entry.scancode,
      flags,
      action,
      durationMs,
      rawKey: key,
    };
  }

  /**
   * Check whether a given key requires KEYEVENTF_EXTENDEDKEY (0xE0 prefix).
   */
  public static isExtendedKey(key: string): boolean {
    return this.translateKey(key).isExtended;
  }

  /**
   * Reverse lookup: find entry by hardware scancode and extended flag.
   */
  public static findByScancode(scancode: number, isExtended = false): ScancodeEntry | null {
    for (const entry of Object.values(this.SCANCODE_MAP)) {
      if (entry.scancode === scancode && entry.isExtended === isExtended) {
        return entry;
      }
    }
    return null;
  }
}
