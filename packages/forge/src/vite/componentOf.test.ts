// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReadApi } from './apiTable';
import { createPropReader, type PropReader } from './propTypes';

describe('componentOf', () => {
  let root: string;
  let reader: PropReader;
  const at = (name: string) => join(root, name);
  const files: Record<string, string> = {
    'Button.ts': `export interface ButtonProps { label: string; tone?: string }
export const Button = (_props: ButtonProps) => null;
`,
    'define.ts': `import { meta } from '@weasel-js/forge';\nexport const define = meta;\nexport const defineCast = meta as typeof meta;\n`,
    'alias.stories.ts': `import { define } from './define';\nimport { Button } from './Button';\nconst spec = { title: 'ui/Overview', component: Button };\nexport default define(spec);\n`,
    'aliasCast.stories.ts': `import { defineCast } from './define';\nimport { Button } from './Button';\nexport default defineCast({ title: 'ui/Overview', component: Button });\n`,
    'localAlias.stories.ts': `import * as kit from './define';\nimport { Button } from './Button';\nconst makeMeta = kit.define;\nexport default makeMeta({ title: 'ui/Overview', component: Button });\n`,
    'cast.stories.ts': `import type { ComponentType } from './types';\nimport { Button } from './Button';\nexport default { title: 'Inputs/Text Field', component: Button as ComponentType };\n`,
    'Flagged.ts': `declare const flag: boolean;
const Plain = (_props: { label: string }) => null;
const Toned = (_props: { label: string; tone?: 'calm' | 'loud' }) => null;
export const Flagged: typeof Plain | typeof Toned = flag ? Plain : Toned;
export const Reversed: typeof Toned | typeof Plain = flag ? Toned : Plain;
export function Overloaded(): null;
export function Overloaded(props: { label: string; size?: number }): null;
export function Overloaded(_props?: { label: string; size?: number }) { return null; }
`,
    'flagged.stories.ts': `import { Flagged } from './Flagged';\nexport default { component: Flagged };\n`,
    'reversed.stories.ts': `import { Reversed } from './Flagged';\nexport default { component: Reversed };\n`,
    'overloaded.stories.ts': `import { Overloaded } from './Flagged';\nexport default { component: Overloaded };\n`,
    'Sized.ts': `export const Sized = (_props: { kind: 'a'; size: number; on?: boolean } | { kind: 'b'; size: string; on?: boolean } | { kind: 'c' }) => null;
export const Resized = (_props: { kind: 'c' } | { kind: 'b'; size: string } | { kind: 'a'; size: number }) => null;
`,
    'sized.stories.ts': `import { Sized } from './Sized';\nexport default { component: Sized };\n`,
    'resized.stories.ts': `import { Resized } from './Sized';\nexport default { component: Resized };\n`,
    'types.ts': `export type ComponentType = (props: never) => null;\n`,
    'widgets.ts': `export { Button } from './Button';\n`,
    'element.stories.ts': `import * as Parts from './widgets';\nexport default { title: 'ui/Overview', component: Parts['Button'] };\n`,
    'template.stories.ts': `import * as Parts from './widgets';\nexport default { title: 'ui/Overview', component: (Parts[\`Button\`]) as never };\n`,
    'memberAlias.stories.ts': `import * as Parts from './widgets';\nconst Demo = Parts.Button;\nexport default { title: 'Controls/Button', component: Demo };\n`,
    'elementAlias.stories.ts': `import * as Parts from './widgets';\nconst Demo = Parts['Button'];\nexport default { title: 'Controls/Button', component: Demo };\n`,
    'pickedAlias.stories.ts': `import * as Parts from './widgets';\nconst { Button: Demo } = Parts;\nexport default { title: 'Controls/Button', component: Demo };\n`,
    'Picker.ts': `export function Picker<T extends string>(_props: { value: T; label?: string }) { return null; }
export class Legacy<T extends string> { constructor(public props: { value: T }) {} }
`,
    'specialized.stories.ts': `import { Picker } from './Picker';\nexport default { title: 'ui/Overview', component: Picker<'small' | 'large'> };\n`,
    'specializedCast.stories.ts': `import * as Parts from './Picker';\nexport default { title: 'ui/Overview', component: Parts.Picker<'small' | 'large'> as never };\n`,
    'specializedAlias.stories.ts': `import { Picker } from './Picker';\nconst Sized = Picker<'small' | 'large'>;\nexport default { title: 'ui/Overview', component: Sized };\n`,
    'aliasSpecialized.stories.ts': `import { Picker } from './Picker';\nconst Local = Picker;\nexport default { title: 'ui/Overview', component: Local<'small' | 'large'> };\n`,
    'specializedClass.stories.ts': `import { Legacy } from './Picker';\nexport default { title: 'ui/Overview', component: Legacy<'small' | 'large'> };\n`,
  };
  const stories = Object.keys(files).filter((name) => name.endsWith('.stories.ts'));
  const api = (name: string, fallback?: string): ReadApi | null => reader.api(at(`${name}.stories.ts`), fallback);
  const names = (table: ReadApi | null) => table?.props.map((p) => p.name);

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-component-')));
    mkdirSync(at('node_modules/@weasel-js/forge'), { recursive: true });
    writeFileSync(at('node_modules/@weasel-js/forge/package.json'), JSON.stringify({ name: '@weasel-js/forge', types: 'index.d.ts' }));
    writeFileSync(at('node_modules/@weasel-js/forge/index.d.ts'), `export declare function meta<T>(m: T): T;\nexport declare function story<T>(s: T): T;\n`);
    for (const [name, body] of Object.entries(files)) writeFileSync(at(name), body);
    const made = await createPropReader(root, () => stories.map(at));
    if (!made) throw new Error('typescript did not load');
    reader = made;
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("reads forge's meta through a const alias of it in a project helper", () => {
    expect(api('alias', 'Overview')?.component?.name).toBe('Button');
    expect(api('aliasCast', 'Overview')?.component?.name).toBe('Button');
    expect(api('localAlias', 'Overview')?.component?.name).toBe('Button');
  });

  it('reads a component taken off a namespace import by a string key, or through a local const', () => {
    for (const name of ['element', 'template', 'memberAlias', 'elementAlias', 'pickedAlias']) {
      expect(api(name, 'Button')?.component?.name, name).toBe('Button');
      expect(names(api(name, 'Button')), name).toEqual(['label', 'tone']);
    }
  });

  it("reads a meta's component written through a cast", () => {
    expect(api('cast', 'TextField')?.component?.name).toBe('Button');
    expect(names(api('cast', 'TextField'))).toEqual(['label', 'tone']);
  });

  it('reads the props of a generic component as the story specializes it, in place or through a local const', () => {
    for (const name of ['specialized', 'specializedCast', 'specializedAlias', 'aliasSpecialized', 'specializedClass']) {
      const table = api(name);
      expect(table?.component?.name, name).toBe(name === 'specializedClass' ? 'Legacy' : 'Picker');
      expect(table?.props.find((p) => p.name === 'value')?.type, name).toBe('"small" | "large"');
      expect(reader.read(at(`${name}.stories.ts`))?.argTypes.value, name).toMatchObject({ options: ['small', 'large'] });
    }
  });

  it("reads a union of components by the props every member accepts, whichever comes first", () => {
    expect(names(api('flagged'))?.sort()).toEqual(['label', 'tone']);
    expect(names(api('reversed'))?.sort()).toEqual(['label', 'tone']);
  });

  it('reads an overloaded component by its first overload that takes props', () => {
    expect(names(api('overloaded'))).toEqual(['label', 'size']);
  });

  it("types a prop some union members declare by every declaring member's type, with no control when they disagree", () => {
    for (const name of ['sized', 'resized']) {
      const size = api(name)?.props.find((p) => p.name === 'size');
      expect(size?.type.split(' | ').sort()).toEqual(['number', 'string']);
      expect(size?.required).toBe(false);
      const argTypes = reader.read(at(`${name}.stories.ts`))?.argTypes;
      expect(argTypes && Object.keys(argTypes)).not.toContain('size');
    }
    expect(reader.read(at('sized.stories.ts'))?.argTypes.on).toEqual({ control: { type: 'boolean' } });
  });
});
