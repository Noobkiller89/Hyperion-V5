import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { environmentProfiler } from '../src/core/EnvironmentProfiler.js';
import { statePath } from '../src/core/StatePaths.js';

describe('EnvironmentProfiler', () => {
  it('should probe hardware and generate a comprehensive host profile', async () => {
    const profile = await environmentProfiler.profile();

    expect(profile).toBeDefined();
    expect(profile.os.platform).toBeDefined();
    expect(profile.os.hostname).toBeDefined();
    expect(profile.os.cpus).toBeGreaterThan(0);
    expect(profile.display.width).toBeGreaterThan(0);
    expect(profile.display.height).toBeGreaterThan(0);
    expect(profile.ports.chromeCdp.port).toBe(9905);
    expect(profile.ports.desktopBridge.port).toBe(9903);
  });

  it('should render an exhaustive markdown report for the Master Prompt', async () => {
    const profile = await environmentProfiler.profile();
    const md = environmentProfiler.toMarkdown(profile);

    expect(md).toContain('# 🖥️ HYPERION V5: PERFIL PRECONFIGURADO DEL ENTORNO HOST');
    expect(md).toContain('## 🏛️ 1. Sistema Operativo y Hardware');
    expect(md).toContain('## 📺 2. Topología de Pantallas y Resoluciones');
    expect(md).toContain('## 🌐 3. Puertos Dinámicos Activos');
    expect(md).toContain('## 📦 4. Entornos y Librerías del Sistema');
    expect(md).toContain(profile.os.hostname);
  });

  it('should write ENVIRONMENT_HOST_PROFILE.md and JSON files atomically', async () => {
    const profile = await environmentProfiler.profile();
    await environmentProfiler.saveProfile(profile);

    const mdPath = path.resolve(process.cwd(), 'configs', 'ENVIRONMENT_HOST_PROFILE.md');
    const jsonPath = statePath('learned_skills', 'environments', 'ENVIRONMENT_HOST_PROFILE.json');

    expect(fs.existsSync(mdPath)).toBe(true);
    expect(fs.existsSync(jsonPath)).toBe(true);

    const content = fs.readFileSync(mdPath, 'utf8');
    expect(content.length).toBeGreaterThan(100);
  });
});
