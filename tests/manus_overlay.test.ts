import { describe, it, expect } from 'vitest';
import { buildManusOverlayInjectionScript } from '../src/overlay/ManusOverlayScript.js';

describe('Capa Manus V5 Core Overlay', () => {
  it('should generate valid self-contained IIFE injection script', () => {
    const script = buildManusOverlayInjectionScript();

    expect(script).toBeDefined();
    expect(script).toContain('window.__HY_MANUS_SINGLETON');
    expect(script).toContain('window.__HY_MANUS_SINGLETON.destroy()');
    expect(script).toContain('getAllDeepElements');
    expect(script).toContain('hyperion-overlay-root');
    expect(script).toContain('⚡ CAPA MANUS V5 ACTIVA');
  });

  it('should embed the 10 semantic colors definitions in the injection script', () => {
    const script = buildManusOverlayInjectionScript();

    expect(script).toContain('#FF3366'); // Rosa Neón: Submit
    expect(script).toContain('#33CCFF'); // Azul Cian: Input
    expect(script).toContain('#33FF66'); // Verde Neón: Toggle
    expect(script).toContain('#FFCC00'); // Amarillo Ámbar: Link
    expect(script).toContain('#CC33FF'); // Púrpura Neón: Select
    expect(script).toContain('#FF6600'); // Naranja: Tab
    expect(script).toContain('#00FFCC'); // Turquesa: Icon
    expect(script).toContain('#FF0066'); // Magenta: Alert
    expect(script).toContain('#99FF33'); // Lima: Modal
    expect(script).toContain('#FFFFFF'); // Blanco: Generic
  });

  it('re-renders on page changes (coalesced) with a slow safety tick', () => {
    const script = buildManusOverlayInjectionScript();

    // Rescanning on every mutation, plus every 250 ms, froze heavy SPAs: changes are now coalesced.
    expect(script).toContain('new MutationObserver(scheduleRender)');
    expect(script).toContain('setInterval(renderOverlay, 1000)');
  });
});
