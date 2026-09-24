// Tool handlers: mobile. Generated from the former giant dispatch switches; edit freely.

import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  omni_mobile_dump_ui: async (args: any, name: string) => {
    {
      const elements = await artemisSuperpowers.dumpUiHierarchy(args?.target as string);
      return { content: [{ type: 'text', text: JSON.stringify({ elements, count: elements.length }, null, 2) }] };
    }
  },

  omni_mobile_click: async (args: any, name: string) => {
    {
      const ok = await artemisSuperpowers.click(
        {
          resourceId: args?.resource_id as string,
          text: args?.text as string,
          coordinates: args?.x && args?.y ? { x: args.x as number, y: args.y as number } : undefined,
        },
        args?.target as string,
      );
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
    }
  },

  omni_mobile_pull_file: async (args: any, name: string) => {
    {
      const ok = await artemisSuperpowers.pullFile(args?.device_path as string, args?.local_path as string, args?.target as string);
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
    }
  },

  omni_mobile_get_otp: async (args: any, name: string) => {
    {
      const otp = await artemisSuperpowers.readRecentSmsOtp(args?.target as string);
      return { content: [{ type: 'text', text: JSON.stringify({ otp }, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  mobile_list_devices: async (args: any, name: string) => {
    {
      const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
      const devices = await artemisSuperpowers.listDevices();
      return { success: true, count: devices.length, devices };
    }
  },

  mobile_get_device_info: async (args: any, name: string) => {
    {
      const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
      const info = await artemisSuperpowers.getDeviceTelemetry(args.target_device);
      return { success: Boolean(info), info };
    }
  },

  mobile_read_otp_sms: async (args: any, name: string) => {
    {
      const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
      const otp = await artemisSuperpowers.getFullOtpInfo(args.target_device);
      return { success: Boolean(otp), otp };
    }
  },

  mobile_wake_unlock: async (args: any, name: string) => {
    {
      const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
      const { deviceManager } = await import('../../mobile/DeviceManager.js');
      const ok = await artemisSuperpowers.wakeAndUnlock(args.target_device);
      return ok ? { success: true } : { success: false, reason: deviceManager.getLastWakeDiagnostic() };
    }
  },

  mobile_artemis_flash: async (args: any, name: string) => {
    {
      const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
      const result = await artemisSuperpowers.runArtemisFlash(args.goal, args.actions, args.target_device);
      return result;
    }
  },
};
