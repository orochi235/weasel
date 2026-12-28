// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { indexStory, indexStoryResolved } from './indexStory';
import { createWrapperResolver } from './wrappers';

const ROOT = '/repo';
const FILE = `${ROOT}/src/Thing.stories.tsx`;
const source = { root: ROOT, stories: ['src/**/*.stories.tsx'] };

const files: Record<string, string> = {
  [FILE]: `
import { meta as defineMeta, story } from './helpers';
export default defineMeta({ title: 'ui/Thing', isolate: 'needs its own document' });
export const Basic = story({ render: () => null });
`,
  [`${ROOT}/src/helpers.ts`]: `export { meta, story } from '@weasel-js/forge';\n`,
  [`${ROOT}/forge/index.ts`]: `export const meta = (spec) => spec;\nexport const story = (spec) => spec;\n`,
};
const resolve = async (spec: string) =>
  spec === '@weasel-js/forge' ? `${ROOT}/forge/index.ts` : spec === './helpers' ? `${ROOT}/src/helpers.ts` : null;
const decide = () => createWrapperResolver((path) => files[path] ?? '');

describe('indexStory', () => {
  it('titles a file whose meta it cannot read from its place under the story globs', () => {
    expect(indexStory(files[FILE] as string, FILE, source).map((e) => [e.id, e.isolate])).toEqual([['thing--basic', undefined]]);
  });
});

describe('indexStoryResolved', () => {
  it("reads a meta and stories that reach forge through a project helper, the helper's isolate included", async () => {
    const { entries, resolution } = await indexStoryResolved(files[FILE] as string, FILE, source, resolve, decide());
    expect(entries.map((e) => [e.id, e.isolate])).toEqual([['ui-thing--basic', 'needs its own document']]);
    expect([...resolution.wrappers].sort()).toEqual([['defineMeta', 'meta'], ['story', 'story']]);
  });
});

describe('indexStoryResolved, following what a native file imports', () => {
  const STORY = `${ROOT}/src/Mixed.stories.tsx`;
  const mixed: Record<string, string> = {
    [STORY]: `
import { meta, story } from '@weasel-js/forge';
import { Shared, LIMIT, sized, rowsOf } from './shared';
export default meta({ title: 'ui/Mixed' });
export { Shared, LIMIT };
export const Small = sized(1);
export const rows = rowsOf(3);
export { Other, table } from './other';
export const Own = story({ render: () => null });
`,
    [`${ROOT}/src/shared.ts`]: `
import { story as declare } from './helpers';
export const Shared = declare({ render: () => null });
export const LIMIT = 4;
export const sized = (size) => declare({ render: () => size });
export function rowsOf(n) { return Array.from({ length: n }); }
`,
    [`${ROOT}/src/other.ts`]: `
import { sized } from './shared';
export const Other = sized(2);
export const table = [1, 2];
`,
    [`${ROOT}/src/helpers.ts`]: files[`${ROOT}/src/helpers.ts`] as string,
    [`${ROOT}/forge/index.ts`]: files[`${ROOT}/forge/index.ts`] as string,
  };
  const resolveMixed = async (spec: string) =>
    spec === '@weasel-js/forge' ? `${ROOT}/forge/index.ts` : spec.startsWith('./') ? `${ROOT}/src/${spec.slice(2)}.ts` : null;

  it('lists an imported or re-exported story and one an imported factory built, nothing else it imports, and names every file that decided it', async () => {
    const { entries, resolution } = await indexStoryResolved(
      mixed[STORY] as string,
      STORY,
      source,
      resolveMixed,
      createWrapperResolver((path) => mixed[path] ?? ''),
    );
    expect(entries.map((e) => e.exportName)).toEqual(['Shared', 'Small', 'Other', 'Own']);
    expect([...resolution.reads].sort()).toEqual(
      [`${ROOT}/forge/index.ts`, `${ROOT}/src/helpers.ts`, `${ROOT}/src/other.ts`, `${ROOT}/src/shared.ts`].sort(),
    );
  });

  it('follows the imports of the code it is given, not of the file as it is on disk', async () => {
    const onDisk: Record<string, string> = {
      ...mixed,
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { sized } from './plain';\nexport default meta({ title: 'ui/Mixed' });\nexport const Small = sized(1);\n`,
      [`${ROOT}/src/plain.ts`]: `export const sized = (n) => n * 2;\n`,
    };
    const transformed = (onDisk[STORY] as string).replace("'./plain'", "'./shared'");
    const { entries } = await indexStoryResolved(transformed, STORY, source, resolveMixed, createWrapperResolver((path) => onDisk[path] ?? ''));
    expect(entries.map((e) => e.exportName)).toEqual(['Small']);
  });

  it("reads an imported or re-exported story's isolate, viewport, and tags where it is declared", async () => {
    const files: Record<string, string> = {
      ...mixed,
      [STORY]: `import { meta } from '@weasel-js/forge';\nimport { Solo } from './solo';\nexport default meta({ title: 'ui/Mixed' });\nexport { Solo };\nexport { Apart } from './solo';\n`,
      [`${ROOT}/src/solo.ts`]: `import { story } from '@weasel-js/forge';
export const Solo = story({ isolate: 'needs its own document', viewport: { width: 320, height: 200 }, tags: ['slow'], render: () => null });
export const Apart = story({ isolate: 'imports a global stylesheet', render: () => null });
`,
    };
    const { entries } = await indexStoryResolved(files[STORY] as string, STORY, source, resolveMixed, createWrapperResolver((path) => files[path] ?? ''));
    expect(entries.map(({ exportName, isolate, viewport, tags }) => ({ exportName, isolate, viewport, tags }))).toEqual([
      { exportName: 'Solo', isolate: 'needs its own document', viewport: { width: 320, height: 200 }, tags: ['slow'] },
      { exportName: 'Apart', isolate: 'imports a global stylesheet', viewport: undefined, tags: undefined },
    ]);
  });

  it("names an imported or re-exported story as its declaration does, through a rename on the way, else by its export", async () => {
    const files: Record<string, string> = {
      ...mixed,
      [STORY]: `import { meta } from '@weasel-js/forge';
import { Solo } from './solo';
export default meta({ title: 'ui/Mixed' });
export { Solo };
export { Solo as Compact, Plain as Bare } from './solo';
export { Renamed } from './shared';
`,
      [`${ROOT}/src/solo.ts`]: `import { story } from '@weasel-js/forge';
export const Solo = story({ name: 'Compact with icon', render: () => null });
export const Plain = story({ render: () => null });
`,
      [`${ROOT}/src/shared.ts`]: `import { Solo } from './solo';
const Renamed = Solo;
export { Renamed };
`,
    };
    const { entries } = await indexStoryResolved(files[STORY] as string, STORY, source, resolveMixed, createWrapperResolver((path) => files[path] ?? ''));
    expect(entries.map((e) => [e.exportName, e.name])).toEqual([
      ['Solo', 'Compact with icon'],
      ['Compact', 'Compact with icon'],
      ['Bare', 'Bare'],
      ['Renamed', 'Compact with icon'],
    ]);
  });
});

describe('indexStoryResolved, with a helper holding its own forge', () => {
  let root = '';
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("reads a meta and stories from a linked helper's own forge installation, as the runtime does", async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-nested-')));
    const forge = "export const meta = (spec) => spec;\nexport const story = (spec) => spec;\n";
    const tree: Record<string, string> = {
      'forge/package.json': JSON.stringify({ name: '@weasel-js/forge' }),
      'forge/index.ts': forge,
      'helper/package.json': JSON.stringify({ name: 'helper' }),
      'helper/index.ts': "export { meta, story } from '@weasel-js/forge';\nexport function rowsOf(n) { return Array.from({ length: n }); }\n",
      'helper/node_modules/@weasel-js/forge/package.json': JSON.stringify({ name: '@weasel-js/forge' }),
      'helper/node_modules/@weasel-js/forge/index.ts': forge,
      'src/Thing.stories.tsx': "import { meta, story, rowsOf } from '../helper';\nexport default meta({ title: 'ui/Thing' });\nexport const Basic = story({ render: () => null });\nexport const rows = rowsOf(3);\n",
    };
    for (const [path, text] of Object.entries(tree)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    const resolveNested = async (spec: string, importer: string) => {
      if (spec === '@weasel-js/forge') {
        return importer.startsWith(join(root, 'helper')) ? join(root, 'helper/node_modules/@weasel-js/forge/index.ts') : join(root, 'forge/index.ts');
      }
      return spec === '../helper' ? join(root, 'helper/index.ts') : null;
    };
    const file = join(root, 'src/Thing.stories.tsx');
    const { entries } = await indexStoryResolved(tree['src/Thing.stories.tsx'] as string, file, { root, stories: ['src/**/*.stories.tsx'] }, resolveNested);
    expect(entries.map((e) => e.id)).toEqual(['ui-thing--basic']);
  });

  // Each returns an object it builds, which the index can tell is not a story unless it knows the function is forge's.
  const FORGE = "export const meta = (spec) => ({ spec });\nexport const story = (spec) => ({ spec });\n";
  const index = async (tree: Record<string, string>, forgeFor: (importer: string) => string, more: Record<string, string>) => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-nested-')));
    for (const [path, text] of Object.entries(tree)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    const resolve = async (spec: string, importer: string) => {
      if (spec === '@weasel-js/forge') return join(root, forgeFor(importer.slice(root.length + 1)));
      const to = more[`${importer.slice(root.length + 1)} ${spec}`];
      return to ? join(root, to) : null;
    };
    const file = join(root, 'src/Thing.stories.tsx');
    const { entries } = await indexStoryResolved(tree['src/Thing.stories.tsx'] as string, file, { root, stories: ['src/**/*.stories.tsx'] }, resolve);
    return entries.map((e) => e.id);
  };

  it("lists a story a linked helper's function returns through its own forge, reached by a local re-export", async () => {
    const tree = {
      'forge/package.json': JSON.stringify({ name: '@weasel-js/forge' }),
      'forge/index.ts': FORGE,
      'helper/package.json': JSON.stringify({ name: 'helper' }),
      'helper/index.ts': "import { story } from './barrel';\nexport function makeStory() { return story({ render: () => null }); }\n",
      'helper/barrel.ts': "export { story } from '@weasel-js/forge';\n",
      'helper/node_modules/@weasel-js/forge/package.json': JSON.stringify({ name: '@weasel-js/forge' }),
      'helper/node_modules/@weasel-js/forge/index.ts': FORGE,
      'src/Thing.stories.tsx': "import { meta } from '@weasel-js/forge';\nimport { makeStory } from '../helper';\nexport default meta({ title: 'ui/Thing' });\nexport const Made = makeStory();\n",
    };
    const forgeFor = (importer: string) => (importer.startsWith('helper/') ? 'helper/node_modules/@weasel-js/forge/index.ts' : 'forge/index.ts');
    const more = { 'src/Thing.stories.tsx ../helper': 'helper/index.ts', 'helper/index.ts ./barrel': 'helper/barrel.ts' };
    expect(await index(tree, forgeFor, more)).toEqual(['ui-thing--made']);
  });

  it("reads a story from a built forge entry beside the source entry the story file's own forge resolves to", async () => {
    const tree = {
      'forge/package.json': JSON.stringify({ name: '@weasel-js/forge' }),
      'forge/src/index.ts': FORGE,
      'forge/dist/index.js': FORGE,
      'helper/package.json': JSON.stringify({ name: 'helper' }),
      'helper/index.ts': "export { story } from '@weasel-js/forge';\n",
      'src/Thing.stories.tsx': "import { meta } from '@weasel-js/forge';\nimport { story as declare } from '../helper';\nexport default meta({ title: 'ui/Thing' });\nexport const Basic = declare({ render: () => null });\n",
    };
    const forgeFor = (importer: string) => (importer.startsWith('helper/') ? 'forge/dist/index.js' : 'forge/src/index.ts');
    expect(await index(tree, forgeFor, { 'src/Thing.stories.tsx ../helper': 'helper/index.ts' })).toEqual(['ui-thing--basic']);
  });

  it('reads a story from a built entry reached by its path, where an alias sends the specifier to the source', async () => {
    const tree = {
      'forge/package.json': JSON.stringify({ name: '@weasel-js/forge', exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } } }),
      'forge/src/index.ts': FORGE,
      'forge/dist/index.js': "export { a as meta, b as story } from './chunk.js';\n",
      'forge/dist/chunk.js': 'const a = (spec) => ({ spec });\nconst b = (spec) => ({ spec });\nconst c = (spec) => ({ spec });\nexport { a, b, c };\n',
      'helper/package.json': JSON.stringify({ name: 'helper' }),
      'helper/index.ts': "export { story } from '../forge/dist/index.js';\nexport { c as other } from '../forge/dist/chunk.js';\n",
      'src/Thing.stories.tsx':
        "import { meta } from '@weasel-js/forge';\nimport { other, story as declare } from '../helper';\nexport default meta({ title: 'ui/Thing' });\nexport const Basic = declare({ render: () => null });\nexport const Other = other({ render: () => null });\n",
    };
    const more = {
      'src/Thing.stories.tsx ../helper': 'helper/index.ts',
      'helper/index.ts ../forge/dist/index.js': 'forge/dist/index.js',
      'helper/index.ts ../forge/dist/chunk.js': 'forge/dist/chunk.js',
      'forge/dist/index.js ./chunk.js': 'forge/dist/chunk.js',
    };
    expect(await index(tree, () => 'forge/src/index.ts', more)).toEqual(['ui-thing--basic']);
  });
});
