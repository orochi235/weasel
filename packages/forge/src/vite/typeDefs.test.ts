// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReadApi } from './apiTable';
import { createPropReader, type PropReader } from './propTypes';

const FILES: Record<string, string> = {
  'Generic.ts': `interface T { enabled: boolean }
export const Generic = (_props: { onValue?: <T>(value: T) => T; keyed?: { [T in 'a' | 'b']: T } }) => null;
`,
  'models.ts': '/** How a chart is drawn. */\nexport interface Options { dense: boolean }\n',
  'Qualified.ts': `import type * as Models from './models';
export const Qualified = (_props: { options?: Models.Options }) => null;
`,
  'selection.ts': 'export interface Selection { ids: string[] }\n',
  'Inline.ts': "export const Inline = (_props: { selection?: import('./selection').Selection }) => null;\n",
};

const STORIES: Record<string, string> = {
  generic: `import { Generic } from './Generic';\nexport default { component: Generic };\n`,
  qualified: `import { Qualified } from './Qualified';\nexport default { component: Qualified };\n`,
  inline: `import { Inline } from './Inline';\nexport default { component: Inline };\n`,
};

describe('the type definitions an API carries', () => {
  let root: string;
  let reader: PropReader;
  const at = (name: string) => join(root, name);
  const api = (name: string): ReadApi | null => reader.api(at(`${name}.stories.ts`));

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-type-defs-')));
    for (const [name, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(name)), { recursive: true });
      writeFileSync(at(name), text);
    }
    for (const [name, text] of Object.entries(STORIES)) writeFileSync(at(`${name}.stories.ts`), text);
    const stories = Object.keys(STORIES).map((name) => at(`${name}.stories.ts`));
    const made = await createPropReader(root, () => stories);
    if (!made) throw new Error('typescript did not load');
    reader = made;
  });

  it('defines no project type for a name the prop type binds as its own type parameter', () => {
    expect(api('generic')?.types?.T).toBeUndefined();
  });

  it('defines a project type named through a namespace import under its dotted name', () => {
    const table = api('qualified');
    expect(table?.types?.['Models.Options']).toEqual({ text: 'interface Options {\n    dense: boolean;\n}', description: 'How a chart is drawn.' });
    expect(table?.sources).toContain(at('models.ts'));
  });

  it('defines a project type an inline import type names, and watches its file', () => {
    const table = api('inline');
    expect(table?.types?.Selection?.text).toMatch(/^interface Selection \{\s+ids: string\[\];\s+\}$/);
    expect(table?.sources).toContain(at('selection.ts'));
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});
