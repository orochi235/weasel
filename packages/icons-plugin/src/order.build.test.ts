import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rolldown } from 'rolldown';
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

describe.each([
  ['rollup', async (input: string) => (await (await rollup({ input, plugins: [weaselIcons.rollup({ mode: 'app' }), sfc], onwarn: () => {} })).generate({ format: 'es' })).output],
  ['rolldown', async (input: string) => (await (await rolldown({ input, plugins: [weaselIcons.rolldown({ mode: 'app' }), sfc], logLevel: 'silent' })).generate({ format: 'es', minify: false })).output],
])('under %s, a plugin listed after weaselIcons that compiles a module to JS', (_name, build) => {
  it('has its output read, not its source', async () => {
    const root = app();
    const [chunk] = await build(join(root, 'main.js'));
    const code = (chunk as { code: string }).code;
    expect(code).toMatch(/['"]fx:ring['"]/);
    expect(code).toContain('ring-body');
    expect(code).not.toContain('dot-body');
  });
});
