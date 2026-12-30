import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildOrder, packagesHolding, unnameableTypes } from './check-unnameable-types.mjs';

const ROOT = '/repo';
const ws = (name: string) => ({ dir: `${ROOT}/packages/${name}`, manifest: { name } });

describe('packagesHolding', () => {
  const all = [ws('core'), ws('core-extra'), ws('ui')];

  it('keeps the packages a path falls inside, and every package for no paths', () => {
    const names = (paths: string[]) => packagesHolding(all, paths, ROOT).map((w) => w.manifest.name);
    expect(names(['packages/ui/src/Select.tsx', 'docs/x.md'])).toEqual(['ui']);
    expect(names(['packages/core/src/a.ts'])).toEqual(['core']);
    expect(names(['apps/site/a.ts'])).toEqual([]);
    expect(names([])).toEqual(['core', 'core-extra', 'ui']);
  });
});

describe('buildOrder', () => {
  const graph = new Map([['geom', []], ['core', ['geom']], ['ui', ['core']], ['forge', ['ui', 'core']]]);

  it('builds each wanted package after its siblings, and an unwanted sibling only when it has no dist', () => {
    expect(buildOrder(graph, ['forge', 'core'], () => true)).toEqual(['core', 'forge']);
    expect(buildOrder(graph, ['forge'], (n) => n !== 'geom')).toEqual(['forge']);
    expect(buildOrder(graph, ['ui'], (n) => n !== 'geom')).toEqual(['ui']);
    expect(buildOrder(graph, ['ui'], () => false)).toEqual(['geom', 'core', 'ui']);
  });
});


it('finds public sibling types named by a function core re-exports', () => {
  const root = mkdtempSync(join(tmpdir(), 'weasel-unnameable-'));
  const manifest = { name: '@weasel-js/core', exports: { '.': { types: './dist/index.d.ts' } },
    dependencies: { '@weasel-js/geom': '1.0.0' } };
  const core = join(root, 'packages/core');
  const geom = join(core, 'node_modules/@weasel-js/geom');
  const entry = join(core, 'dist/index.d.ts');
  try {
    mkdirSync(join(core, 'dist'), { recursive: true });
    mkdirSync(join(geom, 'dist'), { recursive: true });
    writeFileSync(join(geom, 'package.json'), JSON.stringify({
      name: '@weasel-js/geom',
      exports: { '.': { types: './dist/index.d.ts' }, './package.json': './package.json' },
    }));
    writeFileSync(join(geom, 'dist/index.d.ts'), `
      export type Opcode = 0 | 1;
      type PrivateOpcode = 2;
      type BundledOnly = 4;
      export { BundledOnly as a };
      /** @internal */
      export type InternalOpcode = 3;
      export function count(code: Opcode | PrivateOpcode | InternalOpcode | BundledOnly): number;
      export function count(code: number): number | undefined;
      export {};
    `);
    writeFileSync(entry, "export { count } from '@weasel-js/geom';");
    expect(unnameableTypes(core, manifest)).toEqual(['Opcode']);
    writeFileSync(entry, "export { count, type Opcode } from '@weasel-js/geom';");
    expect(unnameableTypes(core, manifest)).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
