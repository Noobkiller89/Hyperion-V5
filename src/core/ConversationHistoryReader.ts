/**
 * 🗂️ ConversationHistoryReader.ts
 * ============================================================================
 * Reads past conversation/session history from other AI coding tools on this
 * machine — Claude Code, Codex CLI, Cursor CLI, opencode CLI, and Antigravity
 * IDE — so the orchestrator can recall prior context instead of starting
 * blind. Paths and formats below were verified two ways: (1) live filesystem
 * inspection of this host's real ~/.claude/projects data (exact JSONL record
 * shape confirmed directly), and (2) web research on each other tool's
 * documented/reverse-engineered storage format (see
 * _docs/PLAN_DE_REMEDIACION_FASES.md for sources). Where the exact schema
 * wasn't independently verified (Codex/Antigravity JSONL record types, and
 * every SQLite table's exact columns), this reads generically/best-effort
 * rather than pretending to a precision it doesn't have — see the per-method
 * comments for exactly which parts are which.
 * ============================================================================
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { logger } from './Logger.js';

export type HistorySource = 'claude_code' | 'codex_cli' | 'cursor_cli' | 'opencode_cli' | 'antigravity';

export interface HistorySessionRef {
  source: HistorySource;
  id: string;
  filePath: string;
  modifiedAt: string;
  sizeBytes: number;
}

export interface HistoryMessage {
  role: string;
  text: string;
  timestamp?: string;
}

const HOME = os.homedir();

const SOURCE_ROOTS: Record<HistorySource, string> = {
  claude_code: path.join(HOME, '.claude', 'projects'),
  codex_cli: path.join(HOME, '.codex', 'sessions'),
  cursor_cli: path.join(HOME, '.cursor', 'chats'),
  opencode_cli: path.join(HOME, '.local', 'share', 'opencode'),
  antigravity: path.join(HOME, '.gemini', 'antigravity-ide'),
};

function walkFiles(root: string, matcher: (name: string) => boolean, maxDepth = 4): string[] {
  const results: string[] = [];
  const stack: Array<{ dir: string; depth: number }> = [{ dir: root, depth: 0 }];
  while (stack.length > 0) {
    const { dir, depth } = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < maxDepth) stack.push({ dir: full, depth: depth + 1 });
      } else if (matcher(entry.name)) {
        results.push(full);
      }
    }
  }
  return results;
}

function toSessionRef(source: HistorySource, filePath: string): HistorySessionRef {
  const stat = fs.statSync(filePath);
  return {
    source,
    id: path.basename(filePath),
    filePath,
    modifiedAt: stat.mtime.toISOString(),
    sizeBytes: stat.size,
  };
}

export class ConversationHistoryReader {
  private static instance: ConversationHistoryReader;

  public static getInstance(): ConversationHistoryReader {
    if (!ConversationHistoryReader.instance) {
      ConversationHistoryReader.instance = new ConversationHistoryReader();
    }
    return ConversationHistoryReader.instance;
  }

  /**
   * Real filesystem check — never claims a tool's history is available
   * unless its known root directory genuinely exists on this machine.
   */
  public discoverSources(): Record<HistorySource, { available: boolean; root: string }> {
    const result = {} as Record<HistorySource, { available: boolean; root: string }>;
    for (const source of Object.keys(SOURCE_ROOTS) as HistorySource[]) {
      const root = SOURCE_ROOTS[source];
      result[source] = { available: fs.existsSync(root), root };
    }
    return result;
  }

  public listSessions(source: HistorySource, limit = 20): HistorySessionRef[] {
    const root = SOURCE_ROOTS[source];
    if (!fs.existsSync(root)) return [];

    let files: string[] = [];
    switch (source) {
      case 'claude_code':
        files = walkFiles(root, (n) => n.endsWith('.jsonl'));
        break;
      case 'codex_cli':
        files = walkFiles(root, (n) => n.startsWith('rollout-') && n.endsWith('.jsonl'), 6);
        break;
      case 'cursor_cli':
        files = walkFiles(root, (n) => n === 'store.db', 4);
        break;
      case 'antigravity':
        files = [
          ...walkFiles(path.join(root, 'brain'), (n) => n.endsWith('.jsonl')),
          ...walkFiles(path.join(root, 'conversations'), (n) => n.endsWith('.db'), 1),
        ];
        break;
      case 'opencode_cli': {
        const dbPath = path.join(root, 'opencode.db');
        files = fs.existsSync(dbPath) ? [dbPath] : [];
        break;
      }
    }

    return files
      .map((f) => toSessionRef(source, f))
      .sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : -1))
      .slice(0, limit);
  }

  public async readSession(ref: HistorySessionRef): Promise<HistoryMessage[]> {
    if (ref.filePath.endsWith('.db')) {
      return this.readSqliteMessages(ref.filePath);
    }
    return this.readJsonlMessages(ref.filePath, ref.source);
  }

  /**
   * Only claude_code's record shape was verified directly against real data
   * on this host: {type:'user'|'assistant', message:{role, content}}, where
   * `content` is either a plain string or an array of content blocks (text/
   * thinking/tool_use/...). codex_cli and antigravity's brain JSONL use this
   * same best-effort path since their exact per-record schema wasn't
   * independently confirmed — it extracts any recognizable text/content/
   * message field rather than asserting a precise structure it hasn't seen.
   */
  private readJsonlMessages(filePath: string, source: HistorySource): HistoryMessage[] {
    const messages: HistoryMessage[] = [];
    let raw: string;
    try {
      raw = fs.readFileSync(filePath, 'utf8');
    } catch (err: any) {
      logger.warn('HISTORY_READER', `Failed to read ${filePath}: ${err.message}`);
      return messages;
    }

    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      let obj: any;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }

      if (source === 'claude_code') {
        // Exact, verified schema — other record types on this stream
        // (queue-operation, etc.) are real but not conversational turns, so
        // they're deliberately skipped rather than misread as messages.
        if (obj.type === 'user' || obj.type === 'assistant') {
          const role = obj.message?.role || obj.type;
          const text = this.extractTextFromContent(obj.message?.content);
          if (text) messages.push({ role, text, timestamp: obj.timestamp });
        }
        continue;
      }

      // Generic best-effort path (codex_cli / antigravity brain / anything
      // else): look for the most likely text-bearing fields without
      // asserting a schema this reader hasn't independently confirmed.
      const role = obj.role || obj.type || obj.event_msg?.type || 'unknown';
      const text =
        this.extractTextFromContent(obj.content) ||
        this.extractTextFromContent(obj.message?.content) ||
        (typeof obj.text === 'string' ? obj.text : '') ||
        (typeof obj.payload?.text === 'string' ? obj.payload.text : '');
      if (text) messages.push({ role, text, timestamp: obj.timestamp || obj.ts });
    }

    return messages;
  }

  private extractTextFromContent(content: any): string {
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content
        .filter((c) => c && (c.type === 'text' || typeof c.text === 'string'))
        .map((c) => c.text || '')
        .join('\n');
    }
    return '';
  }

  /**
   * Generic, schema-introspecting SQLite reader — used for cursor_cli,
   * opencode_cli, and antigravity's per-conversation .db files. None of
   * their exact column layouts were independently verified against a real
   * installed instance on this host (unlike claude_code's JSONL), so this
   * deliberately does NOT hardcode specific table/column names it hasn't
   * confirmed. Instead it opens the database read-only, walks every table,
   * and pulls back any TEXT/JSON-looking column content — real data, honest
   * about being a best-effort dump rather than a precise per-tool parser.
   */
  private async readSqliteMessages(dbPath: string): Promise<HistoryMessage[]> {
    const messages: HistoryMessage[] = [];
    let db: DatabaseSyncType;
    try {
      // Dynamic import (not a static one) — Vite/Vitest's dev-time module
      // graph doesn't recognize this newer Node builtin for externalization,
      // but Node itself resolves it fine at runtime, both under plain `node`
      // (compiled dist/) and under Vitest.
      const { DatabaseSync } = await import('node:sqlite');
      db = new DatabaseSync(dbPath, { readOnly: true });
    } catch (err: any) {
      logger.warn('HISTORY_READER', `Failed to open SQLite db ${dbPath}: ${err.message}`);
      return messages;
    }

    try {
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>;

      for (const { name: table } of tables) {
        let columns: Array<{ name: string; type: string }>;
        try {
          columns = db.prepare(`PRAGMA table_info(${JSON.stringify(table).replace(/"/g, '')})`).all() as any;
        } catch {
          continue;
        }
        const textColumns = columns.filter((c) => /TEXT|BLOB|JSON|VARCHAR|CLOB/i.test(c.type || 'TEXT')).map((c) => c.name);
        if (textColumns.length === 0) continue;

        let rows: any[];
        try {
          rows = db.prepare(`SELECT * FROM "${table}" LIMIT 200`).all();
        } catch {
          continue;
        }

        for (const row of rows) {
          for (const col of textColumns) {
            const val = row[col];
            if (typeof val === 'string' && val.trim().length > 0) {
              messages.push({ role: `${table}.${col}`, text: val });
            }
          }
        }
      }
    } finally {
      db.close();
    }

    return messages;
  }
}

export const conversationHistoryReader = ConversationHistoryReader.getInstance();
