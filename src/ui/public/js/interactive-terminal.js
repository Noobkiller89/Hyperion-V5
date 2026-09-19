/**
 * Hyperion V5 Mission Control - Interactive PTY Terminal Controller
 */
import { getSocket } from './socket-client.js';

export function setupInteractiveTerminal() {
  const outputEl = document.getElementById('terminal-interactive-output');
  const formEl = document.getElementById('form-terminal-input');
  const inputEl = document.getElementById('input-terminal-command');
  const shellSelect = document.getElementById('select-shell');
  const btnCtrlC = document.getElementById('btn-term-ctrl-c');
  const btnClear = document.getElementById('btn-term-clear');

  if (!outputEl || !formEl || !inputEl) return;

  function appendOutput(text) {
    outputEl.textContent += text;
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  function startSession() {
    const socket = getSocket();
    if (!socket) {
      setTimeout(startSession, 500);
      return;
    }

    const command = shellSelect ? shellSelect.value : 'powershell.exe';
    outputEl.textContent = `[HYPERION PTY] Iniciando sesión para ${command}...\n`;
    socket.emit('terminal:start', { command });

    socket.off('terminal:data');
    socket.off('terminal:ready');
    socket.off('terminal:error');

    socket.on('terminal:ready', (data) => {
      appendOutput(`[HYPERION PTY] Conectado. Sesión ID: ${data.sessionId} (${data.command})\n\n`);
    });

    socket.on('terminal:data', (data) => {
      if (data && data.output) {
        appendOutput(data.output);
      }
    });

    socket.on('terminal:error', (data) => {
      appendOutput(`\n[ERROR PTY]: ${data.error}\n`);
    });
  }

  // Handle Command Submission
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const cmd = inputEl.value;
    if (!cmd.trim()) return;

    const socket = getSocket();
    if (socket) {
      socket.emit('terminal:write', { input: cmd + '\n' });
    }
    inputEl.value = '';
  });

  // Handle Shell Change
  if (shellSelect) {
    shellSelect.addEventListener('change', () => {
      startSession();
    });
  }

  // Handle CTRL+C
  if (btnCtrlC) {
    btnCtrlC.addEventListener('click', () => {
      const socket = getSocket();
      if (socket) {
        socket.emit('terminal:signal', { signal: 'CTRL_C' });
        appendOutput('^C\n');
      }
    });
  }

  // Handle Clear
  if (btnClear) {
    btnClear.addEventListener('click', () => {
      outputEl.textContent = '';
    });
  }

  // Start initial terminal
  startSession();
}
