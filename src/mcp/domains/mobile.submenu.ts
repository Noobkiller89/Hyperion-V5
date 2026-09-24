/**
 * 📱 mobile.submenu.ts
 * ============================================================================
 * Submenu of tools managed by ChiefMobileOfficer (Nivel 2).
 * ============================================================================
 */

import { chiefMobileOfficer } from '../../agents/subchiefs/ChiefMobileOfficer.js';

export const MOBILE_SUBMENU_TOOLS = [
  {
    name: 'mobile_mask_shield',
    description: 'Toggles Zero-Disconnect Stealth Banking Mask (adb_enabled 0).',
    inputSchema: {
      type: 'object',
      properties: {
        enable: { type: 'boolean' },
        target_device: { type: 'string' },
      },
      required: ['enable'],
    },
  },
  {
    name: 'mobile_pull_voucher',
    description: 'Pulls latest WhatsApp voucher into .hyperion/vault/vouchers/.',
    inputSchema: {
      type: 'object',
      properties: { target_device: { type: 'string' } },
    },
  },
  {
    name: 'mobile_sniff_otp',
    description: 'Reads recent 2FA SMS / notification OTP verification code.',
    inputSchema: {
      type: 'object',
      properties: { target_device: { type: 'string' } },
    },
  },
];

export async function handleMobileSubmenu(name: string, args: any): Promise<any> {
  switch (name) {
    case 'mobile_mask_shield':
      return chiefMobileOfficer.executeDirective({
        action: 'mask_shield',
        enableMask: args.enable,
        targetDevice: args.target_device,
      });
    case 'mobile_pull_voucher':
      return chiefMobileOfficer.executeDirective({
        action: 'pull_voucher',
        targetDevice: args.target_device,
      });
    case 'mobile_sniff_otp':
      return chiefMobileOfficer.executeDirective({
        action: 'sniff_otp',
        targetDevice: args.target_device,
      });
    default:
      return null;
  }
}
