import { describe, expect, it } from 'vitest';
import { moduleInfo } from './moduleInfo';
import { DEFAULT_LOCAL } from './topLevel';

const refsOf = (code: string, name: string) => [...(moduleInfo(code, '/r/a.tsx').refs.get(name) ?? [])].sort();

describe('moduleInfo refs', () => {
  it('leaves out a parameter, an inner const and a catch binding that shadow a top-level name', () => {
    const code = `
export function Button() { return null; }
export function Toolbar({ Button }) { return <Button />; }
export function Menu() { const Button = styled.button; return <Button />; }
export function Safe() { try { return null; } catch (Button) { return Button; } }
`;
    expect(refsOf(code, 'Toolbar')).toEqual([]);
    expect(refsOf(code, 'Menu')).toEqual(['styled']);
    expect(refsOf(code, 'Safe')).toEqual([]);
  });

  it('keeps a top-level name used where nothing shadows it, defaults and other blocks included', () => {
    const code = `
export function Button() { return null; }
export const Bar = ({ icon = Button }) => { if (icon) { const Button = 1; } return <Button />; };
export function Loop() { for (const Button of []) {} label: for (;;) break label; return Button; }
export function Hoisted() { { var Button = 2; } return Button; }
`;
    expect(refsOf(code, 'Bar')).toEqual(['Button']);
    expect(refsOf(code, 'Loop')).toEqual(['Button']);
    expect(refsOf(code, 'Hoisted')).toEqual([]);
  });
  it('keeps what every declaration of a merged or repeated binding refers to', () => {
    expect(refsOf('enum Mode { A = first() }\nenum Mode { B = second() }\n', 'Mode')).toEqual(['first', 'second']);
    expect(refsOf('var Widget = () => <Child />;\nvar Widget;\n', 'Widget')).toEqual(['Child']);
  });
  it('records what a namespace refers to under its name', () => {
    expect(refsOf('namespace Parts { export const Item = Child; }\n', 'Parts')).toEqual(['Child']);
    expect(refsOf('export namespace Parts { export const Item = Child; }\n', 'Parts')).toEqual(['Child']);
    expect(refsOf('declare namespace Parts { const Item: typeof Child; }\n', 'Parts')).toEqual([]);
  });
});

describe('moduleInfo exports and imports', () => {
  it('records no binding for a declare const or a declare class, which exist only as types', () => {
    const info = moduleInfo('export declare const meta: unknown;\nexport declare class Story {}\ndeclare let x: number;\n', '/r/a.ts');
    expect([...info.exports.keys()]).toEqual([]);
    expect([...info.refs.keys()]).toEqual([]);
  });

  it('records a numeric key destructured off a namespace import as a string name', () => {
    const info = moduleInfo("import * as ns from './x';\nconst { 0: zero, 1.5: half } = ns;\n", '/r/a.ts');
    expect(info.imports.get('zero')).toEqual({ spec: './x', imported: '0' });
    expect(info.imports.get('half')).toEqual({ spec: './x', imported: '1.5' });
  });

  it('records a default export through a type assertion as the name it wraps', () => {
    const info = moduleInfo("import { meta } from '@weasel-js/forge';\nexport default (meta as typeof meta);\n", '/r/a.ts');
    expect(info.exports.get('default')).toEqual({ kind: 'local', local: 'meta' });
  });

  it('records no import for a name destructured off a namespace into a let or var, which may be reassigned', () => {
    const info = moduleInfo("import * as ui from './ui';\nlet { Button } = ui;\nvar { Badge } = ui;\nconst { Chip } = ui;\n", '/r/a.ts');
    expect(info.imports.has('Button')).toBe(false);
    expect(info.imports.has('Badge')).toBe(false);
    expect(info.imports.get('Chip')).toEqual({ spec: './ui', imported: 'Chip' });
  });

  it('records a const bound to a namespace import member as an import of that member', () => {
    const code = "import * as forge from '@weasel-js/forge';\nexport const defineMeta = forge.meta;\nexport const other = forge['story'];\nlet later = forge.meta;\n";
    const info = moduleInfo(code, '/r/a.ts');
    expect(info.imports.get('defineMeta')).toEqual({ spec: '@weasel-js/forge', imported: 'meta' });
    expect(info.imports.get('other')).toEqual({ spec: '@weasel-js/forge', imported: 'story' });
    expect(info.imports.has('later')).toBe(false);
  });

  it('records a member taken off an alias of a namespace import as an import of it, but not off a let', () => {
    const code = "import * as ui from './ui';\nconst kit = ui;\nconst parts = kit;\nexport const Button = parts.Button;\nconst { Badge } = kit;\nlet later = ui;\nconst Chip = later.Chip;\n";
    const info = moduleInfo(code, '/r/a.ts');
    expect(info.imports.get('Button')).toEqual({ spec: './ui', imported: 'Button' });
    expect(info.imports.get('Badge')).toEqual({ spec: './ui', imported: 'Badge' });
    expect(info.imports.has('Chip')).toBe(false);
  });

  it('records a computed literal key destructured off a namespace import, and no computed name', () => {
    const info = moduleInfo("import * as ns from './x';\nconst key = 'b';\nconst { ['a']: a, [`c`]: c, [key]: b } = ns;\n", '/r/a.ts');
    expect(info.imports.get('a')).toEqual({ spec: './x', imported: 'a' });
    expect(info.imports.get('c')).toEqual({ spec: './x', imported: 'c' });
    expect(info.imports.has('b')).toBe(false);
  });

  it('records no default export for an interface or a bodiless overload, and keeps the implementation', () => {
    expect(moduleInfo('export default interface Props { a: number }\n', '/r/a.ts').exports.has('default')).toBe(false);
    expect(moduleInfo('export default function f(a: string): void;\n', '/r/a.d.ts').exports.has('default')).toBe(false);
    const info = moduleInfo('export default function f(a: string): void;\nexport default function f(a: unknown) {}\n', '/r/a.ts');
    expect(info.exports.get('default')).toEqual({ kind: 'local', local: 'f' });
  });
});

describe('moduleInfo members', () => {
  it('records the members Object.assign and member assignments give a binding, by the local each names', () => {
    const info = moduleInfo(
      'function Root() {}\nfunction Body() {}\nfunction Head() {}\nexport const Tabs = Object.assign(Root, { Panel: Body, Head }, { Tail: Body as never });\nRoot.Extra = Head;\nexport default Object.assign(Head, { Inner: Body });\n',
      '/r/a.ts',
    );
    const members = (owner: string) => Object.fromEntries(info.members.get(owner) ?? []);
    expect(members('Tabs')).toEqual({ Panel: 'Body', Head: 'Head', Tail: 'Body', Extra: 'Head' });
    expect(members('Root')).toEqual(members('Tabs'));
    expect(members('Head')).toEqual({ Inner: 'Body' });
    expect(members(DEFAULT_LOCAL)).toEqual({ Inner: 'Body' });
  });

  const membersIn = (code: string, owner: string) => {
    const held = moduleInfo(code, '/r/a.tsx').members.get(owner);
    return held && Object.fromEntries(held);
  };

  it('answers the same members through every name of one object, whichever name each was written through', () => {
    const code = `
Root.Before = Head;
const Tabs = Object.assign(Root, { List });
const Same = Tabs;
Tabs.Panel = Body;
(Root as any).Extra = Head;
Same.Late = Body;
export default Object.assign(Object.freeze(Tabs), { Last: Head });
export { Root };
function Root() {}
`;
    const all = { Before: 'Head', List: 'List', Panel: 'Body', Extra: 'Head', Late: 'Body', Last: 'Head' };
    for (const name of ['Root', 'Tabs', 'Same', DEFAULT_LOCAL]) expect(membersIn(code, name)).toEqual(all);
  });

  it('gives what a member assignment evaluates to no member of the object it writes to', () => {
    const code = 'function Tabs() {}\nfunction Body() {}\nBody.Panel = Inner;\nfunction Inner() {}\nconst Panel = (Tabs.Panel = Body);\n';
    expect(membersIn(code, 'Tabs')).toEqual({ Panel: 'Body' });
    expect(membersIn(code, 'Panel')).toEqual({ Panel: 'Inner' });
  });

  it('lets the last write to a member decide, null where it is no name, and takes a spread to set nothing', () => {
    const code = `
function Root() {}
export const Tabs = Object.assign(Root, { Panel: Old, List: Old, Head: Old }, { Panel: () => null, List() {} }, { ...more });
Tabs.Head = memo(Old);
Tabs.Tail = memo(Old);
Tabs.Tail = Old;
`;
    expect(membersIn(code, 'Tabs')).toEqual({ Panel: null, List: null, Head: null, Tail: 'Old' });
  });
});
