import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const srcTauriDir = path.join(rootDir, 'src-tauri');
const mirrorDir = path.join(rootDir, 'src', 'src-tauri');

function collectRelativeFiles(baseDir: string, currentDir: string = baseDir): string[] {
  const results: string[] = [];
  if (!fs.existsSync(currentDir)) return results;

  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    if (entry.name === 'target') continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRelativeFiles(baseDir, fullPath));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, fullPath).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

export function syncSrcTauriToSrc(): { syncedCount: number; files: string[] } {
  const files = collectRelativeFiles(srcTauriDir);
  if (fs.existsSync(mirrorDir)) {
    fs.rmSync(mirrorDir, { recursive: true, force: true });
  }
  for (const rel of files) {
    const from = path.join(srcTauriDir, rel);
    const to = path.join(mirrorDir, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  return { syncedCount: files.length, files };
}

export function verifySrcTauriParity(): { identical: boolean; missing: string[]; mismatched: string[] } {
  const sourceFiles = collectRelativeFiles(srcTauriDir);
  const mirrorFiles = collectRelativeFiles(mirrorDir);
  const missing: string[] = [];
  const mismatched: string[] = [];

  for (const rel of sourceFiles) {
    const mirrorPath = path.join(mirrorDir, rel);
    if (!fs.existsSync(mirrorPath)) {
      missing.push(rel);
      continue;
    }
    const a = fs.readFileSync(path.join(srcTauriDir, rel));
    const b = fs.readFileSync(mirrorPath);
    if (!a.equals(b)) {
      mismatched.push(rel);
    }
  }

  for (const rel of mirrorFiles) {
    if (!sourceFiles.includes(rel)) {
      mismatched.push(`extra:${rel}`);
    }
  }

  return {
    identical: missing.length === 0 && mismatched.length === 0,
    missing,
    mismatched,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = syncSrcTauriToSrc();
  console.log(`[Rocket-engine] Synced ${result.syncedCount} src-tauri files into src/src-tauri.`);
}
