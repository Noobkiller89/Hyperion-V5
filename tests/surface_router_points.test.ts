import { describe, it, expect, vi, afterEach } from 'vitest';
import { surfaceRouter } from '../src/core/SurfaceRouter.js';
import { win32Superpowers } from '../src/desktop/Win32Superpowers.js';
import { artemisSuperpowers } from '../src/mobile/ArtemisSuperpowers.js';

afterEach(() => vi.restoreAllMocks());

describe('SurfaceRouter coordinates', () => {
  it('never clicks the middle of the screen when the desktop target is not a coordinate', async () => {
    const click = vi.spyOn(win32Superpowers, 'click').mockResolvedValue(true);
    const res = await surfaceRouter.routeClick('Save button', 'desktop');
    expect(res.success).toBe(false);
    expect(click).not.toHaveBeenCalled();
  });

  it('reads "x,y" as coordinates on mobile (it used to be taken for a resource id)', async () => {
    const tap = vi.spyOn(artemisSuperpowers, 'click').mockResolvedValue(true);
    const res = await surfaceRouter.routeClick('540, 1200', 'mobile');
    expect(res).toMatchObject({ success: true, targetType: 'coordinate' });
    expect(tap).toHaveBeenCalledWith({ coordinates: { x: 540, y: 1200 } });
  });

  it('clickPoint sends a matrix click to the phone the shot came from', async () => {
    const tap = vi.spyOn(artemisSuperpowers, 'click').mockResolvedValue(true);
    await surfaceRouter.clickPoint('mobile', 10, 20, { device: 'R58M' });
    expect(tap).toHaveBeenCalledWith({ coordinates: { x: 10, y: 20 } }, 'R58M');
  });
});
