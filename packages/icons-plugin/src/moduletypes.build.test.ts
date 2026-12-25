import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rolldown, type InputOptions } from 'rolldown';
import { afterEach, describe, expect, it } from 'vitest';
import { weaselIcons } from './index';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function app(files: Record<string, string>): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-icons-types-')));
  temps.push(root);
  writeFileSync(join(root, 'icons.gen.js'), `const scopedIcon = (ns) => (n) => ns + ':' + n;\nexport const icon = scopedIcon('fx');\n`);
  writeFileSync(join(root, 'icons.table.json'), JSON.stringify({ namespace: 'fx', owner: 'app', icons: { ring: { body: 'ring-body', group: 'G', tags: [] } } }));
  for (const [name, code] of Object.entries(files)) writeFileSync(join(root, name), code);
  return root;
}

async function build(root: string, moduleTypes: InputOptions['moduleTypes']) {
  const warnings: string[] = [];
  const bundle = await rolldown({
    input: join(root, 'main.js'),
    moduleTypes,
    plugins: [weaselIcons.rolldown({ mode: 'app' })],
    onLog: (_level, log) => void warnings.push(log.message),
  });
  const { output } = await bundle.generate({ format: 'es', minify: false });
  return { code: output[0].code, warnings: warnings.join('\n') };
}

describe('under rolldown, the module type the build gives a module', () => {
  it('sets the grammar a .js module holding TypeScript is read in', async () => {
    const root = app({
      'main.js': `import { icon } from './icons.gen.js';\nconst ring: string = icon('ring');\nexport { ring };\nexport { default as tables } from 'virtual:weasel-icons';\n`,
    });
    const { code, warnings } = await build(root, { '.js': 'ts' });
    expect(code).toMatch(/['"]fx:ring['"]/);
    expect(code).toContain('ring-body');
    expect(warnings).not.toMatch(/did not parse/);
  });

  it('skips a module that is not code, however its text reads', async () => {
    const root = app({
      'note.txt': `see /* @icon */ 'fx:nope' here\n`,
      'main.js': `import note from './note.txt';\nexport { note };\nexport { default as tables } from 'virtual:weasel-icons';\n`,
    });
    const { code } = await build(root, { '.txt': 'text' });
    expect(code).toContain('fx:nope');
  });
});
