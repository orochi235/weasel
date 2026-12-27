// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { indexStoryResolved } from './indexStory';
import { createWrapperResolver } from './wrappers';

const ROOT = '/repo';
const STORY = `${ROOT}/src/S.stories.tsx`;
const source = { root: ROOT, stories: ['src/**/*.stories.tsx'] };
const FORGE = `export const meta = (spec) => spec;\nexport const story = (spec) => spec;\n`;
const resolve = async (spec: string) => (spec === '@weasel-js/forge' ? `${ROOT}/forge/index.ts` : `${ROOT}/src/${spec.slice(2)}.ts`);

const entriesOf = async (files: Record<string, string>) => {
  const all: Record<string, string> = { ...files, [`${ROOT}/forge/index.ts`]: FORGE };
  const { entries } = await indexStoryResolved(all[STORY]!, STORY, source, resolve, createWrapperResolver((path) => all[path] ?? ''));
  return entries;
};
const exportsOf = async (files: Record<string, string>) => (await entriesOf(files)).map((e) => e.exportName);

describe('foreignStories', () => {
  it('settles when imported functions call each other', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { f } from './a';\nexport default meta({ title: 'ui/S' });\nexport const S = f();\n`,
      [`${ROOT}/src/a.ts`]: `import { g } from './b';\nexport function f() { return g(); }\n`,
      [`${ROOT}/src/b.ts`]: `import { f } from './a';\nimport { story } from '@weasel-js/forge';\nexport function g() { return x ? f() : story({}); }\n`,
    };
    const hung = new Promise((settle) => setTimeout(() => settle('hung'), 2000));
    expect(await Promise.race([exportsOf(files), hung])).toEqual(['S']);
  });

  it('answers a function the same whether a deep import chain reached it first', async () => {
    const files: Record<string, string> = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { d0 } from './d0';\nimport { target } from './target';\nexport default meta({ title: 'ui/S' });\nexport const Deep = d0();\nexport const Shallow = target();\n`,
      [`${ROOT}/src/target.ts`]: `import { story } from '@weasel-js/forge';\nexport function target() { return story({}); }\n`,
    };
    for (let i = 0; i < 9; i++) {
      const next = i === 8 ? 'target' : `d${i + 1}`;
      files[`${ROOT}/src/d${i}.ts`] = `import { ${next} } from './${next}';\nexport function d${i}() { return ${next}(); }\n`;
    }
    expect(await exportsOf(files)).toContain('Shallow');
  });

  it('reads an imported alias of story, or a factory that made one, as the same code in the story file reads', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { make, made } from './h';\nexport default meta({ title: 'ui/S' });\nexport const Aliased = make({});\nexport const Factory = made({});\n`,
      [`${ROOT}/src/h.ts`]: `import { story } from '@weasel-js/forge';\nconst factory = () => story;\nexport const make = story;\nexport const made = factory();\n`,
    };
    expect(await exportsOf(files)).toEqual(['Aliased', 'Factory']);
  });

  it('reads the brand a helper copies, inherits, or sets later, and a meta copied over a story as no story', async () => {
    const files = {
      [STORY]: `import { meta, story } from '@weasel-js/forge';\nimport { info, infoOf, Later, Made, factories } from './h';\nexport default meta({ title: 'ui/S' });\nexport const covered = { ...story({}), ...info };\nexport const called = { ...story({}), ...infoOf() };\nexport const Kept = Later;\nexport const Inherited = Made;\nexport const copied = { ...Made };\nexport const Built = factories.make();\n`,
      [`${ROOT}/src/h.ts`]: `import { meta, story } from '@weasel-js/forge';\nexport const info = { ...meta({}) };\nexport const infoOf = () => info;\nexport const Later = { a: 1 };\nObject.assign(Later, story({}));\nexport const Made = Object.create(story({}));\nexport const factories = { make: () => null };\nfactories.make = () => story({});\n`,
    };
    expect(await exportsOf(files)).toEqual(['Kept', 'Inherited', 'Built']);
  });

  it('follows a default-exported helper, named or not, to what it returns', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport variant from './v';\nimport arrow from './a';\nimport rowsOf from './r';\nexport default meta({ title: 'ui/S' });\nexport const Big = variant();\nexport const Small = arrow();\nexport const rows = rowsOf();\n`,
      [`${ROOT}/src/v.ts`]: `import { story } from '@weasel-js/forge';\nexport default function variant() { return story({}); }\n`,
      [`${ROOT}/src/a.ts`]: `import { story } from '@weasel-js/forge';\nexport default () => story({});\n`,
      [`${ROOT}/src/r.ts`]: `export default function rowsOf() { return [1, 2]; }\n`,
    };
    expect(await exportsOf(files)).toEqual(['Big', 'Small']);
  });

  it('reads a factory written through a type assertion by what it returns', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { makeStory, makeCalled } from './h';\nexport default meta({ title: 'ui/S' });\nexport const Made = makeStory();\nexport const Called = makeCalled();\nexport const Local = ((() => 1) as () => number)();\n`,
      [`${ROOT}/src/h.ts`]: `import { story } from '@weasel-js/forge';\nexport const makeStory = (() => story({})) as () => unknown;\nconst inner = () => story({});\nexport const makeCalled = inner satisfies () => unknown;\n`,
    };
    expect(await exportsOf(files)).toEqual(['Made', 'Called']);
  });

  it("reads a helper's call of forge's meta through a namespace of a re-exporting module as no story", async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { settings, variant } from './h';\nexport default meta({ title: 'ui/S' });\nexport const Settings = settings();\nexport const Variant = variant();\n`,
      [`${ROOT}/src/h.ts`]: `import * as forge from './barrel';\nimport { story as make } from './barrel';\nexport const settings = () => forge.meta({});\nexport const variant = () => make({});\n`,
      [`${ROOT}/src/barrel.ts`]: `export { meta, story } from '@weasel-js/forge';\n`,
    };
    expect(await exportsOf(files)).toEqual(['Variant']);
  });

  it('reads a story a helper destructures as the property it takes out', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';\nexport default meta({ title: 'ui/S' });\nexport { Demo } from './h';\n`,
      [`${ROOT}/src/h.ts`]: `import { story } from '@weasel-js/forge';\nexport const { Demo, rows } = { Demo: story({ name: 'Custom demo' }), rows: [1] };\n`,
    };
    expect((await entriesOf(files)).map((e) => e.name)).toEqual(['Custom demo']);
  });

  it('reads a callee by the binding it stands for: an alias, a member of a namespace, or one destructured off it', async () => {
    const files = {
      [STORY]: `import { meta } from '@weasel-js/forge';
import * as Fixtures from './h';
import { makeRows, make, settings, viaMember, viaPick } from './h';
const makeMeta = meta;
const rowsForDemo = makeRows;
const Kit = Fixtures;
const { makeRows: picked, make: pickedMake } = Fixtures;
export default makeMeta({ title: 'ui/Aliased' });
export const fixture = { a: 1 };
export const Named = make();
export const aliasedRows = rowsForDemo();
export const namespaceRows = Fixtures.makeRows();
export const kitRows = Kit.makeRows();
export const pickedRows = picked();
export const Picked = pickedMake();
export const Off = Fixtures.make();
export const Value = Fixtures.Demo;
export const table = Fixtures.table;
export const Settings = settings();
export const SettingsMember = viaMember();
export const SettingsPick = viaPick();
`,
      [`${ROOT}/src/h.ts`]: `import { story } from '@weasel-js/forge';
import * as barrel from './barrel';
const { settings: pick } = barrel;
const declare = barrel.settings;
export const makeRows = () => [1, 2];
export const make = () => story({});
export const Demo = story({});
export const table = [1, 2];
export const settings = () => barrel.settings({});
export const viaMember = () => declare({});
export const viaPick = () => pick({});
`,
      [`${ROOT}/src/barrel.ts`]: `export { meta as settings } from '@weasel-js/forge';\n`,
    };
    const entries = await entriesOf(files);
    expect(entries.map((e) => e.exportName)).toEqual(['Named', 'Picked', 'Off', 'Value']);
    expect(entries[0]?.title).toBe('ui/Aliased');
  });
});

describe("a story's name, isolation, viewport, and tags, however it reaches the index", () => {
  const SPEC = `{ name: 'Full demo', isolate: 'needs its own document', viewport: { width: 320, height: 200 }, tags: ['slow'] }`;
  const EXPECTED = { name: 'Full demo', isolate: 'needs its own document', viewport: { width: 320, height: 200 }, tags: ['slow'] };
  const HELPER = `import { story } from '@weasel-js/forge';
import * as kit from './kit';
export const Shared = story(${SPEC});
export const make = () => story(${SPEC});
export const makeByKit = () => kit.declare(${SPEC});
export const makeNamed = () => { if (Math.random() > 2) return null; return Shared; };
const Late = story({ name: 'Early' });
Late.name = 'Full demo';
Object.freeze(Late);
Late.isolate = 'needs its own document';
Late.viewport = { width: 320, height: 200 };
Late.tags = ['slow'];
export { Late };
export const base = ${SPEC};
export const why = (reason) => story({ isolate: reason });
export const varied = (x) => { if (x) return story({ isolate: 'a' }); return story({ isolate: 'b' }); };
export const Computed = story({ isolate: why('x') });
`;
  const files = (body: string) => ({
    [STORY]: `import { meta, story } from '@weasel-js/forge';
import * as all from './h';
import { Shared, base, make, makeByKit, makeNamed, why, varied } from './h';
import { declare } from './kit';
export default meta({ title: 'ui/S' });
${body}
`,
    [`${ROOT}/src/h.ts`]: HELPER,
    [`${ROOT}/src/kit.ts`]: `export { story as declare } from '@weasel-js/forge';\n`,
    [`${ROOT}/src/other.ts`]: `import { story } from '@weasel-js/forge';\nexport const Shared = story({ name: 'Another', viewport: { width: 1, height: 2 } });\n`,
  });
  const read = async (body: string) =>
    (await entriesOf(files(body))).map(({ name, isolate, viewport, tags }) => ({ name, isolate, viewport, tags }));

  it.each([
    ['direct', `export const Demo = story(${SPEC});`],
    ['a local alias', `const One = story(${SPEC});\nconst Two = One;\nexport const Demo = Two;`],
    ['an import', 'export { Shared as Demo };'],
    ['an alias of an import', 'const Alias = Shared;\nexport const Demo = Alias;'],
    ['a namespace member', 'export const Demo = all.Shared;'],
    ['a re-export', "export { Shared as Demo } from './h';"],
    ['a local factory', `const make2 = () => story(${SPEC});\nexport const Demo = make2();`],
    ['a local factory calling a forwarded story', `const make2 = () => declare(${SPEC});\nexport const Demo = make2();`],
    ['an imported factory', 'export const Demo = make();'],
    ['an imported factory through a kit', 'export const Demo = makeByKit();'],
    ['an imported factory returning a shared story', 'export const Demo = makeNamed();'],
    ['a frozen import', 'export const Demo = Object.freeze(Shared);'],
    ['a copy of an import', "export const Demo = story({ name: 'x', ...Shared });"],
    ['an imported spec', 'export const Demo = story(base);'],
    ['a helper assigning after declaring', "export { Late as Demo } from './h';"],
    ['an assignment over an import', "Shared.viewport = { width: 320, height: 200 };\nexport { Shared as Demo };"],
    [
      'assignments through either alias',
      `const Demo = story({ name: 'x', isolate: 'needs its own document', tags: ['slow'] });
const Preview = Demo;
Preview.name = 'Full demo';
Demo.viewport = { width: 1, height: 1 };
Preview.viewport = { width: 320, height: 200 };
export { Demo };`,
    ],
  ])('reads %s', async (_, body) => {
    expect(await read(body)).toEqual([EXPECTED]);
  });

  it('keeps apart an import and a re-export of one name from two modules', async () => {
    const entries = await read("export { Shared as First };\nexport { Shared } from './other';");
    expect(entries.map((e) => [e.name, e.viewport?.width])).toEqual([['Full demo', 320], ['Another', 1]]);
  });

  it('lays an assignment over only the field it sets', async () => {
    const [entry] = await read("Shared.name = 'Renamed';\nexport const Demo = Shared;");
    expect(entry).toEqual({ ...EXPECTED, name: 'Renamed' });
  });

  it.each([
    ['a re-export from a helper no glob matches', "export { Computed as Demo } from './h';"],
    ['a namespace member', 'export const Demo = all.Computed;'],
    ['an imported factory given the reason', "export const Demo = why('x');"],
    ['an imported factory whose stories differ', 'export const Demo = varied();'],
    ['a local factory given the reason', "const own = (isolate) => story({ isolate });\nexport const Demo = own('x');"],
  ])('refuses an isolate that is not a literal through %s', async (_, body) => {
    await expect(read(body)).rejects.toThrow(`${STORY}: Demo: isolate must be a string literal`);
  });
});
