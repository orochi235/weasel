import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Logger } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStoryIndex } from './storyIndex.ts';

const story = (title: string, name: string) => `export default { title: '${title}' };\nexport const ${name} = {};\n`;
const resolveImport = async () => null;

describe('createStoryIndex', () => {
  let dir = '';
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const indexIn = (files: Record<string, string>) => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-story-index-')));
    for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, name), code);
    const errors: unknown[] = [];
    const warnings: string[] = [];
    const logger = { warn: (message: string) => warnings.push(message) } as unknown as Logger;
    const index = createStoryIndex({
      stories: ['*.stories.tsx'],
      root: () => dir,
      logger: () => logger,
      logError: (err) => errors.push(err),
    });
    return { index, errors, warnings };
  };

  it('warns once per change of a story file whose stories export * re-exports', async () => {
    const code = `export default { title: 'ui/A' };\nexport * from './examples';\n`;
    const { index, warnings } = indexIn({ 'a.stories.tsx': code, 'b.stories.tsx': story('ui/B', 'Plain') });
    index.index();
    await index.settleAll(resolveImport);
    expect(warnings).toEqual(['[forge] a.stories.tsx: stories re-exported by export * are not listed; export them by name']);
    const file = join(dir, 'a.stories.tsx');
    await index.update(file, 'change', resolveImport);
    expect(warnings).toHaveLength(1);
    writeFileSync(file, `${code}export const Own = {};\n`);
    await index.update(file, 'change', resolveImport);
    expect(warnings).toHaveLength(2);
  });

  it('warns of a story file whose meta is re-exported from another module', () => {
    const { index, warnings } = indexIn({ 'a.stories.tsx': `export { default } from './settings';\nexport const Primary = {};\n` });
    index.index();
    expect(warnings).toEqual([
      '[forge] a.stories.tsx: its meta is declared in another module, so its title, includeStories, and excludeStories are not read; declare the meta in this file',
    ]);
  });

  it('indexes a story file added while it failed to parse once an edit fixes it', async () => {
    const { index, errors } = indexIn({ 'a.stories.tsx': story('ui/A', 'First') });
    expect(index.index().map((e) => e.id)).toEqual(['ui-a--first']);

    const added = join(dir, 'b.stories.tsx');
    writeFileSync(added, 'export default {');
    expect(await index.update(added, 'add', resolveImport)).toBeNull();
    expect(errors).toHaveLength(1);

    writeFileSync(added, story('ui/B', 'Fixed'));
    const update = await index.update(added, 'change', resolveImport);
    expect(update?.index.map((e) => e.id)).toEqual(['ui-a--first', 'ui-b--fixed']);
    expect(update?.importablesChanged).toBe(true);
  });

  it('drops the entries of a story file an edit leaves failing to parse, as one failing at startup has none', async () => {
    const { index, errors } = indexIn({ 'a.stories.tsx': story('ui/A', 'First'), 'b.stories.tsx': story('ui/B', 'Second') });
    expect(index.index().map((e) => e.id)).toEqual(['ui-a--first', 'ui-b--second']);

    const broken = join(dir, 'b.stories.tsx');
    writeFileSync(broken, 'export default {');
    const update = await index.update(broken, 'change', resolveImport);
    expect(errors).toHaveLength(1);
    expect(update?.index.map((e) => e.id)).toEqual(['ui-a--first']);
    expect(update?.importablesChanged).toBe(true);
    expect(index.files().get(broken)).toEqual([]);
  });

  it('reports an added file whose only story id another file declares as a change of the importable files', async () => {
    const { index } = indexIn({ 'a.stories.tsx': story('ui/A', 'First') });
    expect(index.index().map((e) => e.id)).toEqual(['ui-a--first']);

    const added = join(dir, 'b.stories.tsx');
    writeFileSync(added, story('ui/A', 'First'));
    const colliding = await index.update(added, 'add', resolveImport);
    expect(colliding).toMatchObject({ indexChanged: false, importablesChanged: true });

    writeFileSync(added, story('ui/A', 'Second'));
    const unique = await index.update(added, 'change', resolveImport);
    expect(unique?.index.map((e) => e.id)).toEqual(['ui-a--first', 'ui-a--second']);
    expect(unique).toMatchObject({ indexChanged: true, importablesChanged: false });
  });

  it('keeps the same duplicate id winner after adding an earlier file and restarting', async () => {
    const { index } = indexIn({ 'z.stories.tsx': story('ui/Button', 'Primary') });
    index.index();
    const added = join(dir, 'a.stories.tsx');
    writeFileSync(added, story('ui/Button', 'Primary'));
    expect((await index.update(added, 'add', resolveImport))?.index[0]?.file).toBe(added);
    index.reset();
    expect(index.index()[0]?.file).toBe(added);
  });

  it('discovers escaped external glob roots and assigns their auto titles on add', async () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-story-glob-')));
    const root = join(dir, 'app');
    const shared = join(dir, 'shared[ui]');
    mkdirSync(root);
    mkdirSync(shared);
    writeFileSync(join(shared, 'Existing.stories.tsx'), 'export default {}; export const Primary = {};');
    const index = createStoryIndex({
      stories: ['../shared\\[ui\\]/**/*.stories.tsx'], root: () => root, logger: () => undefined, logError: (error) => { throw error; },
    });
    expect(index.index().map(({ title }) => title)).toEqual(['Existing']);
    const added = join(shared, 'Added.stories.tsx');
    writeFileSync(added, 'export default {}; export const Primary = {};');
    expect((await index.update(added, 'add', resolveImport))?.index.map(({ title }) => title)).toEqual(['Added', 'Existing']);
  });

  it.each(['startup', 'update'])('retries pending wrapper decisions after a newer helper edit during %s', async (when) => {
    const source = "import { meta, make } from './helper'; export default meta({title:'Demo'}); export const Primary = make();";
    const helperCode = (name: string) =>
      `import { story } from '@weasel-js/forge'; export { meta } from '@weasel-js/forge'; export const make = () => story({name:'${name}'});`;
    const { index } = indexIn({
      'a.stories.tsx': source, 'b.stories.tsx': source.replace("title:'Demo'", "title:'Other'"),
      'helper.ts': helperCode('Before'), 'forge.ts': 'export const meta = () => null, story = () => null;',
    });
    const helper = join(dir, 'helper.ts');
    const resolve = async (spec: string) => spec === './helper' ? helper : spec === '@weasel-js/forge' ? join(dir, 'forge.ts') : null;
    if (when === 'update') await index.settleAll(resolve);
    let released = () => {};
    let reached = () => {};
    const gate = new Promise<void>((done) => { released = done; });
    const ready = new Promise<void>((done) => { reached = done; });
    let calls = 0;
    const delayed = async (spec: string) => {
      if (++calls === 3) {
        reached();
        await gate;
      }
      return resolve(spec);
    };
    const pending = when === 'startup' ? index.settleAll(delayed) : index.update(helper, 'change', delayed);
    await ready;
    writeFileSync(helper, helperCode('After'));
    await index.update(helper, 'change', resolve);
    released();
    await pending;
    expect(index.index().map(({ name }) => name)).toEqual(['After', 'After']);
  });

  it('waits for imported isolation metadata before reporting disagreement', async () => {
    const { index, errors } = indexIn({
      'sample.stories.tsx': `
        import { meta, story } from '@weasel-js/forge';
        import { make } from './helper';
        export default meta({ title:'Demo' });
        export const Primary = Math.random() ? make() : story({isolate:'Own frame'});
      `,
      'helper.ts': "import { story } from '@weasel-js/forge'; export const make = () => story({isolate:'Own frame'});",
      'forge.ts': 'export const meta = () => null, story = () => null;',
    });
    index.files();
    expect(errors).toEqual([]);
    await index.settleAll(async (spec) => {
      if (spec === './helper') return join(dir, 'helper.ts');
      return spec === '@weasel-js/forge' ? join(dir, 'forge.ts') : null;
    });
    expect(errors).toEqual([]);
    expect(index.index()[0]?.isolate).toBe('Own frame');
  });

  it('skips a dangling symlink the story globs match', () => {
    const { index } = indexIn({ 'a.stories.tsx': story('ui/A', 'First') });
    symlinkSync(join(dir, 'gone.tsx'), join(dir, 'dangling.stories.tsx'));
    expect([...index.files().keys()]).toEqual([join(dir, 'a.stories.tsx')]);
  });
});

describe('createStoryIndex settle', () => {
  let dir = '';
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('keeps out a story file unlinked while its wrappers were being resolved', async () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-story-index-')));
    writeFileSync(join(dir, 'forge.ts'), 'export function meta(m) { return m; }\nexport function story(s) { return s; }\n');
    writeFileSync(join(dir, 'helper.ts'), "export { meta } from '@weasel-js/forge';\n");
    const file = join(dir, 'a.stories.tsx');
    writeFileSync(file, "import { meta } from './helper';\nexport default meta({ title: 'ui/A' });\nexport const First = {};\n");
    const errors: unknown[] = [];
    const index = createStoryIndex({ stories: ['*.stories.tsx'], root: () => dir, logger: () => undefined, logError: (err) => errors.push(err) });
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const blocking = async (spec: string) => {
      await gate;
      if (spec === '@weasel-js/forge') return join(dir, 'forge.ts');
      return spec === './helper' ? join(dir, 'helper.ts') : null;
    };
    const settling = index.settleAll(blocking);
    rmSync(file);
    await index.update(file, 'unlink', resolveImport);
    release();
    await settling;
    expect([...index.files().keys()]).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('re-decides a story when an added file takes over an import that resolved to a directory index', async () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-story-index-')));
    writeFileSync(join(dir, 'forge.ts'), 'export function meta(m) { return m; }\nexport function story(s) { return s; }\n');
    mkdirSync(join(dir, 'helper'));
    writeFileSync(join(dir, 'helper', 'index.ts'), 'export function meta(m) { return m; }\nexport function story(s) { return s; }\n');
    writeFileSync(join(dir, 'a.stories.tsx'), "import { meta, story } from './helper';\nexport default meta({ title: 'ui/A' });\nexport const First = story({});\n");
    const index = createStoryIndex({ stories: ['*.stories.tsx'], root: () => dir, logger: () => undefined, logError: () => {} });
    const resolving = async (spec: string) => {
      if (spec === '@weasel-js/forge') return join(dir, 'forge.ts');
      if (spec !== './helper') return null;
      return existsSync(join(dir, 'helper.ts')) ? join(dir, 'helper.ts') : join(dir, 'helper', 'index.ts');
    };
    await index.settleAll(resolving);
    const before = index.index().map((e) => e.title);
    expect(before).not.toEqual(['ui/A']);

    const shadowing = join(dir, 'helper.ts');
    writeFileSync(shadowing, "export { meta, story } from '@weasel-js/forge';\n");
    await index.update(shadowing, 'add', resolving);
    expect(index.index().map((e) => e.title)).toEqual(['ui/A']);
  });

  it('keeps the newer answer when an older re-decision of the same story finishes after it', async () => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-story-index-')));
    writeFileSync(join(dir, 'forge.ts'), 'export function meta(m) { return m; }\nexport function story(s) { return s; }\n');
    const helper = join(dir, 'helper.ts');
    writeFileSync(helper, "export { meta, story } from '@weasel-js/forge';\n");
    writeFileSync(join(dir, 'a.stories.tsx'), "import { meta, story } from './helper';\nexport default meta({ title: 'ui/A' });\nexport const First = story({});\n");
    const index = createStoryIndex({ stories: ['*.stories.tsx'], root: () => dir, logger: () => undefined, logError: () => {} });
    let reached = false;
    const resolving = (gateAt: number, gate: Promise<void>) => {
      let calls = 0;
      return async (spec: string) => {
        if (++calls === gateAt) {
          reached = true;
          await gate;
        }
        if (spec === '@weasel-js/forge') return join(dir, 'forge.ts');
        return spec === './helper' ? helper : null;
      };
    };
    await index.settleAll(resolving(0, Promise.resolve()));
    const titled = index.index().map((e) => e.title);
    expect(titled).toEqual(['ui/A']);

    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    // Gated on its third resolution, after the helper's first contents are read.
    const older = index.update(helper, 'change', resolving(3, gate));
    await vi.waitFor(() => expect(reached).toBe(true));
    writeFileSync(helper, 'export function meta(m) { return m; }\nexport function story(s) { return s; }\n');
    await index.update(helper, 'change', resolveImport);
    const newer = index.index().map((e) => e.title);
    expect(newer).not.toEqual(titled);
    release();
    await older;
    expect(index.index().map((e) => e.title)).toEqual(newer);
  });
});
