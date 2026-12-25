import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rolldown } from 'rolldown';
import { rollup } from 'rollup';
import { build as viteBuild, type Rollup } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function app(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-maps-')));
  temps.push(root);
  writeFileSync(join(root, 'icons.gen.js'), `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('fx');\n`);
  writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'app', icons: { ring: { body: 'ring-body', group: 'G', tags: [] } } }));
  writeFileSync(join(root, 'main.js'), `import { icon } from './icons.gen.js';\nexport const ring = icon('ring');\nexport { default as tables } from 'virtual:weasel-icons';\n`);
  return root;
}

type Sourcemap = boolean | 'inline';
interface Written {
  readonly fileName: string;
  readonly text: string;
}

/** Every file a build writes, its maps included, as text. */
const written = (output: readonly (Rollup.OutputChunk | Rollup.OutputAsset | { type: string; fileName: string; code?: string; map?: unknown; source?: unknown })[]): Written[] =>
  output.flatMap((o) => {
    if (o.type === 'asset') return [{ fileName: o.fileName, text: String((o as { source: unknown }).source) }];
    const { code, map } = o as { code: string; map?: { toString(): string } | null };
    return [{ fileName: o.fileName, text: code }, ...(map ? [{ fileName: `${o.fileName}.map`, text: map.toString() }] : [])];
  });

const builders: [string, (input: string, sourcemap: Sourcemap) => Promise<Written[]>][] = [
  ['rollup', async (input, sourcemap) => written((await (await rollup({ input, plugins: [weaselIcons.rollup({ mode: 'app' })] })).generate({ format: 'es', sourcemap })).output)],
  ['rolldown', async (input, sourcemap) => written((await (await rolldown({ input, plugins: [weaselIcons.rolldown({ mode: 'app' })] })).generate({ format: 'es', sourcemap, minify: false })).output)],
  [
    'vite',
    async (input, sourcemap) => {
      const out = await viteBuild({
        root: join(input, '..'),
        logLevel: 'silent',
        configFile: false,
        plugins: [weaselIcons.vite({ mode: 'app' })],
        build: { write: false, minify: false, sourcemap, lib: { entry: input, formats: ['es'], fileName: 'main' } },
      });
      return written((Array.isArray(out) ? out[0]! : (out as Rollup.RollupOutput)).output);
    },
  ],
];

describe.each(builders)('a %s build with source maps', (_name, build) => {
  it.each([true, 'inline'] as const)('writes the same files twice, and no variant marker in them (sourcemap %s)', async (sourcemap) => {
    const root = app();
    const first = await build(join(root, 'main.js'), sourcemap);
    const second = await build(join(root, 'main.js'), sourcemap);
    expect(second).toEqual(first);
    expect(first.some((f) => f.text.includes('ring-body'))).toBe(true);
    for (const f of first) expect(f.text, f.fileName).not.toContain('__WEASEL_ICONS_');
  });
});
