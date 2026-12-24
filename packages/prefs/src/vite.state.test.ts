// @vitest-environment node
import { join } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What each module path exports, and the files importing it reads, as the mocked `runnerImport` answers. */
const modules = new Map<string, { module: Record<string, unknown>; dependencies: string[] }>();
let onImport: (file: string) => void = () => {};

vi.mock('vite', async (actual) => ({
  ...(await actual<typeof import('vite')>()),
  runnerImport: vi.fn(async (file: string, config: { plugins?: { load(id: string): void }[] }) => {
    await Promise.resolve();
    const found = modules.get(file);
    for (const path of found?.dependencies ?? []) config.plugins?.[0]?.load(path);
    onImport(file);
    await Promise.resolve();
    if (!found) throw new Error(`no module ${file}`);
    return found;
  }),
}));

const { weaselPrefsCss } = await import('./vite');
const { pref } = await import('@weasel-js/prefs-schema');

const schemaWith = (gap: number) => ({ SCHEMA: pref.group('Prefs', { gap: pref.number('Gap', gap) }) });
const configAt = (root: string) => ({ root, mode: 'development', env: { MODE: 'development' }, define: {}, resolve: { alias: [], conditions: [] } }) as unknown as ResolvedConfig;
const RESOLVED = '\0virtual:weasel-prefs.css';

const loader = (plugin: Plugin) => {
  const watched: string[] = [];
  const context = { addWatchFile: (file: string) => watched.push(file) };
  return {
    watched,
    configure: (root: string) => (plugin.configResolved as (config: ResolvedConfig) => void)(configAt(root)),
    load: () => (plugin.load as (this: unknown, id: string) => Promise<string>).call(context, RESOLVED),
    change: (file: string) => (plugin.watchChange as (id: string, change: { event: 'update' }) => void).call(context, file, { event: 'update' }),
  };
};

beforeEach(() => {
  modules.clear();
  onImport = () => {};
});

describe('weaselPrefsCss across loads', () => {
  it('builds each root\'s own sheet when one plugin serves two roots in turn', async () => {
    modules.set(join('/a', 'prefs.ts'), { module: schemaWith(4), dependencies: [] });
    modules.set(join('/b', 'prefs.ts'), { module: schemaWith(9), dependencies: [] });
    const plugin = loader(weaselPrefsCss({ schemas: { './prefs.ts': 'SCHEMA' } }));
    plugin.configure('/a');
    expect(await plugin.load()).toContain('--gap: 4;');
    plugin.configure('/b');
    expect(await plugin.load()).toContain('--gap: 9;');
  });

  it('watches a schema whose load fails, so saving a fix rebuilds the sheet', async () => {
    const file = join('/a', 'prefs.ts');
    modules.set(file, { module: {}, dependencies: [join('/a', 'look.ts')] });
    const plugin = loader(weaselPrefsCss({ schemas: { './prefs.ts': 'SCHEMA' } }));
    plugin.configure('/a');
    await expect(plugin.load()).rejects.toThrow(/exports no PrefGroup named "SCHEMA"/);
    expect(plugin.watched).toEqual(expect.arrayContaining([file, join('/a', 'look.ts')]));
    modules.set(file, { module: schemaWith(6), dependencies: [] });
    plugin.change(file);
    expect(await plugin.load()).toContain('--gap: 6;');
  });

  it('builds again when a file it already read changes before it finishes', async () => {
    const [first, second, look] = [join('/a', 'one.ts'), join('/a', 'two.ts'), join('/a', 'look.ts')];
    modules.set(first, { module: schemaWith(4), dependencies: [look] });
    modules.set(second, { module: { SCHEMA: pref.group('More', { pad: pref.number('Pad', 1) }) }, dependencies: [] });
    const plugin = loader(weaselPrefsCss({ schemas: { './one.ts': 'SCHEMA', './two.ts': 'SCHEMA' } }));
    plugin.configure('/a');
    onImport = (file) => {
      if (file !== first) return;
      onImport = () => {};
      modules.set(first, { module: schemaWith(7), dependencies: [look] });
      plugin.change(look);
    };
    expect(await plugin.load()).toContain('--gap: 7;');
  });
});
