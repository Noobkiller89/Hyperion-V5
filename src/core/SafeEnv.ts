import path from 'node:path';

/**
 * Environment for child processes. Some launchers (for example a Git-Bash based IDE terminal) start the server
 * with a PATH that lacks the Windows system folders, so plain commands such as `whoami` or `powershell` "do not
 * exist". Make sure the system folders are always on PATH (appended, so the user's own order still wins).
 */
export function safeEnv(extra?: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra };
  if (process.platform !== 'win32') return env;
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path';
  const rootKey = Object.keys(env).find((k) => ['systemroot', 'windir'].includes(k.toLowerCase()));
  const root = (rootKey && env[rootKey]) || 'C:/Windows';
  const required = [path.join(root, 'System32'), root, path.join(root, 'System32', 'Wbem'), path.join(root, 'System32', 'WindowsPowerShell', 'v1.0')];
  const current = (env[key] || '').split(';').filter(Boolean);
  const have = new Set(current.map((p) => p.toLowerCase().replace(/[\/]+$/, '')));
  for (const dir of required) if (!have.has(dir.toLowerCase())) current.push(dir);
  env[key] = current.join(';');
  // Without PATHEXT, bare names such as `whoami` do not resolve to `whoami.exe`.
  if (!Object.keys(env).some((k) => k.toLowerCase() === 'pathext')) env.PATHEXT = '.COM;.EXE;.BAT;.CMD;.VBS;.JS;.WSH;.MSC';
  return env;
}
