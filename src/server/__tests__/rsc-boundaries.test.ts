import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC_DIR = resolve(ROOT_DIR, 'src');

const walkTsFiles = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(full));
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !entry.name.endsWith('.test.ts')
    ) {
      out.push(full);
    }
  }
  return out;
};

const isFile = (filePath: string) =>
  statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;

const resolveImport = (fromFile: string, specifier: string): string | null => {
  let base: string;
  if (specifier.startsWith('@/')) {
    base = resolve(SRC_DIR, specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    base = resolve(dirname(fromFile), specifier);
  } else {
    return null;
  }

  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    const candidate = `${base}${ext}`;
    if (isFile(candidate)) return candidate;
  }
  return null;
};

describe('Next.js RSC client/server module boundaries', () => {
  const files = walkTsFiles(SRC_DIR);
  const fileTexts = new Map(
    files.map((file) => [file, readFileSync(file, 'utf8')] as const),
  );
  const clientFiles = new Set(
    files.filter((file) =>
      /^\s*['"]use client['"];/m.test(fileTexts.get(file) ?? ''),
    ),
  );

  it('forbids server modules from importing non-component values from use-client files', () => {
    const violations: string[] = [];
    const importRegex =
      /import\s+(?!type\b)([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;

    for (const [file, text] of fileTexts) {
      if (clientFiles.has(file)) continue;
      for (const match of text.matchAll(importRegex)) {
        const clause = match[1]?.replace(/\s+/g, ' ').trim() ?? '';
        const specifier = match[2] ?? '';
        const target = resolveImport(file, specifier);
        if (!target || !clientFiles.has(target)) continue;

        const namedMatch = /\{([^}]+)\}/.exec(clause);
        if (!namedMatch) {
          violations.push(
            `${relative(ROOT_DIR, file)} imports "${clause}" from ${relative(ROOT_DIR, target)}`,
          );
          continue;
        }

        for (const raw of namedMatch[1]!.split(',')) {
          const item = raw.trim();
          if (!item || item.startsWith('type ')) continue;
          const originalName = item.split(/\s+as\s+/)[0]!.trim();
          // React components use PascalCase (not ALL_CAPS constants or camelCase helpers).
          const looksLikeComponent =
            /^[A-Z][A-Za-z0-9]*$/.test(originalName) &&
            !/^[A-Z0-9_]+$/.test(originalName);
          if (!looksLikeComponent) {
            violations.push(
              `${relative(ROOT_DIR, file)} imports non-component "${originalName}" from client module ${relative(ROOT_DIR, target)}`,
            );
          }
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  it('forbids wildcard export * from use-client modules in server barrels', () => {
    const violations: string[] = [];
    const wildcardExport = /export\s+\*\s+from\s+['"]([^'"]+)['"]/g;

    for (const [file, text] of fileTexts) {
      if (clientFiles.has(file)) continue;
      for (const match of text.matchAll(wildcardExport)) {
        const target = resolveImport(file, match[1] ?? '');
        if (target && clientFiles.has(target)) {
          violations.push(
            `${relative(ROOT_DIR, file)} uses export * from client module ${relative(ROOT_DIR, target)}`,
          );
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  it('prevents client modules from transitively importing src/server', () => {
    const serverPrefix = `${resolve(SRC_DIR, 'server')}/`;
    const visited = new Set(clientFiles);
    const queue = [...clientFiles];
    const violations: string[] = [];
    const depRegex =
      /(?:import|export)\s+(?!type\b)[\s\S]*?\s+from\s+['"]([^'"]+)['"]/g;

    while (queue.length > 0) {
      const current = queue.shift()!;
      const text = fileTexts.get(current) ?? '';
      for (const match of text.matchAll(depRegex)) {
        const target = resolveImport(current, match[1] ?? '');
        if (!target) continue;
        if (target.startsWith(serverPrefix)) {
          violations.push(
            `${relative(ROOT_DIR, current)} -> ${relative(ROOT_DIR, target)}`,
          );
          continue;
        }
        if (!visited.has(target)) {
          visited.add(target);
          queue.push(target);
        }
      }
    }

    assert.deepEqual(violations, []);
  });
});
