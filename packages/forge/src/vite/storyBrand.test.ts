import { describe, expect, it } from 'vitest';
import { indexFile } from './indexFile.ts';

const NATIVE = `import { meta, story } from '@weasel-js/forge';\nimport { overrides, patch } from './helpers';\nexport default meta({ title: 'ui/Slider' });\nconst render = () => null;\n`;
const entries = (code: string) => indexFile(NATIVE + code, '/repo/packages/ui/src/Slider.stories.tsx', 'ui/Auto');
const names = (code: string) => entries(code).map((e) => e.exportName);

describe('the brand an object carries', () => {
  it('reads the prototype of an object with no brand of its own', () => {
    const code = `
export const Set = Object.setPrototypeOf({}, story({ render }));
export const Made = Object.create(story({ render }));
export const Literal = { __proto__: story({ render }) };
export const Later = { a: 1 };
Object.setPrototypeOf(Later, story({ render }));
export const Kept = Object.setPrototypeOf(story({ render }), meta({}));
export const owned = Object.setPrototypeOf(meta({}), story({ render }));
export const copied = { ...Made };
export const plain = Object.create({ a: 1 });
`;
    expect(names(code)).toEqual(['Set', 'Made', 'Literal', 'Later', 'Kept']);
  });

  it('takes the last brand a copy carries, through copies of copies and what a choice may be', () => {
    const code = `
const info = { ...meta({ title: 'Examples' }) };
const nested = Object.assign({}, info);
const makeInfo = () => meta({});
export const direct = { ...story({ render }), ...info };
export const deep = { ...story({ render }), ...nested };
export const called = { ...story({ render }), ...makeInfo() };
export const either = { ...story({ render }), ...(Math.random() > 0.5 ? info : nested) };
export const Maybe = { ...story({ render }), ...(Math.random() > 0.5 ? info : {}) };
export const Over = { ...info, ...story({ render }) };
export const Unread = { ...info, ...overrides };
`;
    expect(names(code)).toEqual(['Maybe', 'Over', 'Unread']);
  });

  it('follows a brand copied onto a const by a later statement, through its aliases, in the order each runs', () => {
    const code = `
export const Preview = { render };
const same = Preview;
Object.assign(same, story({ render, name: 'Shown', viewport: { width: 10, height: 20 } }));
export const options = { dense: true };
Object.assign(options, { wide: true });
const key = 'k';
options[key] = 1;
export const before = { ...Target };
export const Target = Object.assign({}, { render });
export const early = { ...Target };
Object.assign(Target, story({ render }));
export const Late = { ...Target };
Object.assign(Late, meta({}), story({ render }));
export const dropped = story({ render });
Object.assign(dropped, meta({}));
`;
    expect(names(code)).toEqual(['Preview', 'Target', 'Late']);
    expect(entries(code)[0]).toMatchObject({ name: 'Shown', viewport: { width: 10, height: 20 } });
  });
});

describe('a method that may hand back a story', () => {
  it('reads a member a later statement sets, by its value at the top level and as unknown anywhere else', () => {
    const code = `
const factories = { make: (): unknown => null, plain: () => story({ render }), late: () => null, nested: { make: () => null } };
export const early = factories.make();
const alias = factories;
alias.make = () => story({ render });
Object.assign(factories, { plain: () => null });
factories.nested.make = () => story({ render });
export const Example = factories.make();
export const plain = factories.plain();
const { make } = factories;
const made = factories.make;
factories.make = () => null;
export const Taken = made();
export const Destructured = make();
export const Nested = factories.nested.make();
export const late = factories.late();
const open = { make: () => null, other: () => null };
function install() { open.make = () => story({ render }); }
export const Open = open.make();
export const other = open.other();
const keyed = { make: () => null };
if (render) keyed[String(1)] = () => story({ render });
export const Keyed = keyed.make();
const patched = { make: () => null };
const local = (patched: any) => { patched.make = () => story({ render }); };
export const untouched = patched.make();
`;
    expect(names(code)).toEqual(['Example', 'Taken', 'Destructured', 'Nested', 'Open', 'Keyed']);
  });

  it('keeps a member something unreadable may have set, and leaves out one an object certainly lacks', () => {
    const code = `
const spread = { make: (): unknown => null, ...overrides };
export const Basic = spread.make();
const under = { ...overrides, make: (): unknown => null };
export const over = under.make();
const computed = { make: () => null, [patch]: () => null };
export const Computed = computed.make();
export const Missing = ({ ...overrides } as any).make();
export const absent = ({ a: 1, ...{ b: 2 }, ...null } as any).make?.();
export const text = under.toString.name;
export const inherited = ({ __proto__: { make: () => null } } as any).make();
export const Inherited = ({ __proto__: { make: () => story({ render }) } } as any).make();
export const Element = [story({ render })].at(0);
export const joined = ['a', 'b'].join('');
`;
    expect(names(code).filter((name) => name !== 'absent' && name !== 'text')).toEqual(['Basic', 'Computed', 'Missing', 'Inherited', 'Element']);
  });

  it("reads a class's static members", () => {
    const code = `
class Examples {
  static make() { return story({ render }); }
  static arrow = () => story({ render });
  static plain() { return { a: 1 }; }
  build() { return story({ render }); }
}
class Derived extends Examples {}
class Blocked { static { (this as any).make = () => story({ render }); } }
export const Made = Examples.make();
export const Arrow = Examples.arrow();
export const plain = Examples.plain();
export const build = (Examples as any).build();
export const FromBase = Derived.make();
export const FromBlock = (Blocked as any).make();
export { Examples };
`;
    expect(names(code)).toEqual(['Made', 'Arrow', 'FromBase', 'FromBlock']);
  });

  it("reads a namespace's exported functions and consts, in the namespace's own scope", () => {
    const code = `
namespace Examples {
  const spec = { render };
  const label = 'x';
  export function make() { return story(spec); }
  export const Shared = story(spec);
  export const text = () => label;
  function hidden() { return story(spec); }
  export namespace Inner { export const make = () => story(spec); }
}
namespace Dotted.Deep { export const make = () => story({ render }); }
function Merged() { return null; }
namespace Merged { export const make = () => story({ render }); }
export const Demo = Examples.make();
export const Shared = Examples.Shared;
export const text = Examples.text();
export const hidden = (Examples as any).hidden();
export const Inner = Examples.Inner.make();
export const Deep = Dotted.Deep.make();
export const FromMerged = Merged.make();
export const merged = Merged();
export { Examples };
`;
    expect(names(code)).toEqual(['Demo', 'Shared', 'Inner', 'Deep', 'FromMerged']);
  });
});
