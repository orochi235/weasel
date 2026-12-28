import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rollup, type Plugin, type RollupCache } from 'rollup';
import { afterEach, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const gen = (ns: string) => `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('${ns}');\n`;
const glyph = (body: string) => ({ body, group: 'G', tags: [] });

/** An app whose `a.js` names `undo`, beside the table that holds it. */
function app(): { root: string; write: (name: string, code: string) => void } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-cache-')));
  temps.push(root);
  const write = (name: string, code: string) => writeFileSync(join(root, name), code);
  write('icons.gen.js', gen('fx'));
  write('icons.table.json', JSON.stringify({ namespace: 'fx', owner: 'app', icons: { undo: glyph('undo-body'), ring: glyph('ring-body') } }));
  write('a.js', `import { icon } from './icons.gen.js';\nexport const a = icon('undo');\n`);
  write('main.js', `export { a } from './a.js';\nexport { default as tables } from 'virtual:weasel-icons';\n`);
  return { root, write };
}

async function build(root: string, plugin: Plugin | Plugin[], cache?: RollupCache) {
  const bundle = await rollup({ input: join(root, 'main.js'), cache, plugins: [plugin], onwarn: () => {} });
  const { output } = await bundle.generate({ format: 'es' });
  return { code: output[0].code, cache: bundle.cache! };
}

describe('a rollup build given another build\'s cache', () => {
  it('ships the glyphs its cached modules name, with a new plugin instance', async () => {
    const { root } = app();
    const first = await build(root, weaselIcons.rollup({ mode: 'app' }));
    expect(first.code).toContain('undo-body');
    const second = await build(root, weaselIcons.rollup({ mode: 'app' }), first.cache);
    expect(second.code).toContain('undo-body');
    expect(second.code).not.toContain('ring-body');
  });

  it('transforms a cached module afresh when the namespace its icons.gen gives changes', async () => {
    const { root, write } = app();
    const first = await build(root, weaselIcons.rollup({ mode: 'app' }));
    write('icons.gen.js', gen('fy'));
    write('icons.table.json', JSON.stringify({ namespace: 'fy', owner: 'app', icons: { undo: glyph('fy-undo-body') } }));
    const second = await build(root, weaselIcons.rollup({ mode: 'app' }), first.cache);
    expect(second.code).toMatch(/['"]fy:undo['"]/);
    expect(second.code).toContain('fy-undo-body');
  });

  it('keeps a library build\'s annotations on its cached modules', async () => {
    const { root } = app();
    const lib = async (cache?: RollupCache) => {
      const bundle = await rollup({ input: join(root, 'a.js'), cache, plugins: [weaselIcons.rollup({ mode: 'library' })] });
      return { code: (await bundle.generate({ format: 'es' })).output[0].code, cache: bundle.cache! };
    };
    const first = await lib();
    expect(first.code).toMatch(/\/\* @icon \*\/ ['"]fx:undo['"]/);
    expect((await lib(first.cache)).code).toMatch(/\/\* @icon \*\/ ['"]fx:undo['"]/);
  });

  it('brings back a glyph a later plugin wrote into a cached module', async () => {
    const { root, write } = app();
    write('a.js', `import './icons.gen.js';\nexport const a = RING;\nexport const b = /* @icon */ 'fx:undo';\n`);
    const macro: Plugin = { name: 'macro', transform: (code, id) => (id.endsWith('a.js') ? { code: code.replace('RING', "/* @icon */ 'fx:ring'"), map: null } : null) };
    const plugins = () => [weaselIcons.rollup({ mode: 'app' }), macro].flat();
    const first = await build(root, plugins());
    const second = await build(root, plugins(), first.cache);
    for (const { code } of [first, second]) {
      expect(code).toContain('ring-body');
      expect(code).toContain('undo-body');
    }
  });

  it('keeps the refs of a module that left the graph in a build that failed, once it returns from the cache', async () => {
    const { root, write } = app();
    const plugin = weaselIcons.rollup({ mode: 'app' });
    const first = await build(root, plugin);
    write('main.js', `import { icon } from './icons.gen.js';\nexport const b = icon('gone');\nexport { default as tables } from 'virtual:weasel-icons';\n`);
    await expect(build(root, plugin, first.cache)).rejects.toThrow(/fx:gone/);
    write('main.js', `export { a } from './a.js';\nexport { default as tables } from 'virtual:weasel-icons';\n`);
    const third = await build(root, plugin, first.cache);
    expect(third.code).toContain('undo-body');
  });
});
