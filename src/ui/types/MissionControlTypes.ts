export type SurfaceType = 'chrome' | 'desktop' | 'mobile';

// Extra viewports the frame-streaming endpoint serves that are NOT one of the 3 health-tracked
// Trinity surfaces above (desktop_virtual/chrome_virtual are the AI's own sandboxed instances of
// the desktop/chrome surfaces, not separate domains with their own health record).
export type StreamSurface = SurfaceType | 'desktop_virtual' | 'chrome_virtual';

export type SurfaceState = 'online' | 'offline' | 'degraded' | 'connecting';

export interface SurfaceConnectionStatus {
  surface: SurfaceType;
  state: SurfaceState;
  port?: number;
  latencyMs: number;
  details?: Record<string, any>;
  lastSeen: number;
}

export interface SystemTelemetry {
  timestamp: number;
  uptimeSeconds: number;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    externalMb: number;
  };
  cpu: {
    user: number;
    system: number;
  };
  surfaces: Record<SurfaceType, SurfaceConnectionStatus>;
  ports: {
    chrome_cdp: number;
    desktop_bridge: number;
    mission_control: number;
    adb: number;
  };
  stats: {
    activeSessions: number;
    totalScreenshotsCaptured: number;
    totalMacroExecutions: number;
    tokenSavingsAccumulated: number;
  };
  tokenMetrics?: any;
}

export interface SurfaceFrame {
  surface: StreamSurface;
  timestamp: number;
  format: 'jpeg' | 'png';
  dataUrl: string; // base64 data:image/...
  /** Size of the surface in its own CLICK coordinates (CSS px for Chrome, screen px otherwise). */
  width: number;
  height: number;
  badges?: Array<{
    sid: number;
    tag: string;
    text: string;
    center: { x: number; y: number };
  }>;
  /** Manus overlay pause state, read back live — the user can also toggle it from the on-page button. */
  manusPaused?: boolean;
}

export interface TacticalMacro {
  id: string;
  name: string;
  category: 'web' | 'desktop' | 'mobile' | 'enterprise' | 'games' | 'workflow';
  description: string;
  icon: string;
  command: string;
  paramsSchema?: Record<string, { type: 'string' | 'number' | 'boolean'; label: string; default?: any }>;
}

export interface PortReconfigPayload {
  chrome_cdp?: number;
  desktop_bridge?: number;
  mission_control?: number;
}

export interface BadgeClickPayload {
  sid: number;
}

export interface CoordinateClickPayload {
  surface: SurfaceType;
  /** Surface coordinates, or nx/ny: 0..1 of the frame, converted with the frame's real size. */
  x?: number;
  y?: number;
  nx?: number;
  ny?: number;
  button?: 'left' | 'right' | 'middle';
}

export interface TerminalLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  category: string;
  message: string;
  meta?: any;
}
