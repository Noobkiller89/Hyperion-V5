// Tool schemas: web. Provenance arrays keep the PHASE4_TOOLS / MAIN_MENU_TOOLS exports identical.

import path from 'node:path';

export const core: any[] = [
  {
    name: 'omni_shot',
    description:
      'Cheap screenshots for ANY surface, sized by token cost (image tokens ~ width*height/750). surface web (a Hyperion profile), desktop (Windows) or mobile (Android/ADB). Default = whole screen shrunk to 512px (~150-250 tokens); pass region to crop one area at readable size (~100-250 tokens); web also accepts target (badge/text). Every shot carries the CLICK MATRIX: a labelled grid (columns A,B,C... rows 1,2,3...) drawn on the image and a frame id; click what you see with omni_click { surface, at: "C7" } — no coordinate maths, no code. Returns a JPEG file path plus approx_tokens.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'] },
        profile: { type: 'string', description: 'web: Hyperion profile (omit if only one is open).' },
        device: { type: 'string', description: 'mobile: ADB serial (omit for the default device).' },
        target: { type: 'string', description: 'web: element text or badge id (as text, e.g. "12") to crop around.' },
        region: {
          type: 'object',
          properties: { x: { type: 'number' }, y: { type: 'number' }, width: { type: 'number' }, height: { type: 'number' } },
          description: 'Area to crop (zoom): desktop/mobile in pixels of the ORIGINAL screen, web in CSS px of the viewport. The grid is redrawn over the crop, so each cell covers a smaller area: use it for small targets.',
        },
        max_side: { type: 'number', description: 'Longest side in px (default 512 whole screen, 384 crop).' },
        grid: { type: 'boolean', description: 'Draw the click-matrix grid (default true).' },
      },
      required: ['surface'],
    },
  },
  {
    name: 'omni_web',
    description:
      'Act on any web page by NAME in a Hyperion profile, cheaply (text results, no screenshots). Works inside iframes too. Actions: snapshot (list clickable things as id|role|text), click (target = visible text or badge id), type (never into password fields; keys:true for bank/validated inputs), press, goto, shot, select (value = option text, target = field label when ambiguous), print_pdf (value = .pdf path; target = the Print button of the site: same result as Save as PDF, with NO Windows dialog; hide = selectors to hide), wait (value = URL/text regex; until url_leaves e.g. after the user logs in, url_matches, text_appears), guard / unguard (value = button text such as "Ampliar sesión": pressed automatically whenever it appears, so the session does not expire), downloads (value = folder: downloads saved there with no dialog), download (target = the site\'s download button or attachment, value = folder or file path, default .hyperion/downloads: clicks it and saves the file the page produces with NO Save dialog — works for WhatsApp Web documents/images/videos, which build the file in the page and use the File System Access save picker that "downloads" cannot reach; for a WhatsApp image or video open it first and target its "Descargar"/"Download" button). Pass profile to pick the browser (opened if needed); omit it when only one is open. Returns what CHANGED and warns if nothing did.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['snapshot', 'click', 'type', 'press', 'goto', 'shot', 'select', 'print_pdf', 'wait', 'guard', 'unguard', 'downloads', 'download'] },
        profile: { type: 'string', description: 'Hyperion profile name or id (see omni_agent_profile list).' },
        target: { type: 'string', description: 'Visible text of the element, or its badge id written as text (e.g. "12").' },
        index: { type: 'number', description: 'Which match (1-based) when several elements share the text.' },
        value: { type: 'string', description: 'Text to type, URL for goto, key for press, option text for select, .pdf path for print_pdf, regex for wait, button text for guard, folder for downloads, folder or file path for download.' },
        submit: { type: 'boolean' },
        keys: { type: 'boolean', description: 'type: one real key event per character (inputs that ignore pasted text).' },
        until: { type: 'string', enum: ['url_leaves', 'url_matches', 'text_appears'], description: 'wait: condition (default url_leaves).' },
        timeout_ms: { type: 'number', description: 'wait: give up after this long (default 300000). download: how long to wait for the file (default 30000).' },
        hide: { type: 'array', items: { type: 'string' }, description: 'print_pdf: CSS selectors hidden only while printing.' },
        pages: { type: 'string', description: 'print_pdf: page ranges, e.g. "1".' },
        header_footer: { type: 'boolean', description: 'print_pdf: date/URL header and footer like Chrome (default true).' },
        auto_hide_fixed: { type: 'boolean', description: 'print_pdf: also auto-hide every fixed/sticky element — sidebars, headers, chat widgets — so they cannot push the real content off the page (default true).' },
        query: { type: 'string', description: 'snapshot: only elements containing this text.' },
        max: { type: 'number' },
        scale: { type: 'number', description: 'shot: explicit scale 0.05-1 (overrides max_side).' },
        max_side: {
          type: 'number',
          description:
            'shot: longest side in px. Default 512 (whole page, ~300 tokens) or 384 when target is given (crop of one element at readable size).',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'omni_flow',
    description:
      'Record and review a browsing flow WITHOUT spending image tokens. start/stop record every omni_web step of a profile (real thumbnails for the human in the UI plus a compact vector text of each screen for you). list shows flows; read returns the steps as text (url, title, what changed) and detail:true adds an ASCII layout map (B button, L link, I input, M menu); shot returns the file of one step thumbnail only if you truly need to look at it.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['start', 'stop', 'list', 'read', 'shot', 'to_playbook'] },
        profile: { type: 'string', description: 'Hyperion profile (start/stop).' },
        name: { type: 'string', description: 'start: flow name. to_playbook: playbook name.' },
        id: { type: 'string', description: 'read/shot: flow id.' },
        step: { type: 'number', description: 'shot: step number.' },
        detail: { type: 'boolean' },
      },
      required: ['action'],
    },
  },
  {
    name: 'omni_agent_profile',
    description:
      'Dedicated persistent browser profiles for AI agents (e.g. Hyperion Work Agent, Hyperion Social, Hyperion Finance). Each has its own window and CDP port; the user signs in once and the session persists. Never touches the real browser profile. Actions: list, create, open (returns the CDP port), close, delete, copy, update (change start pages/flags of an existing profile; keeps its logins).',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'create', 'open', 'close', 'delete', 'copy', 'update'] },
        name: { type: 'string', description: 'Profile name or id.' },
        browser: { type: 'string', enum: ['chrome', 'chromium', 'brave', 'edge'], description: 'Only for create (default chrome).' },
        purpose: { type: 'string', description: 'Only for create: what this profile is for.' },
        urls: { type: 'array', items: { type: 'string' }, description: 'Only for open: pages to open.' },
        settings: {
          type: 'object',
          properties: {
            startUrls: { type: 'array', items: { type: 'string' } },
            headless: { type: 'boolean' },
            extraArgs: { type: 'array', items: { type: 'string' } },
            windowWidth: { type: 'number' },
            windowHeight: { type: 'number' },
          },
          description: 'For create, or update: start pages, headless, extra Chromium flags, window size. update merges into the existing settings (only the keys you pass change).',
        },
        open: { type: 'boolean', description: 'Only for create: open the new profile right away (default true).' },
        copy_from: {
          type: 'object',
          properties: { browser: { type: 'string' }, folder: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } },
          description:
            'For create or copy: optional copy of an existing profile { browser, folder, items:[passwords,cookies,bookmarks,history,autofill,preferences,extensions,sitedata] }. Source is only read.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'omni_visual_diff',
    description:
      'Compares two images (base64 PNG/JPEG) with a perceptual hash: distance 0-64, similarity % and changed true/false. Use it to prove a screen really changed.',
    inputSchema: {
      type: 'object',
      properties: {
        image_a: { type: 'string', description: 'First image, base64.' },
        image_b: { type: 'string', description: 'Second image, base64.' },
      },
      required: ['image_a', 'image_b'],
    },
  },
  {
    name: 'omni_overlay_inject',
    description: 'Injects the reactive Capa Manus V5 into the active Chrome tab, rendering 10-color semantic badges [1..N].',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Optional Chrome CDP port override' },
      },
    },
  },
  {
    name: 'omni_overlay_get',
    description:
      'Retrieves all currently active Manus badges with their tag, role, text, physical pixels, and normalized (0..1) coordinates.',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Optional Chrome CDP port override' },
      },
    },
  },
  {
    name: 'omni_overlay_clear',
    description: 'Destroys and clears the Capa Manus overlay completely from the active browser tab.',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Optional Chrome CDP port override' },
      },
    },
  },
  {
    name: 'omni_overlay_click',
    description:
      'Clicks an element identified by its numeric Manus badge ID [sid], with biomechanical 3-phase click and Anti-Self-Deception mutation verification.',
    inputSchema: {
      type: 'object',
      properties: {
        badge_id: { type: 'number', description: 'The numeric [sid] badge ID from omni_overlay_get' },
      },
      required: ['badge_id'],
    },
  },
  {
    name: 'omni_overlay_highlight',
    description: 'Visually flashes a neon green bounding border on the specified Manus badge ID for ~1.2s.',
    inputSchema: {
      type: 'object',
      properties: {
        badge_id: { type: 'number', description: 'The numeric [sid] badge ID from omni_overlay_get' },
      },
      required: ['badge_id'],
    },
  },
  {
    name: 'omni_verify_mutation',
    description:
      'Anti-Self-Deception Verifier: Compares Pre and Post action UI states to ensure real DOM, URL, or visual mutation occurred.',
    inputSchema: {
      type: 'object',
      properties: {
        pre_state: { type: 'object', description: 'Pre-action snapshot created by createSnapshot' },
        post_state: { type: 'object', description: 'Post-action snapshot' },
      },
      required: ['pre_state', 'post_state'],
    },
  },
  {
    name: 'omni_chrome_storage_get',
    description: 'Retrieves all cookies and LocalStorage key-value pairs from the active Chrome session.',
    inputSchema: {
      type: 'object',
      properties: {
        port: { type: 'number', description: 'Optional Chrome CDP port override' },
      },
    },
  },
  {
    name: 'omni_chrome_storage_set',
    description: 'Sets a cookie in the active Chrome session.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        value: { type: 'string' },
        domain: { type: 'string' },
        path: { type: 'string', description: 'Path (default "/")' },
        port: { type: 'number' },
      },
      required: ['name', 'value', 'domain'],
    },
  },
];

export const phase4: any[] = [
  {
    name: 'browser_navigate',
    description: 'Navigates Chrome to a URL with beforeunload neutralization.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string' },
        timeout_ms: { type: 'number' },
      },
      required: ['url'],
    },
  },
  {
    name: 'browser_get_url',
    description: 'Gets current URL and document title from active Chrome tab.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'browser_reload',
    description: 'Reloads current browser tab.',
    inputSchema: {
      type: 'object',
      properties: {
        ignore_cache: { type: 'boolean' },
      },
    },
  },
  {
    name: 'browser_click',
    description: 'Biomechanical 3-phase physical click (mouseMoved -> mousePressed -> mouseReleased).',
    inputSchema: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        button: { type: 'string', enum: ['left', 'right', 'middle'] },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'browser_type',
    description: 'Human-like stochastic typing in browser input elements.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        selector: { type: 'string' },
        clear_first: { type: 'boolean' },
      },
      required: ['text'],
    },
  },
  {
    name: 'browser_screenshot',
    description: 'Captures base64 screenshot from browser (viewport or fullPage).',
    inputSchema: {
      type: 'object',
      properties: {
        full_page: { type: 'boolean' },
        format: { type: 'string', enum: ['png', 'jpeg', 'webp'] },
      },
    },
  },
  {
    name: 'browser_get_text',
    description: 'Extracts innerText from a selector or the entire page body.',
    inputSchema: {
      type: 'object',
      properties: {
        selector: { type: 'string' },
      },
    },
  },
  {
    name: 'browser_evaluate',
    description: 'Evaluates arbitrary JavaScript in the browser context.',
    inputSchema: {
      type: 'object',
      properties: {
        expression: { type: 'string' },
      },
      required: ['expression'],
    },
  },
  {
    name: 'browser_pdf_export',
    description: 'Exports active page as PDF base64 via CDP.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'browser_extract',
    description: 'Hyperion Legacy extract: structured extraction of tables or forms from DOM.',
    inputSchema: {
      type: 'object',
      properties: {
        target_type: { type: 'string', enum: ['tables', 'forms', 'text'] },
      },
    },
  },
  {
    name: 'browser_upload_file',
    description: 'Zero-Popup file upload: injects file path without triggering Windows Explorer dialog.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string' },
        selector: { type: 'string' },
      },
      required: ['file_path'],
    },
  },
  {
    name: 'browser_emulate_device',
    description: 'Emulates mobile/tablet screen dimensions, device scale factor, and user-agent.',
    inputSchema: {
      type: 'object',
      properties: {
        width: { type: 'number' },
        height: { type: 'number' },
        mobile: { type: 'boolean' },
        user_agent: { type: 'string' },
      },
      required: ['width', 'height'],
    },
  },
  {
    name: 'browser_vision_start',
    description: 'Hyperion Legacy vision-start: begins live Screencast frame streaming via CDP.',
    inputSchema: {
      type: 'object',
      properties: {
        format: { type: 'string', enum: ['jpeg', 'png'] },
        quality: { type: 'number' },
      },
    },
  },
  {
    name: 'browser_vision_stop',
    description: 'Hyperion Legacy vision-stop: stops live Screencast streaming.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_see',
    description:
      'Unified visual perception across Web, Desktop, Mobile, or composite split-view All. Supports raw frames, semantic vector SOM-V snapshots, crisp SVG wireframes, and dual-channel foveated vision.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile', 'all'], default: 'all' },
        format: { type: 'string', enum: ['frame', 'vector', 'svg', 'foveated'], description: 'Perception output format (default: frame)' },
        include_thumbnail: { type: 'boolean', description: 'Include 512px macro overview thumbnail with vector format' },
      },
    },
  },
  {
    name: 'omni_click',
    description:
      'Click on web, desktop or mobile. PREFERRED: at = a cell of the click-matrix grid of your last omni_shot of that surface ("C7" = centre of the cell, "C7.1".."C7.9" = ninth of the cell, 1 top-left 9 bottom-right, or "x,y" = a pixel of THAT image); it is converted to real screen coordinates and sent to the same browser profile / phone the shot came from. Alternatively target = badge id, CSS selector, Android resource id or raw surface coordinates "x,y".',
    inputSchema: {
      type: 'object',
      properties: {
        at: { type: 'string', description: 'Grid cell ("C7", "C7.3") or pixel of the shot image ("212,96").' },
        frame: { type: 'string', description: 'Frame id returned by omni_shot (default: the latest shot of surface).' },
        target: { description: 'Numeric badge ID (1..N), CSS selector, Android resource ID, or raw surface coordinates "x,y".' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'] },
      },
    },
  },
  {
    name: 'omni_type',
    description: 'Unified text typing across Web, Desktop, and Mobile with biomechanical stochastic intervals.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        selector: { type: 'string' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'], default: 'web' },
      },
      required: ['text'],
    },
  },
  {
    name: 'vision_capture_vectorized',
    description:
      'Captures a set-of-mark semantic vector snapshot (SOM-V) across Chrome, Win32 Desktop, or Android, converting controls to structured VectorElements with token economy calculation.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
        includeFoveatedThumbnail: { type: 'boolean', default: true },
      },
    },
  },
  {
    name: 'vision_capture_svg',
    description:
      'Generates and exports an ultra-lightweight (<18KB) crisp SVG wireframe where texts are preserved as native <text> nodes and elements carry Manus badges, readable at any resolution.',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
      },
    },
  },
  {
    name: 'vision_capture_roi',
    description:
      'Dual-channel foveated vision capture: generates macro-overview thumbnail (512px) plus a 1:1 pixel-perfect lossless micro-crop of the specified Region of Interest (RoI).',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['chrome', 'desktop', 'android'], default: 'chrome' },
        roi: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number' },
            height: { type: 'number' },
          },
          required: ['x', 'y', 'width', 'height'],
        },
      },
      required: ['roi'],
    },
  },
];

export const menu: any[] = [
  {
    name: 'omni_clean_layers',
    description:
      'Overlay Reaper: Destroys stale Chrome overlays, timers and MutationObservers (prevents DOM pollution and ghost click interception).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'omni_see',
    description: 'Unified visual perception across Web, Desktop, Mobile, or All (frames, SOM-V vector, SVG wireframe, foveated RoI).',
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile', 'all'], default: 'all' },
        format: { type: 'string', enum: ['frame', 'vector', 'svg', 'foveated'] },
        roi: {
          type: 'object',
          description: 'Region of interest for format:"foveated" — pixel-perfect micro-crop instead of a macro-only capture.',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            width: { type: 'number' },
            height: { type: 'number' },
          },
        },
        include_thumbnail: { type: 'boolean' },
      },
    },
  },
  {
    name: 'omni_click',
    description:
      'Click on web, desktop or mobile. PREFERRED: at = a cell of the click-matrix grid of your last omni_shot of that surface ("C7" = centre of the cell, "C7.1".."C7.9" = ninth of the cell, 1 top-left 9 bottom-right, or "x,y" = a pixel of THAT image); it is converted to real screen coordinates and sent to the same browser profile / phone the shot came from. Alternatively target = badge id, CSS selector, Android resource id or raw surface coordinates "x,y".',
    inputSchema: {
      type: 'object',
      properties: {
        at: { type: 'string', description: 'Grid cell ("C7", "C7.3") or pixel of the shot image ("212,96").' },
        frame: { type: 'string', description: 'Frame id returned by omni_shot (default: the latest shot of surface).' },
        target: { description: 'Numeric badge ID (1..N), CSS selector, Android resource ID, or raw surface coordinates "x,y".' },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'] },
      },
    },
  },
  {
    name: 'omni_type',
    description: 'Unified text typing across Web, Desktop, and Mobile with biomechanical stochastic intervals.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        selector: {
          type: 'string',
          description:
            'Optional CSS selector to target a specific input (web surface only) — omit to type into the currently focused element.',
        },
        surface: { type: 'string', enum: ['web', 'desktop', 'mobile'], default: 'web' },
      },
      required: ['text'],
    },
  },
];

/** Tier-1 only schemas (short forms shown by default) that have no fuller definition elsewhere. */
export const tier1Only: any[] = [];
