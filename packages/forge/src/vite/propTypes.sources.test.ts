// @vitest-environment node
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
    expect(reader.read(at('toned.stories.ts'))?.sources.sort()).toEqual([at('ToneProps.ts'), at('ink.ts'), at('tone.ts')]);
  });

  it('names the files of props that get no control, since an edit there could give them one', () => {
    const table = reader.read(at('picker.stories.ts'));
    expect(table?.argTypes).toEqual({});
    expect(table?.sources).toEqual([at('PickProps.ts')]);
  });
});
