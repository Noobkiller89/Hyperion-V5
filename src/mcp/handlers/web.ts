// Tool handlers: web. Generated from the former giant dispatch switches; edit freely.

import { chiefWebOfficer } from '../../agents/subchiefs/ChiefWebOfficer.js';
import { cdpNativeTools } from '../../browser/CdpNativeTools.js';
import { cdpSuperpowers } from '../../browser/CdpSuperpowers.js';
import { browserOverlayTools } from '../../browser/tools/BrowserOverlayTools.js';

import { surfaceRouter } from '../../core/SurfaceRouter.js';

import { artemisSuperpowers } from '../../mobile/ArtemisSuperpowers.js';
import { antiSelfDeception } from '../../overlay/AntiSelfDeception.js';
import { manusOverlayEngine } from '../../overlay/ManusOverlayEngine.js';

import { semanticVectorVisionEngine } from '../../vision/SemanticVectorVisionEngine.js';

import path from 'node:path';

export type Handler = (args: any, name: string) => Promise<any>;

/** Handlers that already return an MCP result ({ content: [...] }). */
export const mcpHandlers: Record<string, Handler> = {
  omni_shot: async (args: any, name: string) => {
    {
      const surface = args?.surface as string;
      let out: any;
      if (surface === 'web') {
        const { webAction } = await import('../../browser/tools/WebActions.js');
        out = await webAction({
          action: 'shot',
          profile: args?.profile as string,
          target: args?.target as any,
          max_side: args?.max_side as number,
          region: args?.region as any,
          grid: args?.grid as boolean | undefined,
        });
      } else {
        const { lightenImage } = await import('../../vision/LightImage.js');
        const { clickMatrix } = await import('../../vision/ClickMatrix.js');
        let base64 = '';
        // Size of the surface in its own CLICK coordinates, when it differs from the image's pixels
        // (e.g. a bridge that captures at a different DPI than it clicks).
        let clickSpace: { width?: number; height?: number; left?: number; top?: number } = {};
        if (surface === 'desktop') {
          const { desktopBridgeClient } = await import('../../desktop/DesktopBridgeClient.js');
          const cap: any = await desktopBridgeClient.screenshot();
          base64 = cap.base64;
          clickSpace = { width: cap.width, height: cap.height, left: cap.left, top: cap.top };
        } else if (surface === 'mobile') {
          const { artemisSuperpowers } = await import('../../mobile/ArtemisSuperpowers.js');
          base64 = await artemisSuperpowers.screenshot(args?.device as string | undefined);
        } else {
          throw new Error('surface must be web, desktop or mobile.');
        }
        if (!base64) throw new Error(`No screenshot came back from the ${surface} surface.`);
        const grid = args?.grid !== false;
        const shot = await lightenImage(Buffer.from(base64, 'base64'), {
          label: surface,
          maxSide: args?.max_side as number,
          region: args?.region as any,
          grid,
        });
        const g = shot.geometry;
        const kx = clickSpace.width ? clickSpace.width / g.sourceSize.width : 1;
        const ky = clickSpace.height ? clickSpace.height / g.sourceSize.height : 1;
        const frame = clickMatrix.register({
          surface,
          image: g.image,
          source: {
            x: (clickSpace.left || 0) + g.crop.x * kx,
            y: (clickSpace.top || 0) + g.crop.y * ky,
            width: g.crop.width * kx,
            height: g.crop.height * ky,
          },
          target: surface === 'mobile' ? { device: args?.device as string | undefined } : undefined,
        });
        const { geometry: _geometry, ...rest } = shot;
        out = {
          surface,
          ...rest,
          ...(grid ? clickMatrix.describe(frame) : { frame: frame.id }),
          note: 'Read the file only if the text tools are not enough. To see detail pass region instead of a bigger max_side.',
        };
      }
      return { content: [{ type: 'text', text: JSON.stringify(out) }] };
    }
  },

  omni_web: async (args: any, name: string) => {
    {
      const { webAction } = await import('../../browser/tools/WebActions.js');
      const out = await webAction(args as any);
      return { content: [{ type: 'text', text: JSON.stringify(out) }] };
    }
  },

  omni_flow: async (args: any, name: string) => {
    {
      const { flowRecorder } = await import('../../browser/FlowRecorder.js');
      const { agentProfileManager } = await import('../../browser/AgentProfiles.js');
      let out: any;
      switch (args?.action) {
        case 'start': {
          const target = await agentProfileManager.resolveTarget(args?.profile as string | undefined);
          out = flowRecorder.start(target.profile, String(args?.name || 'flow'));
          break;
        }
        case 'stop': {
          const target = await agentProfileManager.resolveTarget(args?.profile as string | undefined);
          const stopped = flowRecorder.stop(target.profile);
          out = stopped
            ? {
                ...stopped,
                ...(stopped.steps >= 3
                  ? {
                      hint: `Repeatable? Save it as a playbook: omni_flow {action:'to_playbook', id:'${stopped.id}', name:'<short_name>'}. Next time omni_suggest will offer it.`,
                    }
                  : {}),
              }
            : { note: 'No flow was being recorded for that profile.' };
          break;
        }
        case 'read':
          out = flowRecorder.read(String(args?.id), args?.detail === true);
          break;
        case 'to_playbook':
          out = flowRecorder.toPlaybook(String(args?.id), String(args?.name || ''), (args?.surface as string) || 'web');
          break;
        case 'shot':
          out = { file: flowRecorder.thumbPath(String(args?.id), String(args?.step).padStart(3, '0') + '.jpg') };
          break;
        default:
          out = { flows: flowRecorder.list() };
      }
      return { content: [{ type: 'text', text: JSON.stringify(out) }] };
    }
  },

  omni_agent_profile: async (args: any, name: string) => {
    {
      const { agentProfileManager } = await import('../../browser/AgentProfiles.js');
      const name = String(args?.name || '');
      let out: any;
      switch (args?.action) {
        case 'create':
          out = agentProfileManager.create(name, (args?.browser as any) || 'chrome', String(args?.purpose || ''), {
            settings: args?.settings as any,
            copyFrom: args?.copy_from as any,
          });
          if (args?.open !== false) out = await agentProfileManager.openProfile(out.id);
          break;
        case 'open':
          out = await agentProfileManager.openProfile(name, (args?.urls as string[]) || []);
          break;
        case 'close':
          out = await agentProfileManager.closeProfile(name);
          break;
        case 'copy':
          out = agentProfileManager.copyInto(name, args?.copy_from as any);
          break;
        case 'update':
          out = agentProfileManager.updateSettings(name, (args?.settings as any) || {});
          break;
        case 'update':
          out = agentProfileManager.updateSettings(name, (args?.settings as any) || {});
          break;
        case 'delete':
          await agentProfileManager.deleteProfile(name);
          out = { deleted: true };
          break;
        default:
          out = { profiles: agentProfileManager.list() };
      }
      return { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] };
    }
  },

  omni_visual_diff: async (args: any, name: string) => {
    {
      const { visualDiff } = await import('../../vision/VisualDiff.js');
      const out = await visualDiff(String(args?.image_a), String(args?.image_b));
      return { content: [{ type: 'text', text: JSON.stringify(out) }] };
    }
  },

  omni_overlay_inject: async (args: any, name: string) => {
    {
      const res = await manusOverlayEngine.injectOverlay(args?.port as number);
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
    }
  },

  omni_overlay_get: async (args: any, name: string) => {
    {
      const res = await manusOverlayEngine.getBadgedElements(args?.port as number);
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
    }
  },

  omni_overlay_clear: async (args: any, name: string) => {
    {
      const res = await manusOverlayEngine.clearOverlay(args?.port as number);
      return { content: [{ type: 'text', text: JSON.stringify({ success: res }, null, 2) }] };
    }
  },

  omni_overlay_click: async (args: any, name: string) => {
    {
      const res = await browserOverlayTools.clickBadge(args?.badge_id as number);
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
    }
  },

  omni_overlay_highlight: async (args: any, name: string) => {
    {
      const res = await browserOverlayTools.highlightBadge(args?.badge_id as number);
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] };
    }
  },

  omni_verify_mutation: async (args: any, name: string) => {
    {
      const verdict = antiSelfDeception.evaluateMutation(args?.pre_state as any, args?.post_state as any);
      return { content: [{ type: 'text', text: JSON.stringify(verdict, null, 2) }] };
    }
  },

  omni_chrome_storage_get: async (args: any, name: string) => {
    {
      const cookies = await cdpSuperpowers.getCookies(undefined, args?.port as number);
      const localStorage = await cdpSuperpowers.getLocalStorage(args?.port as number);
      return { content: [{ type: 'text', text: JSON.stringify({ cookies, localStorage }, null, 2) }] };
    }
  },

  omni_chrome_storage_set: async (args: any, name: string) => {
    {
      const ok = await cdpSuperpowers.setCookie(
        args?.name as string,
        args?.value as string,
        args?.domain as string,
        args?.path as string,
        args?.port as number,
      );
      return { content: [{ type: 'text', text: JSON.stringify({ success: ok }, null, 2) }] };
    }
  },
};

/** Handlers that return plain data; the router wraps them as JSON text. */
export const dataHandlers: Record<string, Handler> = {
  browser_navigate: async (args: any, name: string) => {
    return cdpNativeTools.navigate(args.url, args.timeout_ms);
  },

  browser_get_url: async (args: any, name: string) => {
    return cdpNativeTools.getUrl();
  },

  browser_reload: async (args: any, name: string) => {
    return { success: await cdpNativeTools.reload(args.ignore_cache) };
  },

  browser_click: async (args: any, name: string) => {
    return { success: await cdpNativeTools.click(args.x, args.y, args.button) };
  },

  browser_type: async (args: any, name: string) => {
    return { success: await cdpNativeTools.type(args.text, args.selector, args.clear_first) };
  },

  browser_screenshot: async (args: any, name: string) => {
    return { base64: await cdpNativeTools.screenshot(args) };
  },

  browser_get_text: async (args: any, name: string) => {
    return { text: await cdpNativeTools.getText(args.selector) };
  },

  browser_evaluate: async (args: any, name: string) => {
    return { result: await cdpNativeTools.evaluate(args.expression) };
  },

  browser_pdf_export: async (args: any, name: string) => {
    return { pdf_base64: await cdpNativeTools.printToPdf() };
  },

  browser_extract: async (args: any, name: string) => {
    return cdpNativeTools.extract(args.target_type);
  },

  browser_upload_file: async (args: any, name: string) => {
    return { success: await cdpNativeTools.uploadFile(args.file_path, args.selector) };
  },

  browser_emulate_device: async (args: any, name: string) => {
    return { success: await cdpNativeTools.emulateDevice(args) };
  },

  browser_vision_start: async (args: any, name: string) => {
    return { success: await cdpNativeTools.visionStart(args.format, args.quality) };
  },

  browser_vision_stop: async (args: any, name: string) => {
    return { success: await cdpNativeTools.visionStop() };
  },

  omni_see: async (args: any, name: string) => {
    return surfaceRouter.routeSee(args?.surface || 'all', {
      format: args?.format,
      roi: args?.roi,
      includeThumbnail: args?.include_thumbnail,
    });
  },

  omni_click: async (args: any, name: string) => {
    if (args?.at !== undefined) {
      // Click matrix: a cell or pixel of the last omni_shot of that surface (or of the named frame).
      const { clickMatrix } = await import('../../vision/ClickMatrix.js');
      const p = clickMatrix.resolve(clickMatrix.pick(args?.surface, args?.frame), String(args.at));
      return surfaceRouter.clickPoint(p.frame.surface, p.x, p.y, p.frame.target, { at: String(args.at), frame: p.frame.id });
    }
    if (args?.target === undefined) throw new Error('omni_click needs at (a grid cell like "C7" from the last omni_shot) or target.');
    return surfaceRouter.routeClick(args.target, args?.surface);
  },

  omni_type: async (args: any, name: string) => {
    return surfaceRouter.routeType(args.text, args?.selector, args?.surface || 'web');
  },

  vision_capture_vectorized: async (args: any, name: string) => {
    {
      const { semanticVectorVisionEngine } = await import('../../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.captureVectorized(args.surface || 'chrome', args.includeFoveatedThumbnail ?? true);
    }
  },

  vision_capture_svg: async (args: any, name: string) => {
    {
      const { semanticVectorVisionEngine } = await import('../../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.exportSvg(args.surface || 'chrome');
    }
  },

  vision_capture_roi: async (args: any, name: string) => {
    {
      const { semanticVectorVisionEngine } = await import('../../vision/SemanticVectorVisionEngine.js');
      return semanticVectorVisionEngine.captureFoveated(args.surface || 'chrome', args.roi);
    }
  },

  omni_clean_layers: async (args: any, name: string) => {
    return chiefWebOfficer.executeDirective({ action: 'purge_layers' });
  },
};
