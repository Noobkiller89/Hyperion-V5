/**
 * 🌐 web.submenu.ts
 * ============================================================================
 * Submenu of tools managed by ChiefWebOfficer (Nivel 2).
 * ============================================================================
 */

import { chiefWebOfficer } from '../../agents/subchiefs/ChiefWebOfficer.js';

export const WEB_SUBMENU_TOOLS = [
  {
    name: 'web_reap_layers',
    description: 'Destroys stale Chrome overlays, timers and MutationObservers.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'web_ensure_overlay',
    description: 'Injects or updates fresh Manus V5 badges overlay.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'web_click_badge',
    description: 'Clicks an active numeric badge [sid] on page.',
    inputSchema: {
      type: 'object',
      properties: { badge_id: { type: 'number' } },
      required: ['badge_id'],
    },
  },
  {
    name: 'web_whatsapp_send',
    description: 'Sends WhatsApp Web message with voucher.',
    inputSchema: {
      type: 'object',
      properties: {
        recipient: { type: 'string' },
        message: { type: 'string' },
        voucher_path: { type: 'string' },
      },
      required: ['recipient', 'message'],
    },
  },
  {
    name: 'web_virtual_chrome_launch',
    description: 'Launches dedicated AI Headless Virtual Chrome on the dynamic virtual_chrome port (see hyperion_status).',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Optional override; defaults to the allocated virtual_chrome port' },
        urls: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'web_virtual_chrome_eval',
    description: 'Executes background script in dedicated AI Headless Virtual Chrome without GUI.',
    inputSchema: {
      type: 'object',
      properties: {
        script: { type: 'string' },
      },
      required: ['script'],
    },
  },
  {
    name: 'web_virtual_chrome_status',
    description: 'Checks status and port of dedicated AI Headless Virtual Chrome.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'web_gmail_send',
    description: 'Sends email via Gmail Web interface in the visible Chrome with toast verification (Rule 15).',
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'string', description: 'Recipient email address' },
        subject: { type: 'string', description: 'Email subject line' },
        body: { type: 'string', description: 'Plain text or HTML email body' },
        attachment_path: { type: 'string', description: 'Optional local file path to attach' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'web_gemini_prompt',
    description: 'Prompts Google Gemini web interface in Chrome and returns complete synthesized response.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'User prompt text to submit to Gemini' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'web_social_publish',
    description: 'Publishes media posts to Meta Business Suite (FB/IG) or TikTok Creator Studio.',
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['meta', 'tiktok'], description: 'Social platform target' },
        caption: { type: 'string', description: 'Post text caption or video title' },
        image_paths: { type: 'array', items: { type: 'string' }, description: 'Image file paths for Meta' },
        video_path: { type: 'string', description: 'Video file path for TikTok (9:16 vertical)' },
      },
      required: ['platform'],
    },
  },
];

export async function handleWebSubmenu(name: string, args: any): Promise<any> {
  switch (name) {
    case 'web_reap_layers':
      return chiefWebOfficer.executeDirective({ action: 'purge_layers' });
    case 'web_ensure_overlay':
      return chiefWebOfficer.executeDirective({ action: 'ensure_overlay' });
    case 'web_click_badge':
      return chiefWebOfficer.executeDirective({ action: 'click_badge', badgeId: args.badge_id });
    case 'web_whatsapp_send':
      return chiefWebOfficer.executeDirective({
        action: 'whatsapp_send',
        recipient: args.recipient,
        message: args.message,
        voucherPath: args.voucher_path,
      });
    case 'web_gmail_send':
      return chiefWebOfficer.executeDirective({
        action: 'gmail_send',
        recipient: args.to,
        subject: args.subject,
        body: args.body,
        voucherPath: args.attachment_path,
      });
    case 'web_gemini_prompt':
      return chiefWebOfficer.executeDirective({
        action: 'gemini_prompt',
        prompt: args.prompt,
      });
    case 'web_social_publish':
      return chiefWebOfficer.executeDirective({
        action: 'social_post',
        platform: args.platform,
        caption: args.caption,
        imagePaths: args.image_paths,
        videoPath: args.video_path,
      });
    case 'web_virtual_chrome_launch':
      return chiefWebOfficer.executeDirective({
        action: 'virtual_chrome_launch',
        port: args.port,
        urls: args.urls,
      });
    case 'web_virtual_chrome_eval':
      return chiefWebOfficer.executeDirective({
        action: 'virtual_chrome_eval',
        script: args.script,
      });
    case 'web_virtual_chrome_status':
      return chiefWebOfficer.executeDirective({
        action: 'virtual_chrome_status',
      });
    default:
      return null;
  }
}
