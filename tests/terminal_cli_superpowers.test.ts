import { describe, it, expect } from 'vitest';
import { stripAnsi } from '../src/terminal/InteractiveTerminalSession.js';
import { TerminalScreenBuffer } from '../src/terminal/TerminalScreenBuffer.js';
import { persistentReplEngine } from '../src/terminal/PersistentReplEngine.js';
import { runtimeToolchain } from '../src/code/RuntimeToolchain.js';

describe('Terminal & CLI Coding Superpowers Suite', () => {
  it('should strip ANSI color sequences cleanly', () => {
    const raw = '\u001b[31mError:\u001b[0m \u001b[1;32mSuccess\u001b[0m in module';
    const cleaned = stripAnsi(raw);
    expect(cleaned).toBe('Error: Success in module');
  });

  it('should render a 2D virtual screen buffer for TUIs', () => {
    const screen = new TerminalScreenBuffer(40, 10);
    screen.writeText('Line 1: Hello TUI\r\nLine 2: Dashboard [OK]\r\n');
    const rendered = screen.renderScreen();
    expect(rendered).toContain('Line 1: Hello TUI');
    expect(rendered).toContain('Line 2: Dashboard [OK]');
  });

  it('should detect available runtime toolchains', () => {
    const toolchains = runtimeToolchain.auditAvailableToolchains();
    expect(toolchains.node).toBeDefined();
    expect(toolchains.node.installed).toBe(true);
    expect(toolchains.python).toBeDefined();
  });

  it('should evaluate code in persistent Python REPL preserving variable state', async () => {
    // Step 1: Assign variable in REPL
    const step1 = await persistentReplEngine.evaluate('python', 'hy_test_var = 42 * 2');
    expect(step1.success).toBe(true);

    // Step 2: Use the variable in subsequent turn
    const step2 = await persistentReplEngine.evaluate('python', 'print("VAL=" + str(hy_test_var))');
    expect(step2.success).toBe(true);
    expect(step2.output).toContain('VAL=84');
  });
});
