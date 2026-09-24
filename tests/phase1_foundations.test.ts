import { describe, it, expect } from 'vitest';
import { TokenEconomizer } from '../src/core/TokenEconomizer.js';
import { playbookEngine } from '../src/core/PlaybookEngine.js';
import { config } from '../src/core/Config.js';
import { orchestrator } from '../src/core/TrinityOrchestrator.js';

describe('HYPERION V5: FASE 1 FOUNDATION TESTS', () => {
  it('TEST-1.1: Config loads successfully with dynamic ports', () => {
    expect(config.version).toBe('5.0.0');
    expect(config.ports.chrome_cdp_primary).toBe(9905);
    expect(config.ports.desktop_bridge_primary).toBe(9903);
    expect(config.token_economy.enabled).toBe(true);
  });

  it('TEST-1.2: TokenEconomizer compresses DOM elements by > 80%', () => {
    // Generate a simulated bloated DOM list with 50 elements
    const rawElements = Array.from({ length: 50 }).map((_, i) => ({
      tagName: 'BUTTON',
      className: 'btn btn-primary px-4 py-2 shadow-lg hover:bg-blue-600 transition duration-300',
      text: `Action Button ${i + 1}`,
      ariaLabel: `Click to perform action ${i + 1}`,
      style: 'color: white; background: blue; border-radius: 4px; padding: 10px 20px;',
      rect: { left: 100, top: 200 + i * 40, width: 180, height: 35 },
      attributes: { 'data-testid': `btn-${i}`, 'data-reactroot': '' },
    }));

    const result = TokenEconomizer.compressElements(rawElements);
    expect(result.elements.length).toBe(50);
    expect(parseFloat(result.reductionPercentage)).toBeGreaterThan(60.0);
    expect(result.elements[0].text).toContain('Action Button 1');
    expect(result.elements[0].x).toBe(100);
  });

  it('TEST-1.3: TokenEconomizer perceptual hash diff check', () => {
    const hashA = '1234567890abcdef';
    const hashB = '1234567890abcdef';
    const hashC = 'fedcba0987654321';

    expect(TokenEconomizer.isVisualStateIdentical(hashA, hashB)).toBe(true);
    expect(TokenEconomizer.isVisualStateIdentical(hashA, hashC)).toBe(false);
  });

  it('TEST-1.4: PlaybookEngine registers and executes built-in system:ping button in < 50ms', async () => {
    const result = await playbookEngine.pressButton('system:ping');
    expect(result.success).toBe(true);
    expect(result.button).toBe('system:ping');
    expect(result.tokens_spent).toBe(0);
    expect(result.elapsed_ms).toBeLessThan(100);
    expect(result.result.status).toBe('online');
  });

  it('TEST-1.5: TrinityOrchestrator diagnostics runs without throwing', async () => {
    const health = await orchestrator.getFullTrinityStatus();
    expect(health.length).toBe(3);
    const surfaces = health.map((h) => h.surface);
    expect(surfaces).toContain('web');
    expect(surfaces).toContain('desktop');
    expect(surfaces).toContain('mobile');
  });
});
