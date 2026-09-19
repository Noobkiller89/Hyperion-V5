import { Server as SocketIoServer, Socket } from 'socket.io';
import { interactiveTerminalSession } from '../../terminal/InteractiveTerminalSession.js';
import { persistentReplEngine } from '../../terminal/PersistentReplEngine.js';
import { logger } from '../../core/Logger.js';

export class TerminalSocketBridge {
  private static instance: TerminalSocketBridge;
  private activeSessions: Map<string, string> = new Map(); // socketId -> sessionId

  private constructor() {}

  public static getInstance(): TerminalSocketBridge {
    if (!TerminalSocketBridge.instance) {
      TerminalSocketBridge.instance = new TerminalSocketBridge();
    }
    return TerminalSocketBridge.instance;
  }

  public registerSocketEvents(io: SocketIoServer, socket: Socket): void {
    // Start Interactive Terminal Session
    socket.on('terminal:start', (data: { command?: string }) => {
      const cmd = data.command || (process.platform === 'win32' ? 'powershell.exe' : 'bash');
      try {
        const sessionId = interactiveTerminalSession.startSession(cmd);
        this.activeSessions.set(socket.id, sessionId);

        interactiveTerminalSession.onOutput(sessionId, (output) => {
          socket.emit('terminal:data', { sessionId, output });
        });

        socket.emit('terminal:ready', { sessionId, command: cmd });
        logger.info('TERMINAL_BRIDGE', `Client ${socket.id} started terminal session ${sessionId} (${cmd})`);
      } catch (err: any) {
        socket.emit('terminal:error', { error: err.message });
      }
    });

    // Write input into terminal
    socket.on('terminal:write', (data: { input: string }) => {
      const sessionId = this.activeSessions.get(socket.id);
      if (sessionId) {
        interactiveTerminalSession.write(sessionId, data.input);
      }
    });

    // Send control signal (e.g. CTRL_C)
    socket.on('terminal:signal', (data: { signal: 'CTRL_C' | 'EOF' | 'ESCAPE' }) => {
      const sessionId = this.activeSessions.get(socket.id);
      if (sessionId) {
        interactiveTerminalSession.sendSignal(sessionId, data.signal);
      }
    });

    // REPL evaluation
    socket.on('repl:eval', async (data: { language: 'python' | 'node' | 'powershell'; code: string }) => {
      try {
        const result = await persistentReplEngine.evaluate(data.language, data.code);
        socket.emit('repl:result', result);
      } catch (err: any) {
        socket.emit('repl:result', { success: false, output: err.message, error: err.message });
      }
    });

    // Cleanup on disconnect
    socket.on('disconnect', () => {
      const sessionId = this.activeSessions.get(socket.id);
      if (sessionId) {
        interactiveTerminalSession.close(sessionId);
        this.activeSessions.delete(socket.id);
      }
    });
  }
}

export const terminalSocketBridge = TerminalSocketBridge.getInstance();
