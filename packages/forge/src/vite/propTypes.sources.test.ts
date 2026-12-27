// @vitest-environment node
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPropReader, type PropReader } from './propTypes';

describe('createPropReader sources', () => {
  let root: string;
  let reader: PropReader;
  const at = (name: string) => join(root, name);

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-prop-sources-')));
    writeFileSync(at('tone.ts'), `export type Tone = 'quiet' | 'loud';\n`);
    writeFileSync(at('ink.ts'), `export type Ink = 'red' | 'blue';\n`);
    writeFileSync(
      at('ToneProps.ts'),
      `import type { Tone } from './tone';\nimport type { Ink } from './ink';\nexport interface ToneProps { tone?: Tone; style?: { ink: Ink } }\n`,
    );
    writeFileSync(at('Toned.ts'), `import type { ToneProps } from './ToneProps';\nexport const Toned = (_props: ToneProps) => null;\n`);
    writeFileSync(at('toned.stories.ts'), `import { Toned } from './Toned';\nexport default { component: Toned };\n`);
    writeFileSync(at('PickProps.ts'), `export interface PickProps { onPick?: () => void }\n`);
    writeFileSync(at('Picker.ts'), `import type { PickProps } from './PickProps';\nexport const Picker = (_props: PickProps) => null;\n`);
    writeFileSync(at('picker.stories.ts'), `import { Picker } from './Picker';\nexport default { component: Picker };\n`);
    const stories = ['toned.stories.ts', 'picker.stories.ts'].map(at);
    const made = await createPropReader(root, () => stories);
    if (!made) throw new Error('typescript did not load');
    reader = made;
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("names the files a prop's type and a field's type are declared in, so an edit to an alias reaches the story", () => {
    expect(reader.read(at('toned.stories.ts'))?.sources.sort()).toEqual([at('ToneProps.ts'), at('Toned.ts'), at('ink.ts'), at('tone.ts')]);
  });

  it('names the files of props that get no control, since an edit there could give them one', () => {
    const table = reader.read(at('picker.stories.ts'));
    expect(table?.argTypes).toEqual({});
    expect(table?.sources.sort()).toEqual([at('PickProps.ts'), at('Picker.ts')]);
  });

  /** The sources of a story of `Part`, less the story and the component's own file. */
  const sourcesOf = async (files: Record<string, string>, story = `import { Part } from './Part';\nexport default { component: Part };\n`) => {
    const dir = mkdtempSync(join(root, 'case-'));
    for (const [name, text] of Object.entries({ ...files, 'part.stories.tsx': story })) writeFileSync(join(dir, name), text);
    const file = join(dir, 'part.stories.tsx');
    const table = (await createPropReader(root, () => [file]))?.read(file);
    return (table?.sources ?? []).map((source) => basename(source)).filter((name) => name !== 'Part.tsx' && name !== 'part.stories.tsx').sort();
  };
  const part = (imports: string, props: string) => `${imports}\nexport const Part = (_props: { ${props} }) => null;\n`;

  it.each<[string, Record<string, string>, string[]]>([
    [
      'the table a keyof typeof reads',
      { 'sizes.ts': `export const sizes = { sm: 1, lg: 2 };`, 'Part.tsx': part(`import type { sizes } from './sizes';`, 'size: keyof typeof sizes') },
      ['sizes.ts'],
    ],
    [
      'an alias of one boolean value, which gets no control',
      { 'enabled.ts': `export type Enabled = true;`, 'Part.tsx': part(`import type { Enabled } from './enabled';`, 'enabled: Enabled') },
      ['enabled.ts'],
    ],
    [
      'the type an indexed access reads, and the one its field is written with',
      {
        'ink.ts': `export type Ink = 'red' | 'blue';`,
        'theme.ts': `import type { Ink } from './ink';\nexport interface Theme { ink: Ink }`,
        'Part.tsx': part(`import type { Theme } from './theme';`, `ink: Theme['ink']`),
      },
      ['ink.ts', 'theme.ts'],
    ],
    [
      'each file of an alias of an alias, and the module re-exporting it',
      {
        'on.ts': `export type On = true;`,
        'flag.ts': `import type { On } from './on';\nexport type Flag = On;`,
        'types.ts': `export * from './flag';`,
        'Part.tsx': part(`import type { Flag } from './types';`, 'flag: Flag'),
      },
      ['flag.ts', 'on.ts', 'types.ts'],
    ],
    [
      'an annotation in place of the value it is given, and an import type',
      {
        'scale.ts': `export type Scale = Record<'sm' | 'lg', number>;`,
        'values.ts': `export const values = { sm: 1, lg: 2 };`,
        'sizes.ts': `import type { Scale } from './scale';\nimport { values } from './values';\nexport const sizes: Scale = values;`,
        'Part.tsx': part('', `size: keyof typeof import('./sizes').sizes`),
      },
      ['scale.ts', 'sizes.ts'],
    ],
    [
      'the keys a mapped props type is made of, through a wrapper',
      {
        'keys.ts': `export type Key = 'a' | 'b';`,
        'memo.ts': `export const memo = <P,>(render: (props: P) => null): ((props: P) => null) => render;`,
        'Part.tsx': `import type { Key } from './keys';\nimport { memo } from './memo';\nconst Base = (_props: { [K in Key]?: boolean }) => null;\nexport const Part = memo(Base);\n`,
      },
      ['keys.ts', 'memo.ts'],
    ],
    [
      'nothing a component only renders with',
      {
        'label.ts': `export const label = () => 'x';`,
        'Part.tsx': `import { label } from './label';\nexport function Part(_props: { on?: boolean }) { return label(); }\n`,
      },
      [],
    ],
  ])('names %s', async (_what, files, expected) => {
    expect(await sourcesOf(files)).toEqual(expected);
  });

  it("names the file of a type argument the story gives its component", async () => {
    const files = {
      'item.ts': `export type Item = 'one' | 'two';`,
      'Part.tsx': `export const Part = <T extends string>(_props: { item?: T }) => null;`,
    };
    const story = `import type { Item } from './item';\nimport { Part } from './Part';\nexport default { component: Part<Item> };\n`;
    expect(await sourcesOf(files, story)).toEqual(['item.ts']);
  });
});
