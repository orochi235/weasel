import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { walk } from './check-engine-boundary.mjs';

describe('the engine-boundary walk', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  /** A one-file start importing `source`. */
  const start = (source: string): string => {
    dir = mkdtempSync(join(tmpdir(), 'engine-boundary-'));
    const file = join(dir, 'start.ts');
    writeFileSync(file, source);
    return file;
  };

  it('reports a banned package reached through a sibling package, with its chain', () => {
    const file = start("import { booleanOfPaths } from '@weasel-js/geom/booleans';\nconsole.log(booleanOfPaths);\n");
    const { found, unresolved } = walk([file], { values: true, banned: ['polygon-clipping'] });
    expect(unresolved).toEqual([]);
    const chain = found.get('polygon-clipping');
    expect(chain?.[0]).toBe(file);
    expect(chain?.slice(1).every((f: string) => f.startsWith('packages/geom/src/'))).toBe(true);
  });

  it('stops at a banned sibling rather than walking into it', () => {
    const file = start("import { WeaselRenderer } from '@weasel-js/renderer';\nconsole.log(WeaselRenderer);\n");
    const { found } = walk([file], { values: true, banned: ['@weasel-js/renderer'] });
    expect(found.get('@weasel-js/renderer')).toEqual([file]);
  });

  it('skips a type-only import on a value walk', () => {
    const file = start("import type { Path } from '@weasel-js/geom/booleans';\nexport type P = Path;\n");
    expect(walk([file], { values: true, banned: ['polygon-clipping'] }).found.size).toBe(0);
  });
});
