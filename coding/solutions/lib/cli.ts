import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** True when this module was started with `npx tsx <file>`, false when it was imported (for example by a test). */
export function isMain(metaUrl: string): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return pathToFileURL(realpathSync(entry)).href === metaUrl;
  } catch {
    return false;
  }
}

/** Reads a sample file given on the command line, or the default path when none is given. */
export function readInput(defaultPath: string, argIndex = 2): { path: string; text: string } {
  const path = process.argv[argIndex] ?? defaultPath;
  return { path, text: readFileSync(path, 'utf8') };
}
