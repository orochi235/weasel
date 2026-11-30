import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../..');
const packages = resolve(src, '../..');

// Runtime imports only: `import type` and `export type` are erased. Dynamic `import()` counts, since a lazy load
// still loads.
const STATIC = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
const DYNAMIC = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

function specifiersOf(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const m of text.matchAll(STATIC)) if (!m[2]) out.push(m[3] as string);
  for (const m of text.matchAll(DYNAMIC)) out.push(m[1] as string);
  return out;
}

function resolveRelative(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  const files = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')];
  const found = files.find((p) => existsSync(p));
  if (found) return found;
  return existsSync(base) && statSync(base).isFile() ? base : null;
}

/** Every labkit module `entry` loads, and every package it names. */
function graphOf(entry: string): { modules: Set<string>; bare: Set<string> } {
  const modules = new Set<string>();
  const bare = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop() as string;
    if (modules.has(file)) continue;
    modules.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    for (const spec of specifiersOf(file)) {
      if (!spec.startsWith('.')) {
        bare.add(spec);
        continue;
      }
      const to = resolveRelative(file, spec);
      if (!to) throw new Error(`${relative(src, file)}: cannot resolve ${spec}`);
      queue.push(to);
    }
  }
  return { modules, bare };
}

/** The workspace packages `name` depends on, transitively, by their manifests. */
function packageClosureOf(names: Iterable<string>): Set<string> {
  const dirs = new Map<string, string>();
  const seen = new Set<string>();
  const queue = [...names];
  while (queue.length) {
    const name = queue.pop() as string;
    if (seen.has(name) || !name.startsWith('@weasel-js/')) continue;
    seen.add(name);
    const dir = dirs.get(name) ?? join(packages, name.slice('@weasel-js/'.length));
    const manifest = join(dir, 'package.json');
    if (!existsSync(manifest)) continue;
    const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
    queue.push(...Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }));
  }
  return seen;
}

const packageOf = (spec: string) =>
  spec
    .split('/')
    .slice(0, spec.startsWith('@') ? 2 : 1)
    .join('/');

it('the lite loupe loads nothing under loupe/lens', () => {
  const { modules } = graphOf(join(here, 'index.ts'));
  const lens = [...modules].map((m) => relative(src, m)).filter((m) => m.startsWith('loupe/lens/'));
  expect(lens).toEqual([]);
});

it('the lite loupe never imports the @weasel-js/core barrel, which carries SceneCanvas', () => {
  const { modules, bare } = graphOf(join(here, 'index.ts'));
  const fromCore = [...modules]
    .filter(
      (m) => /\.tsx?$/.test(m) && specifiersOf(m).some((s) => packageOf(s) === '@weasel-js/core'),
    )
    .map((m) => relative(src, m));
  expect(fromCore).toEqual([]);
  const closure = packageClosureOf([...bare].map(packageOf));
  expect(closure.has('@weasel-js/core')).toBe(false);
});

it('walks into a directory import, through its index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lk-no-overlay-'));
  try {
    mkdirSync(join(dir, 'inner'));
    writeFileSync(join(dir, 'entry.ts'), "export * from './inner';\n");
    writeFileSync(join(dir, 'inner', 'index.ts'), "import 'pkg-behind-dir';\n");
    const { modules, bare } = graphOf(join(dir, 'entry.ts'));
    expect(modules.has(join(dir, 'inner', 'index.ts'))).toBe(true);
    expect(bare.has('pkg-behind-dir')).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
