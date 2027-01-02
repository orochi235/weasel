// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ApiTypeRef } from '../story/api';
import type { ReadApi } from './apiTable';
import { createPropReader, type PropReader } from './propTypes';

const FILES: Record<string, string> = {
  'OverloadOnly.ts': `
interface OpenOptions { recursive: boolean }
enum Scale { Small, Large }
interface Handle {
  open(path: string): void;
  open(options: OpenOptions): void;
}
export const OverloadOnly = (_props: { scale: Scale.Small; ref?: { current: Handle | null } }) => null;
`,
  'Generic.ts': `interface T { enabled: boolean }
export const Generic = (_props: { onValue?: <T>(value: T) => T; keyed?: { [T in 'a' | 'b']: T } }) => null;
`,
  'models.ts': '/** How a chart is drawn. */\nexport interface Options { dense: boolean }\n',
  'Qualified.ts': `import type * as Models from './models';
export const Qualified = (_props: { options?: Models.Options }) => null;
`,
  'selection.ts': 'export interface Selection { ids: string[] }\n',
  'Refs.ts': `export type Size = 'sm' | 'md';
export interface Options { dense: boolean }
export interface Résumé { pages: number }
export enum Mode { Light, Dark }
interface Handle { pick(from: Options): Options; pick(size: Size): void; size: Size }
export const Refs = (_props: {
  options?: Options;
  onPick?: (Options: string, by: { Size: number }) => void;
  bound?: <Options>(value: Options) => Size;
  file?: Résumé;
  key2?: \`item-\${Size}\` | 'Size';
  either?: Options | ((size: Size) => void) | null;
  mode?: Mode;
  dark?: Mode.Dark;
  ref?: { current: Handle | null };
}) => null;
`,
  'Shadow.ts': `export interface T { enabled: boolean }
export const Shadow = <T>(_props: { own: T } & Plain) => null;
interface Plain { plain: T }
`,
  'Inline.ts': "export const Inline = (_props: { selection?: import('./selection').Selection }) => null;\n",
};

const STORIES: Record<string, string> = {
  overloadOnly: "import { OverloadOnly } from './OverloadOnly'; export default { component: OverloadOnly };",
  generic: `import { Generic } from './Generic';\nexport default { component: Generic };\n`,
  qualified: `import { Qualified } from './Qualified';\nexport default { component: Qualified };\n`,
  refs: `import { Refs } from './Refs';\nexport default { component: Refs };\n`,
  shadow: `import { Shadow } from './Shadow';\nexport default { component: Shadow };\n`,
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

  it('links a definition used only in a later overload and an enum used only through a member', () => {
    const table = api('overloadOnly');
    expect(table?.types?.OpenOptions?.text).toContain('interface OpenOptions');
    expect(table?.ref?.members.find(({ name }) => name === 'open')?.overloadRefs?.[0]?.[0]?.type).toBe('OpenOptions');
    expect(table?.types?.Scale?.text).toContain('enum Scale');
    expect(table?.props.find(({ name }) => name === 'scale')?.typeRefs?.[0]?.type).toBe('Scale');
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

  describe('where each displayed type refers to them', () => {
    const cut = (text: string, refs: readonly ApiTypeRef[] = []) => refs.map(({ start, end, type }) => [text.slice(start, end), type]);
    const inProp = (story: string, name: string) => {
      const prop = api(story)?.props.find((p) => p.name === name);
      return cut(prop!.type, prop!.typeRefs);
    };

    it.each([
      ['a type reference', 'options', [['Options', 'Options']]],
      ['no parameter name or property key that shares a type’s name', 'onPick', []],
      ['no type parameter the type binds', 'bound', [['Size', 'Size']]],
      ['a name outside ASCII', 'file', [['Résumé', 'Résumé']]],
      ['a template literal’s substitution, and no string', 'key2', [['Size', 'Size']]],
      ['each arm of a union, in the text as displayed', 'either', [['Options', 'Options'], ['Size', 'Size']]],
      ['the head of a dotted name with no definition of its own', 'dark', [['Mode', 'Mode']]],
    ])('marks %s', (_, name, refs) => {
      expect(inProp('refs', name)).toEqual(refs);
    });

    it("marks a ref's type, and each of a member's overloads", () => {
      const ref = api('refs')?.ref;
      expect(cut(ref!.type, ref!.typeRefs)).toEqual([['Handle', 'Handle']]);
      const pick = ref!.members.find((m) => m.name === 'pick')!;
      expect(cut(pick.signature, pick.signatureRefs)).toEqual([['Options', 'Options'], ['Options', 'Options']]);
      expect(pick.overloads!.map((text, i) => cut(text, pick.overloadRefs?.[i]))).toEqual([[['Size', 'Size']]]);
    });

    it('marks an inline import and a namespaced type by the name they are defined under', () => {
      expect(inProp('inline', 'selection')).toEqual([['Selection', 'Selection']]);
      expect(inProp('qualified', 'options')).toEqual([['Models.Options', 'Models.Options']]);
    });

    it('marks no name that is a project type in one prop and a type parameter in another', () => {
      expect(inProp('shadow', 'own')).toEqual([]);
      expect(inProp('shadow', 'plain')).toEqual([]);
    });
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});
