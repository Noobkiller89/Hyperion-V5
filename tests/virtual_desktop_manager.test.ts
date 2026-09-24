import { describe, it, expect } from 'vitest';
import {
  VirtualDesktopManager,
  DWM_CLOAKED_APP,
  DWM_CLOAKED_SHELL,
  DWM_CLOAKED_INHERITED,
} from '../src/desktop/VirtualDesktopManager.js';
import { Win32WindowInfo } from '../src/desktop/Win32Superpowers.js';

describe('🪟 VirtualDesktopManager — Rule 18 Multi-Desktop Engine', () => {
  const manager = VirtualDesktopManager.getInstance();

  it('TEST-5.2.1: should identify uncloaked windows accurately', () => {
    const status = manager.inspectCloakStatus(1234, false, { left: 100, top: 100, right: 900, bottom: 700 });
    expect(status.isCloaked).toBe(false);
    expect(status.reason).toBe('NOT_CLOAKED');
    expect(status.isInInactiveDesktop).toBe(false);
  });

  it('TEST-5.2.2: should detect windows with (-32000, -32000) coordinates as SHELL cloaked (Rule 18)', () => {
    const status = manager.inspectCloakStatus(5678, false, {
      left: -32000,
      top: -32000,
      right: -31840,
      bottom: -31960,
    });
    expect(status.isCloaked).toBe(true);
    expect(status.reason).toBe('SHELL');
    expect(status.isInInactiveDesktop).toBe(true);
  });

  it('TEST-5.2.3: should detect explicit DWM flags correctly', () => {
    const shellStatus = manager.inspectCloakStatus(999, DWM_CLOAKED_SHELL);
    expect(shellStatus.isCloaked).toBe(true);
    expect(shellStatus.reason).toBe('SHELL');
    expect(shellStatus.isInInactiveDesktop).toBe(true);

    const appStatus = manager.inspectCloakStatus(998, DWM_CLOAKED_APP);
    expect(appStatus.isCloaked).toBe(true);
    expect(appStatus.reason).toBe('APP');
    expect(appStatus.isInInactiveDesktop).toBe(false);

    const inhStatus = manager.inspectCloakStatus(997, DWM_CLOAKED_INHERITED);
    expect(inhStatus.isCloaked).toBe(true);
    expect(inhStatus.reason).toBe('INHERITED');
  });

  it('TEST-5.4.1: should partition windows across virtual desktops without dropping cloaked windows', () => {
    const sampleWindows: Win32WindowInfo[] = [
      {
        hwnd: 101,
        title: 'Google Chrome - POS Odoo',
        pid: 2001,
        rect: { left: 0, top: 0, right: 1920, bottom: 1080, width: 1920, height: 1080 },
        isCloaked: false,
        desktopId: 1,
      },
      {
        hwnd: 102,
        title: 'Brave - WhatsApp Web',
        pid: 2002,
        rect: { left: -32000, top: -32000, right: -31000, bottom: -31000, width: 1000, height: 1000 },
        isCloaked: true,
      },
    ];

    const partitioned = manager.partitionWindowsByDesktop(sampleWindows);
    expect(partitioned[1]).toBeDefined();
    expect(partitioned[1].some((w) => w.hwnd === 101)).toBe(true);

    expect(partitioned[2]).toBeDefined();
    expect(partitioned[2].some((w) => w.hwnd === 102)).toBe(true);
  });

  it('TEST-5.4.2: should normalize coordinates safely identifying offscreen cloaked windows', () => {
    const visibleNorm = VirtualDesktopManager.normalizeCoordinates(
      { left: 192, top: 108, width: 960, height: 540 },
      1920,
      1080
    );
    expect(visibleNorm.isOffscreen).toBe(false);
    expect(visibleNorm.u).toBeCloseTo(0.1);
    expect(visibleNorm.v).toBeCloseTo(0.1);
    expect(visibleNorm.w).toBeCloseTo(0.5);
    expect(visibleNorm.h).toBeCloseTo(0.5);

    const cloakedNorm = VirtualDesktopManager.normalizeCoordinates(
      { left: -32000, top: -32000, width: 800, height: 600 },
      1920,
      1080
    );
    expect(cloakedNorm.isOffscreen).toBe(true);
    expect(cloakedNorm.u).toBe(0);
    expect(cloakedNorm.v).toBe(0);
  });
});
