import { describe, it, expect } from 'vitest';
import { environmentPresetManager } from '../src/core/EnvironmentPresetManager.js';

describe('EnvironmentPresetManager', () => {
  it('should compute a deterministic host fingerprint', () => {
    const fp1 = environmentPresetManager.getHostFingerprint();
    const fp2 = environmentPresetManager.getHostFingerprint();

    expect(fp1).toBeDefined();
    expect(fp1.length).toBe(12);
    expect(fp1).toBe(fp2);
  });

  it('should save and load named presets with integrity', async () => {
    const profile = await environmentPresetManager.getActiveProfile();
    const presetName = 'test_office_workstation';

    const savedPath = environmentPresetManager.saveNamedPreset(presetName, profile);
    expect(savedPath).toContain('test_office_workstation.preset.json');

    const loaded = environmentPresetManager.loadPreset(presetName);
    expect(loaded).toBeDefined();
    expect(loaded?.os.hostname).toBe(profile.os.hostname);

    const presets = environmentPresetManager.listPresets();
    expect(presets).toContain(presetName);
  });

  it('should update port mapping and propagate into active profile', async () => {
    const updated = await environmentPresetManager.updatePortMapping('chrome_cdp', 9225);
    expect(updated.ports.chromeCdp.port).toBe(9225);

    // Restore to 9005
    const restored = await environmentPresetManager.updatePortMapping('chrome_cdp', 9005);
    expect(restored.ports.chromeCdp.port).toBe(9005);
  });

  it('should retrieve active profile markdown for master prompt injection', async () => {
    const md = await environmentPresetManager.getActiveProfileMarkdown();
    expect(md).toContain('# 🖥️ HYPERION V5: PERFIL PRECONFIGURADO DEL ENTORNO HOST');
  });
});
