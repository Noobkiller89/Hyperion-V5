import { describe, it, expect } from 'vitest';
import { conversationHistoryReader } from '../src/core/ConversationHistoryReader.js';

// These tests read real local Claude Code history, which exists on a dev machine
// but not on a clean CI runner; there they are skipped instead of failing.
const hasClaudeHistory = conversationHistoryReader.listSessions('claude_code', 1).length > 0;

describe('🗂️ ConversationHistoryReader — real cross-tool history discovery', () => {
  it.skipIf(!hasClaudeHistory)('discovers which tools have real history on this machine (Claude Code must be present — we are running inside it)', () => {
    const sources = conversationHistoryReader.discoverSources();
    expect(sources.claude_code).toBeDefined();
    expect(sources.claude_code.available).toBe(true);
    expect(typeof sources.claude_code.root).toBe('string');

    // The other four are genuinely optional — only assert real booleans, never assume presence.
    for (const key of ['codex_cli', 'cursor_cli', 'opencode_cli', 'antigravity'] as const) {
      expect(typeof sources[key].available).toBe('boolean');
    }
  });

  it.skipIf(!hasClaudeHistory)('lists real Claude Code session files for this project, newest first', () => {
    const sessions = conversationHistoryReader.listSessions('claude_code', 5);
    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions[0].source).toBe('claude_code');
    expect(sessions[0].filePath.endsWith('.jsonl')).toBe(true);
    expect(sessions[0].sizeBytes).toBeGreaterThan(0);

    if (sessions.length > 1) {
      // newest-first ordering
      expect(sessions[0].modifiedAt >= sessions[1].modifiedAt).toBe(true);
    }
  });

  it.skipIf(!hasClaudeHistory)('reads real messages out of a genuine Claude Code JSONL transcript', async () => {
    const sessions = conversationHistoryReader.listSessions('claude_code', 5);
    expect(sessions.length).toBeGreaterThan(0);

    // Find one with actual content (some sessions may be empty/tiny).
    let messages: Awaited<ReturnType<typeof conversationHistoryReader.readSession>> = [];
    for (const s of sessions) {
      messages = await conversationHistoryReader.readSession(s);
      if (messages.length > 0) break;
    }

    expect(messages.length).toBeGreaterThan(0);
    expect(['user', 'assistant']).toContain(messages[0].role);
    expect(typeof messages[0].text).toBe('string');
    expect(messages[0].text.length).toBeGreaterThan(0);
  });

  it('returns empty results (not a throw) for a tool with no history present on this host', () => {
    const sources = conversationHistoryReader.discoverSources();
    for (const key of ['codex_cli', 'cursor_cli', 'opencode_cli', 'antigravity'] as const) {
      if (!sources[key].available) {
        expect(() => conversationHistoryReader.listSessions(key)).not.toThrow();
        expect(conversationHistoryReader.listSessions(key)).toEqual([]);
      }
    }
  });
});
