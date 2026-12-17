import { statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = resolve(ROOT_DIR, 'src');
const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

const isFile = (path) =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const resolveFile = (basePath) => {
  if (isFile(basePath)) {
    return pathToFileURL(basePath).href;
  }
  for (const ext of EXTENSIONS) {
    const candidate = `${basePath}${ext}`;
    if (isFile(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export {};',
      };
    }

    if (specifier === 'next/cache') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export function cacheLife() {} export async function io() {}',
      };
    }

    if (specifier.startsWith('@/')) {
      const resolved = resolveFile(resolve(SRC_DIR, specifier.slice(2)));
      if (resolved) return { shortCircuit: true, url: resolved };
    }

    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const resolved = resolveFile(resolve(parentDir, specifier));
      if (resolved) return { shortCircuit: true, url: resolved };
    }

    return nextResolve(specifier, context);
  },
});
