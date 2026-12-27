import { describe, expect, it } from 'vitest';
import { foreignFrom } from './nativeExports.ts';
import { indexFile } from './indexFile.ts';
import { BRANDS } from './storyBrand.ts';

describe('foreignFrom', () => {
  it('does not know an import named for an Object member until it is found', () => {
    const foreign = foreignFrom({ values: {}, calls: {}, reexports: { constructor: { brand: BRANDS.story } } });
    expect(foreign.value('toString')).toBeUndefined();
    expect(foreign.call('constructor')).toBeUndefined();
    expect(foreign.reexport('constructor')).toEqual({ brand: BRANDS.story });
  });
});

const NATIVE = `import { meta, story } from '@weasel-js/forge';\nexport default meta({ title: 'ui/Slider' });\n`;
const names = (code: string) => indexFile(NATIVE + code, '/repo/packages/ui/src/Slider.stories.tsx', 'ui/Auto').map((e) => e.name);

describe('mayBeStory, read through indexFile', () => {
  it('keeps a story frozen, sealed, or made unextensible, and leaves out a frozen value', () => {
    const code = `
const Basic = story({ render: () => null });
export const Frozen = Object.freeze(story({ render: () => null }));
export const Sealed = Object.seal(Basic);
export const Fixed = Object.preventExtensions(Basic);
export const settings = Object.freeze({ dense: true });
`;
    expect(names(code)).toEqual(['Frozen', 'Sealed', 'Fixed']);
  });

  it('reads a call through a cast on its callee or on the object the callee is a member of', () => {
    const code = `
export const Frozen = (Object.freeze as typeof Object.freeze)(story({ render: () => null }));
export const Inner = (Object as any).freeze(story({ render: () => null }));
export const Cast = (story as typeof story)({ render: () => null });
export const Proxied = new (Proxy as any)(story({ render: () => null }), {});
export const plain = (Object as any).freeze({ a: 1 });
export const other = (meta as typeof meta)({ title: 'Other' });
export const map = new (Map as any)();
`;
    expect(names(code)).toEqual(['Frozen', 'Inner', 'Cast', 'Proxied']);
  });

  it('keeps an export reached through more steps than it reads', () => {
    const chain = Array.from({ length: 20 }, (_, i) => `const a${i + 1} = a${i} as typeof a${i};`).join('\n');
    const code = `const a0 = story({ render: () => null });\n${chain}\nexport const Deep = a20;\n`;
    expect(names(code)).toEqual(['Deep']);
  });

  it('reads a bare return as no story', () => {
    const code = `
function make(x: number) { if (!x) return; return { title: 'x' }; }
export const A = make(1);
export const B = story({ render: () => null });
`;
    expect(names(code)).toEqual(['B']);
  });

  it('keeps a story passed through every Object method that hands back its first argument', () => {
    const code = `
const Basic = story({ render: () => null });
export const Defined = Object.defineProperty(story({ render: () => null }), 'x', { value: 1 });
export const Described = Object.defineProperties(Basic, {});
export const Reparented = Object.setPrototypeOf(Basic, null);
export const Computed = Object['freeze'](Basic);
export const value = Object.defineProperty({ a: 1 }, 'x', { value: 1 });
`;
    expect(names(code)).toEqual(['Defined', 'Described', 'Reparented', 'Computed']);
  });

  it('reads a name a function binds itself as unknown, not as the top-level one it shadows', () => {
    const code = `
const s = { a: 1 };
const keep = (s: unknown) => s;
const local = (x: unknown) => { const s = x; return s; };
const call = (meta: () => unknown) => meta();
export const Param = keep(story({ render: () => null }));
export const Local = local(story({ render: () => null }));
export const Called = call(() => story({ render: () => null }));
`;
    expect(names(code)).toEqual(['Param', 'Local', 'Called']);
  });

  it('leaves out values an operator makes, a global, and a constructed global', () => {
    const code = `
export const MIN = -1;
export const label = 'a' + 'b';
export const none = undefined;
export const map = new Map();
export const Basic = story({ render: () => null });
`;
    expect(names(code)).toEqual(['Basic']);
  });

  it('leaves out what an async function or a generator returns, which is a promise or an iterator', () => {
    const code = `
const later = async () => story({ render: () => null });
async function fetched() { return story({ render: () => null }); }
function* steps() { return story({ render: () => null }); }
export const Later = later();
export const Fetched = fetched();
export const Steps = steps();
export const Basic = story({ render: () => null });
`;
    expect(names(code)).toEqual(['Basic']);
  });

  it('reads `&&` by its right side, which is what it hands back whenever its left is a story', () => {
    const code = `
const basic = story({ render: () => null });
export const flag = basic && true;
export const Picked = basic && story({ render: () => null });
export const Fallback = basic || null;
`;
    expect(names(code)).toEqual(['Picked', 'Fallback']);
  });

  it('keeps a proxy of a story, which forwards its brand, and leaves out a proxy of anything else', () => {
    const code = `
export const Basic = new Proxy(story({ render: () => null }), {});
export const plain = new Proxy({ a: 1 }, {});
`;
    expect(names(code)).toEqual(['Basic']);
  });

  it('reads a copy by the last source that sets the brand, which a meta sets over a story before it', () => {
    const code = `
const basic = story({ render: () => null });
const other = meta({ title: 'Other' });
export const Shared = Object.assign({}, story({ render: () => null }), meta({ title: 'Other' }));
export const Spread = { ...basic, ...other };
export const Restored = Object.assign({}, other, basic, { label: 'x' });
export const Copied = { ...other, ...basic };
`;
    expect(names(code)).toEqual(['Restored', 'Copied']);
  });

  it("reads a method an object literal declares by what it returns, and a literal's other methods as no story", () => {
    const code = `
const examples = { make: () => story({ render: () => null }), plain: () => ({ a: 1 }) };
const helpers = { build() { return story({ render: () => null }); } };
export const Basic = examples.make();
export const Built = helpers.build();
export const Inline = ({ make: () => story({ render: () => null }) }).make();
export const value = examples.plain();
export const text = examples.toString();
`;
    expect(names(code)).toEqual(['Basic', 'Built', 'Inline']);
  });

  it("reads a top-level function in the file's scope, not the scope of the function that calls it", () => {
    const code = `
const formatter = () => '';
const examples = { make: () => formatter() };
function renderSetting() { return formatter(); }
function make(formatter: unknown) { return renderSetting(); }
function viaMethod(formatter: unknown) { return examples.make(); }
export const setting = make(null);
export const other = viaMethod(null);
export const Basic = story({ render: () => null });
`;
    expect(names(code)).toEqual(['Basic']);
  });

  it('hides an outer name only inside the block that declares it with let, const, or class, and everywhere for a var', () => {
    const code = `
function make() { { const Object = {}; } return Object.freeze({ dense: true }); }
function hoisted() { { var Object: any = (x: unknown) => x; } return Object.freeze({ dense: true }); }
function inner() { if (Math.random()) { const Object = { freeze: (x: unknown) => x }; return Object.freeze({}); } return null; }
export const settings = make();
export const Hoisted = hoisted();
export const Inner = inner();
`;
    expect(names(code)).toEqual(['Hoisted', 'Inner']);
  });

  it('reads a value through type arguments as through a cast', () => {
    const code = `
const make = <T,>() => story({ render: () => null });
const label = <T,>() => 'x';
export const Basic = (make<string>)();
export const text = (label<string>)();
`;
    expect(names(code)).toEqual(['Basic']);
  });
});
