import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rolldown, type Plugin as RolldownPlugin } from 'rolldown';
import { rollup, type Plugin } from 'rollup';
import { afterEach, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** An app whose only icon() call sits in a single-file component another plugin compiles to JS. */
function app(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-order-')));
  temps.push(root);
  writeFileSync(join(root, 'icons.gen.js'), `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('fx');\n`);
  const glyph = (body: string) => ({ body, group: 'G', tags: [] });
  writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'app', icons: { ring: glyph('ring-body'), dot: glyph('dot-body') } }));
  writeFileSync(join(root, 'ring.sfc'), `<script>import { icon } from './icons.gen.js';\nexport default icon('ring');</script>\n`);
  writeFileSync(join(root, 'main.js'), `export { default as ring } from './ring.sfc';\nexport { default as tables } from 'virtual:weasel-icons';\n`);
  return root;
}

const sfc: Plugin = { name: 'fake-sfc', transform: (code, id) => (id.endsWith('.sfc') ? code.replace(/<\/?script>/g, '') : null) };

/** Bundles `input` in app mode with `plugins` listed after weaselIcons, giving its entry's code and its warnings. */
type Build = (input: string, plugins: Plugin[]) => Promise<{ code: string; warnings: string[] }>;

const underRollup: Build = async (input, plugins) => {
  const warnings: string[] = [];
  const bundle = await rollup({ input, plugins: [weaselIcons.rollup({ mode: 'app' }), ...plugins], onwarn: (w) => void warnings.push(w.message) });
  return { code: (await bundle.generate({ format: 'es' })).output[0].code, warnings };
};
const underRolldown: Build = async (input, plugins) => {
  const warnings: string[] = [];
  const bundle = await rolldown({
    input,
    plugins: [weaselIcons.rolldown({ mode: 'app' }), ...(plugins as RolldownPlugin[])],
    onLog: (_level, log) => void warnings.push(log.message),
  });
  return { code: (await bundle.generate({ format: 'es', minify: false })).output[0].code, warnings };
};

describe.each([['rollup', underRollup], ['rolldown', underRolldown]])('under %s, a plugin listed after weaselIcons', (_name, build) => {
  const tables = `export { default as tables } from 'virtual:weasel-icons';\n`;

  it('that compiles a module to JS has its output read, not its source', async () => {
    const { code } = await build(join(app(), 'main.js'), [sfc]);
    expect(code).toMatch(/['"]fx:ring['"]/);
    expect(code).toContain('ring-body');
    expect(code).not.toContain('dot-body');
  });

  it('that writes an icon() call into a source module, or drops its comments, loses neither glyph and repeats no warning', async () => {
    const root = app();
    writeFileSync(join(root, 'macro.ts'), `import { icon } from './icons.gen.js';\nexport const dot = /* @icon */ 'fx:dot';\nexport const any = (n) => icon(n);\nexport const ring = RING;\n`);
    writeFileSync(join(root, 'main.js'), `export * from './macro.ts';\n${tables}`);
    const macro: Plugin = {
      name: 'macro',
      transform: (code, id) => (id.endsWith('macro.ts') ? code.replace('RING', "icon('ring')").replace('/* @icon */', '') : null),
    };
    const { code, warnings } = await build(join(root, 'main.js'), [macro]);
    expect(code).toMatch(/['"]fx:ring['"]/);
    expect(code).toContain('ring-body');
    expect(code).toContain('dot-body');
    expect(warnings.filter((w) => w.includes('computed name'))).toHaveLength(1);
  });

  it('that emits virtual modules has them read, and a re-export in one raises no warning', async () => {
    const root = app();
    const virtual: Record<string, string> = {
      '\0component': `import { icon } from ${JSON.stringify(join(root, 'icons.gen.js'))};\nexport const a = icon('ring');\nexport const b = /* @icon */ 'fx:dot';\n`,
      '\0proxy': `export * from ${JSON.stringify(join(root, 'icons.gen.js'))};\n`,
    };
    const plugin: Plugin = {
      name: 'virtual',
      resolveId: (id) => (Object.hasOwn(virtual, `\0${id}`) ? `\0${id}` : null),
      load: (id) => (Object.hasOwn(virtual, id) ? virtual[id] : null),
    };
    writeFileSync(join(root, 'main.js'), `export * from 'component';\nexport * from 'proxy';\n${tables}`);
    const { code, warnings } = await build(join(root, 'main.js'), [plugin]);
    expect(code).toContain('ring-body');
    expect(code).toContain('dot-body');
    expect(warnings.join()).not.toContain('icon');
  });
});
