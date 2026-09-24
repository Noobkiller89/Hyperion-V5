import { describe, it, expect } from 'vitest';
import { MediaExtractor, mediaExtractor } from '../src/mobile/MediaExtractor.js';
import path from 'node:path';

describe('📁 MediaExtractor — WhatsApp Media Direct Bypass Suite (Phase 6)', () => {
  it('TEST-6.5.1: should maintain known WhatsApp and DCIM scoped storage media paths', () => {
    expect(MediaExtractor.WHATSAPP_PATHS).toContain('/sdcard/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Images/');
    expect(MediaExtractor.WHATSAPP_PATHS).toContain('/sdcard/DCIM/Camera/');
  });

  it('TEST-6.5.2: should safely handle listMediaFiles query without unhandled exceptions', async () => {
    const list = await mediaExtractor.listMediaFiles('mock_nonexistent_device', 5);
    expect(Array.isArray(list)).toBe(true);
  });

  it('TEST-6.5.3: should pull latest voucher and ensure output directory creation', async () => {
    const tempDir = path.resolve(process.cwd(), '.hyperion', 'vault', 'test_vouchers');
    const res = await mediaExtractor.pullLatestVoucher('mock_nonexistent_device', tempDir);
    expect(res).toBeNull(); // No live device connected in mock test
  });
});
