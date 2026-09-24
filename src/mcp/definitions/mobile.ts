// Tool schemas: mobile. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

export const core: any[] = [
  {
    name: 'omni_mobile_dump_ui',
    description: 'Dumps the complete UIAutomator2 XML hierarchy of the connected Android device and calculates element bounds.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Optional device serial or wireless target' },
      },
    },
  },
  {
    name: 'omni_mobile_click',
    description: 'Taps an Android element using Dynamic-First (resource-id / text) with coordinate fallback.',
    inputSchema: {
      type: 'object',
      properties: {
        resource_id: { type: 'string', description: 'Target resource ID' },
        text: { type: 'string', description: 'Target button text' },
        x: { type: 'number', description: 'Fallback X coordinate' },
        y: { type: 'number', description: 'Fallback Y coordinate' },
        target: { type: 'string', description: 'Optional device serial' },
      },
    },
  },
  {
    name: 'omni_mobile_pull_file',
    description: 'Directly extracts a file from Android storage (/sdcard/...) to host PC, bypassing app sandbox limits.',
    inputSchema: {
      type: 'object',
      properties: {
        device_path: { type: 'string', description: 'Path on Android (e.g., "/sdcard/Download/receipt.pdf")' },
        local_path: { type: 'string', description: 'Local path on host PC' },
        target: { type: 'string', description: 'Optional device serial' },
      },
      required: ['device_path', 'local_path'],
    },
  },
  {
    name: 'omni_mobile_get_otp',
    description: 'Extracts the most recent 2FA / SMS verification code received on the Android device from system notifications.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Optional device serial' },
      },
    },
  },
];

export const phase4: any[] = [
  {
    name: 'mobile_list_devices',
    description: 'Discovers and lists all connected Android devices (USB, WiFi, Emulators) with connection states and hardware telemetry.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'mobile_get_device_info',
    description: 'Retrieves battery percentage, charging status, display state, resolution, and Android version from the active device.',
    inputSchema: {
      type: 'object',
      properties: {
        target_device: { type: 'string', description: 'Optional device serial' },
      },
    },
  },
  {
    name: 'mobile_read_otp_sms',
    description:
      'Sniffs real-time 2FA verification codes, SMS tokens and banking authorization pins from content://sms/inbox or notification buffers.',
    inputSchema: {
      type: 'object',
      properties: {
        target_device: { type: 'string', description: 'Optional device serial' },
      },
    },
  },
  {
    name: 'mobile_wake_unlock',
    description:
      'Wakes up Android screen and performs swipe unlock sequence. Some ROMs (notably Xiaomi/HyperOS/MIUI) reject ADB input injection outright; on failure the response includes `reason` with the real cause and, when known, which setting to change on the phone.',
    inputSchema: {
      type: 'object',
      properties: {
        target_device: { type: 'string', description: 'Optional device serial' },
      },
    },
  },
  {
    name: 'mobile_artemis_flash',
    description: 'ARTEMIS Flash Runner: Executes fast reactive chain of mobile taps/swipes/text inputs in sub-250ms for transient UI.',
    inputSchema: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: 'Task goal description' },
        actions: { type: 'array', items: { type: 'object' }, description: 'Array of actions (type, target, x, y, text)' },
        target_device: { type: 'string' },
      },
      required: ['goal', 'actions'],
    },
  },
];

export const menu: any[] = [];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
