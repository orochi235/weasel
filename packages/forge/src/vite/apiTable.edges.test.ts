// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReadApi } from './apiTable';
import { createPropReader, type PropReader } from './propTypes';

const FILES: Record<string, string> = {
  'react.ts': `export interface RefObject<T> { current: T }
export type RefCallback<T> = (instance: T | null) => void;
export type Ref<T> = RefCallback<T> | RefObject<T | null> | null;
export function forwardRef<T, P>(render: (props: P, ref: Ref<T>) => unknown): (props: P & { ref?: Ref<T>; key?: string }) => null {
  return render as never;
}
`,
  'pkgs/opts/package.json': JSON.stringify({ name: '@ws/opts' }),
  'pkgs/opts/src/one.ts': 'export interface Options { a?: boolean }\n',
  'pkgs/opts/src/two.ts': 'export interface Options { b?: boolean; c?: boolean }\n',
  'pkgs/opts/src/merged.ts': 'export interface Merged { m?: boolean }\nexport interface Merged { n?: boolean }\n',
  'Opts.ts': `import type { Options as One } from './pkgs/opts/src/one';
import type { Options as Two } from './pkgs/opts/src/two';
import type { Merged } from './pkgs/opts/src/merged';
export const Opts = (_props: One & Two & Merged & { own?: boolean }) => null;
`,
  'Anon.ts': 'export default function (_props: { size?: string }) { return null; }\n',
  'Nullish.ts': `interface Field<T> { value?: T; picked: T }
export interface NullishProps extends Field<string | null> {
  label: string | null;
  size?: 'sm' | 'md' | undefined;
  hint: string | undefined;
  city?: 'New  York' | 'Chicago';
  tone?:
    | 'calm' // quiet
    | 'loud';
}
export const Nullish = (_props: NullishProps) => null;
`,
  'Meter.ts': `import { forwardRef, type Ref } from './react';
export class Meter {
  private secret = 1;
  protected guarded(): void {}
  #hidden = 2;
  get width(): number { return this.#hidden; }
  get height(): number { return this.secret; }
  set height(_v: number) {}
  focus(id: string): void;
  focus(index: number): void;
  focus(_at: string | number): void {}
}
export const Gauge = forwardRef<Meter, {}>((_props, _ref) => null);
export const Either = (_props: { ref?: Ref<HTMLInputElement> | Ref<HTMLTextAreaElement> }) => null;
`,
  'Variants.ts': `import type { Options } from './pkgs/opts/src/one';
type A = { readonly value: number; run: (() => string) | null; open(id: string): void; open(index: number): void };
type B = { value: string; open(): void };
export const EitherHandle = (_props: { ref: { current: A } | { current: B } }) => null;
interface Field<T> { callback: T }
export const Variants = (_props: (Options & { kind: 'a'; ref: { current: A } })
  | ({ kind: 'b'; a: string; ref: { current: B } } & Field<(() => string) | null>)
  | { kind: 'c' }) => null;
const View = ({ size = 2 }: { size?: number }) => size;
const factory = (_view: typeof View) => ({ size = 3 }: { size?: number }) => size;
export const Wrapped = factory(View);
`,
  'Labeled.ts': `export const Labeled = ({ ['aria-label']: _label = 'Field', [\`data-n\`]: _n = 2 }: { 'aria-label'?: string; 'data-n'?: number }) => null;\n`,
};

const STORIES: Record<string, string> = {
  eitherHandle: "import { EitherHandle } from './Variants'; export default { component: EitherHandle };",
  variants: "import { Variants } from './Variants'; export default { component: Variants };",
  wrapped: "import { Wrapped } from './Variants'; export default { component: Wrapped };",
  opts: `import { Opts } from './Opts';\nexport default { component: Opts };\n`,
  anon: `import Anon from './Anon';\nexport default { component: Anon };\n`,
  nullish: `import { Nullish } from './Nullish';\nexport default { component: Nullish };\n`,
  gauge: `import { Gauge } from './Meter';\nexport default { component: Gauge };\n`,
  either: `import { Either } from './Meter';\nexport default { component: Either };\n`,
  labeled: `import { Labeled } from './Labeled';\nexport default { component: Labeled };\n`,
  aliased: `import { Labeled } from './Labeled';\nconst Demo = Labeled;\nexport default { title: 'x/Demos', component: Demo };\n`,
};

describe('PropReader.api, past the common cases', () => {
  let root: string;
  let reader: PropReader;
  const at = (name: string) => join(root, name);
  const api = (name: string): ReadApi | null => reader.api(at(`${name}.stories.ts`));
  const prop = (table: ReadApi | null, name: string) => table?.props.find((p) => p.name === name);

  it('collects refs from every declaring props variant', () => {
    expect(api('variants')?.ref?.type).toBe('A | B');
  });

  it('shows alternate types and overload groups from different ref targets', () => {
    const members = api('eitherHandle')?.ref?.members;
    expect(members?.find((member) => member.name === 'value')).toMatchObject({ signature: 'number | string', readonly: true });
    const open = members?.find((member) => member.name === 'open');
    expect(open?.signature).toBe('{ (id: string): void; (index: number): void } | (() => void)');
    expect(open?.overloads).toBeUndefined();
  });

  it('preserves null on callable ref properties', () => {
    expect(api('eitherHandle')?.ref?.members.find((member) => member.name === 'run')?.signature).toBe('(() => string) | null');
  });

  it('puts null on a generic callback prop', () => {
    expect(prop(api('variants'), 'callback')?.type).toBe('(() => string) | null');
  });

  it('lists locally declared props even when another branch inherits them', () => {
    expect(prop(api('variants'), 'a')?.type).toBe('boolean | string');
  });

  it('does not infer defaults through arbitrary factories', () => {
    expect(prop(api('wrapped'), 'size')?.default).toBeUndefined();
  });

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-api-edges-')));
    for (const [name, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(name)), { recursive: true });
      writeFileSync(at(name), text);
    }
    for (const [name, text] of Object.entries(STORIES)) writeFileSync(at(`${name}.stories.ts`), text);
    const stories = Object.keys(STORIES).map((name) => at(`${name}.stories.ts`));
    const made = await createPropReader(root, () => stories, { skip: (file) => file.includes('/pkgs/') });
    if (!made) throw new Error('typescript did not load');
    reader = made;
  });

  it('watches the files of a skipped workspace package its inherited props are declared in', () => {
    expect(api('opts')?.sources).toEqual(expect.arrayContaining([at('pkgs/opts/src/one.ts'), at('pkgs/opts/src/two.ts')]));
  });

  it('counts apart same-named types from one package, naming each by its file, and a merged interface as one', () => {
    expect(api('opts')?.inherited).toEqual([
      { from: 'Options (@ws/opts, src/one.ts)', count: 1 },
      { from: 'Options (@ws/opts, src/two.ts)', count: 2 },
      { from: 'Merged', count: 2 },
    ]);
  });

  it('names an anonymous default-exported function `default`, as TypeDoc does', () => {
    expect(api('anon')?.component).toEqual({ name: 'default', file: at('Anon.ts') });
  });

  it('keeps null in a prop type, written or inherited, and leaves out the undefined an optional prop implies', () => {
    const table = api('nullish');
    expect(prop(table, 'label')?.type).toBe('string | null');
    expect(prop(table, 'size')?.type).toBe("'sm' | 'md'");
    expect(prop(table, 'hint')?.type).toBe('string | undefined');
    expect(prop(table, 'value')?.type).toBe('string | null');
    expect(prop(table, 'picked')?.type).toBe('string | null');
  });

  it('writes a type on one line, keeping the spaces inside a string literal and dropping comments', () => {
    expect(prop(api('nullish'), 'city')?.type).toBe("'New  York' | 'Chicago'");
    expect(prop(api('nullish'), 'tone')?.type).toBe("'calm' | 'loud'");
  });

  it("lists none of a ref class's private, protected or #private members", () => {
    expect(api('gauge')?.ref?.members.map((m) => m.name)).toEqual(['width', 'height', 'focus']);
  });

  it('names every target a ref accepts', () => {
    expect(api('either')?.ref).toEqual({ type: 'HTMLInputElement | HTMLTextAreaElement', members: [] });
  });

  it("lists a ref method's further overloads", () => {
    expect(api('gauge')?.ref?.members.find((m) => m.name === 'focus')).toMatchObject({
      signature: '(id: string) => void',
      overloads: ['(index: number) => void'],
    });
  });

  it('marks a ref property with a getter and no setter read-only', () => {
    const members = api('gauge')?.ref?.members;
    expect(members?.find((m) => m.name === 'width')?.readonly).toBe(true);
    expect(members?.find((m) => m.name === 'height')?.readonly).toBe(false);
  });

  it('reads a default destructured from a computed literal prop name', () => {
    const table = api('labeled');
    expect(prop(table, 'aria-label')?.default).toBe("'Field'");
    expect(prop(table, 'data-n')?.default).toBe('2');
  });

  it("reads the component a story file's local alias names, as the dependency graph does", () => {
    expect(api('aliased')?.component).toEqual({ name: 'Labeled', file: at('Labeled.ts') });
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));
});
