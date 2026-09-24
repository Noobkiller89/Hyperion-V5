export const state = {
  surfaces: {
    chrome: { state: 'connecting', port: null, latencyMs: 0, badges: [] },
    desktop: { state: 'connecting', port: null, latencyMs: 0 },
    mobile: { state: 'connecting', port: null, latencyMs: 0 },
  },
  ports: {
    mission_control: null,
    desktop_bridge: null,
    chrome_cdp: null,
    android_adb: null,
  },
  telemetry: {
    uptimeSeconds: 0,
    memory: { heapUsedMb: 0, rssMb: 0 },
    stats: { totalMacroExecutions: 0, tokenSavingsAccumulated: 0 },
  },
  logs: [],
  macros: [],
  activeViewport: 'chrome',
  listeners: [],

  subscribe(fn) {
    this.listeners.push(fn);
  },

  notify() {
    this.listeners.forEach((fn) => fn(this));
  },

  updateTelemetry(t) {
    if (!t) return;
    this.telemetry = { ...this.telemetry, ...t };
    if (t.surfaces) {
      this.surfaces = { ...this.surfaces, ...t.surfaces };
    }
    if (t.ports) {
      this.ports = { ...this.ports, ...t.ports };
    }
    this.notify();
  },

  addLog(level, category, message) {
    const entry = {
      id: Math.random().toString(36).substring(2, 9),
      time: new Date().toLocaleTimeString(),
      level,
      category,
      message,
    };
    this.logs.unshift(entry);
    if (this.logs.length > 100) this.logs.pop();
    this.notify();
  },
};
