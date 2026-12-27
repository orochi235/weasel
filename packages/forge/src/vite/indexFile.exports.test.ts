import { describe, expect, it } from 'vitest';
import { indexFile } from './indexFile';

const FILE = '/repo/packages/ui/src/Slider.stories.tsx';
const index = (code: string) => indexFile(code, FILE, 'ui/Auto');

describe('indexFile, reading what a story file exports', () => {
  it.each(['export default Meta;', 'export { Meta as default };'])('ignores an erased default export (%s)', (syntax) => {
    expect(index(`interface Meta {} ${syntax} export function Named() {}`)).toEqual([]);
    expect(index(`interface Meta {} const Meta = { title: "ui/Merged" }; ${syntax} export function Named() {}`)[0]?.title).toBe('ui/Merged');
  });

  it('reports a default namespace re-export as unread meta', () => {
    const unread: string[] = [];
    const entries = indexFile("export * as default from './meta'; export const Primary = {};", FILE, 'ui/Auto', undefined, undefined, (what) => unread.push(what));
    expect(entries.map((entry) => entry.exportName)).toEqual(['Primary']);
    expect(unread).toEqual(['meta']);
  });

  it('reads static bracket access in Forge wrappers and component names', () => {
    const code = `import * as forge from '@weasel-js/forge';
export default forge['meta']({ component: Tabs['Panel'] });
export const Primary = forge['story']({ render: () => null });`;
    expect(index(code)[0]?.componentName).toBe('Tabs.Panel');
  });

  it('reads a CSF2 annotation assigned under a string key', () => {
    const code = `export default { title: 'ui/A' };
export const Primary = () => null;
Primary['storyName'] = 'Compact';
Primary[\`parameters\`] = { forge: { isolate: 'separate document' } };
`;
    expect(index(code).map((e) => [e.name, e.isolate])).toEqual([['Compact', 'separate document']]);
  });

  it('leaves out a CSF export the loader skips for being a primitive', () => {
    const code = `export default { title: 'ui/A' };
const LIMIT = 3;
export const DefaultCount = 3;
export const Label = \`count\`;
export const Limit = LIMIT;
export const Negative = -1;
export const Nothing = undefined;
export const Empty = null;
export const Primary = {};
export const Fn = () => null;
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary', 'Fn']);
  });

  it("lets a CSF story clear its meta's isolation by replacing parameters.forge, as the loader's merge does", () => {
    const code = `export default { title: 'ui/A', parameters: { forge: { isolate: 'sandbox' } } };
export const Cleared = { parameters: { forge: null } };
export const NoReason = { parameters: { forge: { isolate: null } } };
export const Kept = { parameters: { forge: undefined } };
export const Merged = { parameters: { forge: { timeline: true } } };
export const Unread = { parameters: null };
`;
    expect(index(code).map((e) => [e.exportName, e.isolate])).toEqual([
      ['Cleared', undefined],
      ['NoReason', undefined],
      ['Kept', 'sandbox'],
      ['Merged', 'sandbox'],
      ['Unread', 'sandbox'],
    ]);
  });

  it("reads a native story's isolate: null as not set, as the loader falls back to the meta's", () => {
    const code = `import { meta, story } from '@weasel-js/forge';
export default meta({ title: 'ui/A', isolate: 'whole file' });
export const A = story({ isolate: null, render: () => null });
`;
    expect(index(code).map((e) => e.isolate)).toEqual(['whole file']);
  });

  it('lists each story a declaration destructures, as the loader sees each named export', () => {
    const code = `import { meta, story } from '@weasel-js/forge';
export default meta({ title: 'ui/A' });
const variants = { Primary: story({ render: () => null }), Count: 3 };
export const { Primary, Count } = variants;
export const [First] = [story({ render: () => null })];
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary', 'First']);
    const csf = `export default { title: 'ui/B' };\nconst variants = { Primary: { args: {} } };\nexport const { Primary } = variants;\n`;
    expect(index(csf).map((e) => e.exportName)).toEqual(['Primary']);
  });

  it('reads a reassigned native export as the binding it is, not by the value it was declared with', () => {
    const code = `import { meta, story } from '@weasel-js/forge';
export default meta({ title: 'ui/A' });
export let Primary = null;
Primary = story({ render: () => null });
export const Gone = null;
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary']);
  });

  it('leaves out of a CSF file the exports the loader keeps for itself', () => {
    const code = `export default { title: 'ui/A' };
export const Primary = {};
export const __forgeApi = { props: [] };
export const __forgeArgTypes = {};
export const __esModule = {};
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary']);
  });

  it('leaves out an export with nothing at runtime: an ambient variable, a type, a type-only import', () => {
    const code = `import type { Args } from './args';
export default { title: 'ui/A' };
declare const Version: string;
interface Shape {}
export declare const FixtureVersion: string;
export const Primary = {};
export { Args, Shape, Version };
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary']);
  });

  it('reads a destructured story the same whether it is exported where it is declared or by name', () => {
    const csf = (body: string) => index(`export default { title: 'ui/A' };\n${body}`).map((e) => [e.exportName, e.name]);
    const declared = "const { Basic } = { Basic: { name: 'First step' } };";
    expect(csf(`export ${declared}`)).toEqual([['Basic', 'First step']]);
    expect(csf(`${declared}\nexport { Basic };`)).toEqual([['Basic', 'First step']]);
    expect(csf("const { set: { Basic }, more: [, Last] } = { set: { Basic: { name: 'First step' } }, more: [{}, { name: 'End' }] };\nexport { Basic, Last };")).toEqual([
      ['Basic', 'First step'],
      ['Last', 'End'],
    ]);
  });

  it('reports a default that ends at an import as unread meta, however it is exported, and none read here', () => {
    const unreadOf = (code: string) => {
      const unread: string[] = [];
      indexFile(`${code}\nexport const Primary = {};`, FILE, 'ui/Auto', new Map([['define', 'meta']]), undefined, (what) => unread.push(what));
      return unread;
    };
    for (const code of [
      "export { default } from './settings';",
      "import settings from './settings'; export { settings as default };",
      "import settings from './settings'; export default settings;",
      "import settings from './settings'; const own = settings as object; export default own;",
      "import * as all from './settings'; export default all.settings;",
    ]) {
      expect(unreadOf(code), code).toEqual(['meta']);
    }
    expect(unreadOf("import { define } from './define'; export default define({ title: 'ui/A' });")).toEqual([]);
    expect(unreadOf("const own = { title: 'ui/A' }; export { own as default };")).toEqual([]);
  });

  it('reads a CSF2 annotation set through one name of a story under every other', () => {
    const code = `export default { title: 'ui/A' };
const Primary = () => null;
Primary.storyName = 'Default button';
export const Preview = Primary;
Preview.tags = ['new'];
export { Primary };
`;
    expect(index(code).map((e) => [e.exportName, e.name, e.tags])).toEqual([
      ['Preview', 'Default button', ['new']],
      ['Primary', 'Default button', ['new']],
    ]);
  });
});
