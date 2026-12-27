// @vitest-environment node
import { join } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** What each module path exports, and the files importing it reads, as the mocked import answers. */
const modules = new Map<string, { module: Record<string, unknown>; dependencies: string[] }>();
let onImport: (file: string) => void = () => {};

vi.mock('./schemaModule', () => ({
  importSchemaModule: async (_config: ResolvedConfig, _own: WeakSet<Plugin>, file: string, read: Set<string>) => {
    await Promise.resolve();
    const found = modules.get(file);
    for (const path of found?.dependencies ?? []) read.add(path);
    onImport(file);
    await Promise.resolve();
    if (!found) throw new Error(`no module ${file}`);
    return found.module;
  },
}));

const { weaselPrefsCss } = await import('./vite');
const { pref } = await import('@weasel-js/prefs-schema');

const schemaWith = (gap: number) => ({ SCHEMA: pref.group('Prefs', { gap: pref.number('Gap', gap) }) });
const configAt = (root: string) => ({ root, mode: 'development', env: { MODE: 'development' }, define: {}, resolve: { alias: [], conditions: [] } }) as unknown as ResolvedConfig;
const RESOLVED = '\0virtual:weasel-prefs.css';

/** `plugin` as Vite runs it for a config rooted at `root`, its `load` telling what it watches. */
const serving = (plugin: Plugin, root: string) => {
  const watched: string[] = [];
  const config = configAt(root);
  const context = { addWatchFile: (file: string) => watched.push(file), environment: { name: 'client', getTopLevelConfig: () => config } };
  return {
    watched,
    load: () => (plugin.load as (this: unknown, id: string) => Promise<string>).call(context, RESOLVED),
    change: (file: string) => (plugin.watchChange as (this: unknown, id: string, change: { event: 'update' }) => void).call(context, file, { event: 'update' }),
  };
};

beforeEach(() => {
  modules.clear();
  onImport = () => {};
});

describe('weaselPrefsCss across loads', () => {
  it('builds each root\'s own sheet when one plugin serves two at once', async () => {
    modules.set(join('/a', 'prefs.ts'), { module: schemaWith(4), dependencies: [] });
    modules.set(join('/b', 'prefs.ts'), { module: schemaWith(9), dependencies: [] });
    const plugin = weaselPrefsCss({ schemas: { './prefs.ts': 'SCHEMA' } });
    const [a, b] = [serving(plugin, '/a'), serving(plugin, '/b')];
    const imported: string[] = [];
    onImport = (file) => imported.push(file);
    const [first, second] = await Promise.all([a.load(), b.load()]);
    expect(first).toContain('--gap: 4;');
    expect(second).toContain('--gap: 9;');
    modules.set(join('/a', 'prefs.ts'), { module: schemaWith(5), dependencies: [] });
    a.change(join('/a', 'prefs.ts'));
    expect(await a.load()).toContain('--gap: 5;');
    expect(await b.load()).toContain('--gap: 9;');
    expect(imported.map((file) => file.slice(0, 2))).toEqual(['/a', '/b', '/a']);
  });

  it('watches a schema whose load fails, so saving a fix rebuilds the sheet', async () => {
    const file = join('/a', 'prefs.ts');
    modules.set(file, { module: {}, dependencies: [join('/a', 'look.ts')] });
    const plugin = serving(weaselPrefsCss({ schemas: { './prefs.ts': 'SCHEMA' } }), '/a');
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
    const plugin = serving(weaselPrefsCss({ schemas: { './one.ts': 'SCHEMA', './two.ts': 'SCHEMA' } }), '/a');
    onImport = (file) => {
      if (file !== first) return;
      onImport = () => {};
      modules.set(first, { module: schemaWith(7), dependencies: [look] });
      plugin.change(look);
    };
    expect(await plugin.load()).toContain('--gap: 7;');
  });
});
