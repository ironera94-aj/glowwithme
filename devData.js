import fs from 'node:fs';
import path from 'node:path';

/** Resolves a request URL to a file inside dataDir, or null (blocks ../ traversal, encoded variants, sibling-prefix dirs). */
export function resolveDataFile(dataDir, requestUrl) {
  let rel;
  try { rel = decodeURIComponent((requestUrl || '/').split('?')[0].split('#')[0]); } catch { return null; }
  if (rel.includes('\0')) return null;
  const root = path.resolve(dataDir);
  const filePath = path.resolve(root, `.${path.sep}${rel.replace(/^[/\\]+/, '')}`);
  const inside = path.relative(root, filePath);
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) return null;
  try { return fs.statSync(filePath).isFile() ? filePath : null; } catch { return null; }
}
