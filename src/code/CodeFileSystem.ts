import fs from 'node:fs';
import path from 'node:path';
import { logger } from '../core/Logger.js';

export interface ViewFileResult {
  filePath: string;
  totalLines: number;
  totalBytes: number;
  startLine: number;
  endLine: number;
  content: string;
  truncated: boolean;
}

export interface EditFileResult {
  filePath: string;
  success: boolean;
  replacementsCount: number;
  message?: string;
}

export interface GrepMatch {
  filePath: string;
  lineNumber: number;
  lineContent: string;
}

export interface GrepResult {
  query: string;
  matches: GrepMatch[];
  totalMatches: number;
}

export interface FileEntryInfo {
  name: string;
  relativePath: string;
  isDir: boolean;
  sizeBytes?: number;
  childCount?: number;
}

export class CodeFileSystem {
  private static instance: CodeFileSystem;

  public static getInstance(): CodeFileSystem {
    if (!CodeFileSystem.instance) {
      CodeFileSystem.instance = new CodeFileSystem();
    }
    return CodeFileSystem.instance;
  }

  /**
   * Reads file content with 1-indexed lines, optional line range, and byte offset limit.
   */
  public async viewFile(
    filePath: string,
    startLine?: number,
    endLine?: number,
    contentOffset = 0
  ): Promise<ViewFileResult> {
    const absPath = path.resolve(filePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File not found: ${absPath}`);
    }

    const stat = fs.statSync(absPath);
    const rawBuffer = fs.readFileSync(absPath);
    const totalBytes = stat.size;

    const rawText = rawBuffer.toString('utf8', contentOffset);
    const allLines = rawText.split(/\r?\n/);
    const totalLines = allLines.length;

    const sLine = Math.max(1, startLine ?? 1);
    const eLine = Math.min(totalLines, endLine ?? Math.min(totalLines, sLine + 799));

    const slice = allLines.slice(sLine - 1, eLine);
    const numbered = slice
      .map((line, idx) => `${sLine + idx}: ${line}`)
      .join('\n');

    return {
      filePath: absPath,
      totalLines,
      totalBytes,
      startLine: sLine,
      endLine: eLine,
      content: numbered,
      truncated: eLine < totalLines,
    };
  }

  /**
   * Writes content to file, creating parent directories automatically.
   */
  public async writeFile(filePath: string, content: string, overwrite = true): Promise<boolean> {
    const absPath = path.resolve(filePath);
    if (fs.existsSync(absPath) && !overwrite) {
      throw new Error(`File already exists and overwrite is false: ${absPath}`);
    }

    const dir = path.dirname(absPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(absPath, content, 'utf8');
    logger.info('CODE_FS', `Wrote file ${absPath} (${Buffer.byteLength(content)} bytes)`);
    return true;
  }

  /**
   * Performs surgical search-and-replace on file content.
   */
  public async editFile(
    filePath: string,
    targetContent: string,
    replacementContent: string,
    allowMultiple = false
  ): Promise<EditFileResult> {
    const absPath = path.resolve(filePath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`File not found: ${absPath}`);
    }

    const existing = fs.readFileSync(absPath, 'utf8');
    if (!existing.includes(targetContent)) {
      return {
        filePath: absPath,
        success: false,
        replacementsCount: 0,
        message: 'TargetContent not found in file',
      };
    }

    const occurrences = existing.split(targetContent).length - 1;
    if (occurrences > 1 && !allowMultiple) {
      return {
        filePath: absPath,
        success: false,
        replacementsCount: occurrences,
        message: `TargetContent appears ${occurrences} times in file; allowMultiple must be true`,
      };
    }

    let updated: string;
    if (allowMultiple) {
      updated = existing.split(targetContent).join(replacementContent);
    } else {
      updated = existing.replace(targetContent, replacementContent);
    }

    fs.writeFileSync(absPath, updated, 'utf8');
    logger.info('CODE_FS', `Edited file ${absPath} (${occurrences} replacements)`);
    return {
      filePath: absPath,
      success: true,
      replacementsCount: occurrences,
    };
  }

  /**
   * Performs regex or literal search across files.
   */
  public async grepSearch(
    searchPath: string,
    query: string,
    isRegex = false,
    caseInsensitive = true,
    maxResults = 50
  ): Promise<GrepResult> {
    const absPath = path.resolve(searchPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Search path not found: ${absPath}`);
    }

    const flags = caseInsensitive ? 'i' : '';
    const regex = isRegex
      ? new RegExp(query, flags)
      : new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);

    const matches: GrepMatch[] = [];

    const searchDir = (dir: string) => {
      if (matches.length >= maxResults) return;
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (matches.length >= maxResults) break;
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.venv') continue;

        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          searchDir(fullPath);
        } else if (entry.isFile()) {
          try {
            const content = fs.readFileSync(fullPath, 'utf8');
            const lines = content.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
              if (regex.test(lines[i])) {
                matches.push({
                  filePath: fullPath,
                  lineNumber: i + 1,
                  lineContent: lines[i].trim(),
                });
                if (matches.length >= maxResults) break;
              }
            }
          } catch {}
        }
      }
    };

    const stat = fs.statSync(absPath);
    if (stat.isDirectory()) {
      searchDir(absPath);
    } else {
      const content = fs.readFileSync(absPath, 'utf8');
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (regex.test(lines[i])) {
          matches.push({
            filePath: absPath,
            lineNumber: i + 1,
            lineContent: lines[i].trim(),
          });
          if (matches.length >= maxResults) break;
        }
      }
    }

    return {
      query,
      matches,
      totalMatches: matches.length,
    };
  }

  /**
   * Lists directory contents with child metadata.
   */
  public async listDir(dirPath: string): Promise<FileEntryInfo[]> {
    const absPath = path.resolve(dirPath);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Directory not found: ${absPath}`);
    }

    const entries = fs.readdirSync(absPath, { withFileTypes: true });
    return entries.map((e) => {
      const fullPath = path.join(absPath, e.name);
      const isDir = e.isDirectory();
      let sizeBytes: number | undefined;
      let childCount: number | undefined;

      try {
        if (isDir) {
          childCount = fs.readdirSync(fullPath).length;
        } else {
          sizeBytes = fs.statSync(fullPath).size;
        }
      } catch {}

      return {
        name: e.name,
        relativePath: e.name,
        isDir,
        sizeBytes,
        childCount,
      };
    });
  }
}

export const codeFileSystem = CodeFileSystem.getInstance();
