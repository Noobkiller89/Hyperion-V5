import { state } from './state.js';

let socket = null;

export function initSocketClient() {
  if (typeof io === 'undefined') {
    console.warn('[SOCKET] socket.io client library not loaded, using polling mode.');
    state.addLog('warn', 'SOCKET', 'Socket.IO client library unavailable. Fallback polling active.');
    return null;
  }

  socket = io();

  socket.on('connect', () => {
    state.addLog('info', 'SOCKET', `Real-time WebSocket pipe established (id: ${socket.id})`);
  });

  socket.on('telemetry:update', (telemetry) => {
    state.updateTelemetry(telemetry);
  });

  socket.on('disconnect', () => {
    state.addLog('warn', 'SOCKET', 'WebSocket pipe disconnected. Reconnecting...');
  });

  socket.on('action:result', (res) => {
    if (res.success) {
      state.addLog('info', 'ACTION', `Action executed successfully: ${JSON.stringify(res)}`);
    } else {
      state.addLog('error', 'ACTION', `Action failed: ${res.error || 'Unknown error'}`);
    }
  });

  return socket;
}

export function emitSocket(event, payload) {
  if (socket && socket.connected) {
    socket.emit(event, payload);
  }
}

export function getSocket() {
  return socket;
}
