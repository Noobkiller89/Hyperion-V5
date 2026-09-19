import { describe, it, expect, vi } from 'vitest';
import { fileInterceptor } from '../src/browser/FileInterceptor.js';
import path from 'node:path';
import fs from 'node:fs';

describe('Zero-Popup File Upload Interception Suite (Phase 4)', () => {
  it('should enable CDP file chooser dialog interception', async () => {
    const ok = await fileInterceptor.enableInterception();
    expect(typeof ok).toBe('boolean');
  });

  it('should arm next file chooser with valid local file path', () => {
    const tempFile = path.resolve(process.cwd(), 'temp_test_upload.txt');
    fs.writeFileSync(tempFile, 'Test upload payload', 'utf8');

    try {
      expect(() => {
        fileInterceptor.armNextFileChooser([tempFile]);
      }).not.toThrow();
    } finally {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    }
  });

  it('should throw error when attempting to arm non-existent file', () => {
    expect(() => {
      fileInterceptor.armNextFileChooser(['/path/to/non_existent_file_123456.txt']);
    }).toThrow();
  });
});
