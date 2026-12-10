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
};

const STORIES: Record<string, string> = {
  generic: `import { Generic } from './Generic';\nexport default { component: Generic };\n`,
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

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});
