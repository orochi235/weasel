import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { depGraph, linksTable, resolverFor } from './test-deps.mjs';

const root = mkdtempSync(join(tmpdir(), 'test-deps-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const TREE: Record<string, string> = {
  'packages/lib/package.json': JSON.stringify({ name: '@t/lib', exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } } }),
  'packages/lib/src/index.ts': "export * from './a';\nexport { b } from './b';\nexport * as ns from './c';\n",
  'packages/lib/src/a.ts': "import { helper } from './helper';\nexport const a = helper + 1;\n",
  'packages/lib/src/b.ts': 'export const b = 2;\n',
  'packages/lib/src/c.ts': 'export const c = 3;\n',
  'packages/lib/src/helper.ts': 'export const helper = 0;\n',
  'packages/lib/src/types.ts': "import { b } from './b';\nexport type A = typeof b;\n",
  'named.test.ts': "import { a } from '@t/lib';\nvoid a;\n",
  'member.test.ts': "import * as lib from '@t/lib';\nvoid lib.b;\n",
  'computed.test.ts': "import * as lib from '@t/lib';\nconst k = 'a' as const;\nvoid lib[k];\n",
  'bare.test.ts': "import '@t/lib';\n",
  'typed.test.ts': "import { type A } from './packages/lib/src/types';\nexport const x: A = 2;\n",
  'starAs.test.ts': "import { ns } from '@t/lib';\nvoid ns;\n",
};
for (const [path, text] of Object.entries(TREE)) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}
const files = new Map(Object.entries(TREE).map(([path, text]) => [path, createHash('sha1').update(text).digest('hex')]));
const graph = (mode = 'name') => depGraph({
  files, mode, resolve: resolverFor(root, files),
  links: linksTable(files, { read: (path: string) => readFileSync(join(root, path), 'utf8') }),
});
const lib = (...names: string[]) => names.map((n) => `packages/lib/src/${n}.ts`);

describe('name-level dependencies', () => {
  it('follow a named import through the barrel to the module defining it, and its imports', () => {
    expect([...graph().depsOf('named.test.ts')].sort()).toEqual(['named.test.ts', ...lib('a', 'helper', 'index')].sort());
  });

  it('read the members a namespace import uses', () => {
    expect([...graph().depsOf('member.test.ts')].sort()).toEqual(['member.test.ts', ...lib('b', 'index')].sort());
  });

  it('keep the module whole for a computed member, a bare import and `export * as`', () => {
    const whole = lib('a', 'b', 'c', 'helper', 'index');
    expect([...graph().depsOf('computed.test.ts')].sort()).toEqual(['computed.test.ts', ...whole].sort());
    expect([...graph().depsOf('bare.test.ts')].sort()).toEqual(['bare.test.ts', ...whole].sort());
    expect([...graph().depsOf('starAs.test.ts')]).toEqual(expect.arrayContaining(lib('c', 'index')));
  });

  it('take a module whole on request, with what it re-exports', () => {
    expect([...graph().depsOf(lib('index')[0]!, { whole: true })].sort()).toEqual(lib('a', 'b', 'c', 'helper', 'index').sort());
    expect([...graph().depsOf(lib('index')[0]!)]).toEqual(lib('index'));
  });

  it('leave out an import that names only types', () => {
    expect([...graph().depsOf('typed.test.ts')]).toEqual(['typed.test.ts']);
  });

  it('follow every import whole in module mode, as vitest related did', () => {
    expect([...graph('module').depsOf('named.test.ts')]).toEqual(expect.arrayContaining(lib('b', 'c')));
  });

  it('select the tests that reach a seed in one walk back', () => {
    const tests = ['named.test.ts', 'member.test.ts', 'computed.test.ts', 'bare.test.ts', 'typed.test.ts'];
    expect(graph().testsReaching(tests, new Set(lib('b')))).toEqual(['member.test.ts', 'computed.test.ts', 'bare.test.ts']);
    expect(graph().testsReaching(tests, new Set(['typed.test.ts']))).toEqual(['typed.test.ts']);
  });
});
