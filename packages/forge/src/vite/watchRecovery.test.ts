// @vitest-environment node
import { chmodSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Plugin, type WatchOptions } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanUp, cleanups, edit, outwait, PUSHED, QUIET_MS, save, start } from './watchRecovery.fixture';
import { createFallbackWatchRecovery, recoveryIn, watchRecovery } from './watchRecovery';
import { pendingReads } from './watchServed';
import { WATCH_LATENCY_MS, watchLatencyOf } from './watchSettle';

afterEach(cleanUp);

describe('watchRecovery', () => {
  it('refuses a quietMs that is not above 0, which would check every served file each millisecond', () => {
    for (const quietMs of [0, -1, NaN]) expect(() => watchRecovery({ quietMs })).toThrow(RangeError);
  });

  it('with a quietMs no timer holds, checks files only as they are served', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval');
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(interval).not.toHaveBeenCalledWith(expect.anything(), Infinity);
    expect(await get('/part.ts')).toContain('part = 0');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/part.ts')).toContain('part = 1');
  });

  it('serves an edit the watcher never reported on the next request, and says which file it was', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: 60_000 })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts changed with no file event; serving the new text')]);
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toHaveLength(1);
  });

  it('pushes an edit the watcher never reported once it has been quiet, with no request', async () => {
    const { root, get, warnings, pushed } = await start([watchRecovery({ quietMs: QUIET_MS })], {
      'part.ts': 'export const part = 0;\n',
    });
    expect(await get('/part.ts')).toContain('part = 0');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    await expect.poll(() => pushed.map((p) => p.type), PUSHED).toContain('full-reload');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts changed with no file event; pushing it to the page')]);
    expect(await get('/part.ts')).toContain('part = 1');
  });

  it('pushes an unreported edit to a stylesheet another one imports once it has been quiet', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings, pushed } = await start([watchRecovery({ quietMs: QUIET_MS })], files, undefined, ['**/*.css']);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    await expect.poll(() => pushed.length, PUSHED).toBeGreaterThan(0);
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css changed with no file event; pushing it to the page')]);
    expect(await get('/sheet.css')).toContain('top: 1px');
  });

  it('serves an unreported edit to a stylesheet another one imports on the next request for the importer', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: 60_000 })], files, undefined, ['**/*.css']);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    expect(await get('/sheet.css')).toContain('top: 1px');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css changed with no file event; serving the new text')]);
  });

  it('stops recovering one of the stylesheets another one imported, once dropped', async () => {
    const files = { 'sheet.css': "@import './part.css';\n@import './keep.css';\n", 'part.css': '.part { top: 0px; }\n', 'keep.css': '.keep { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    await get('/sheet.css');
    await get('/sheet.css');
    await edit(join(root, 'sheet.css'), "@import './keep.css';\n.sheet { left: 0px; }\n");
    expect(await get('/sheet.css')).toContain('left: 0px');
    await get('/sheet.css');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    await get('/sheet.css');
    expect(warnings).toEqual([expect.stringContaining('[watch] sheet.css changed with no file event')]);
  });

  it('stops recovering the only stylesheet another one imported, which vite keeps in its graph', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    await get('/sheet.css');
    await get('/sheet.css');
    await edit(join(root, 'sheet.css'), '.sheet { left: 0px; }\n');
    expect(await get('/sheet.css')).toContain('left: 0px');
    await get('/sheet.css');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    await get('/sheet.css');
    expect(warnings).toEqual([expect.stringContaining('[watch] sheet.css changed with no file event')]);
  });

  it('keeps recovering a stylesheet one sheet stops importing while another still does', async () => {
    const files = {
      'sheet.css': "@import './part.css';\n@import './keep.css';\n",
      'other.css': "@import './part.css';\n",
      'part.css': '.part { top: 0px; }\n',
      'keep.css': '.keep { top: 0px; }\n',
    };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    for (const url of ['/sheet.css', '/other.css', '/sheet.css', '/other.css']) await get(url);
    await edit(join(root, 'sheet.css'), "@import './keep.css';\n.sheet { left: 0px; }\n");
    await get('/sheet.css');
    await get('/sheet.css');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    expect(await get('/other.css')).toContain('top: 1px');
    expect(warnings).toEqual([expect.stringContaining('sheet.css changed'), expect.stringContaining('[watch] part.css changed with no file event')]);
  });

  it('leaves an edit to the watcher when its event arrives late', async () => {
    const { root, server, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], {
      'part.ts': 'export const part = 0;\n',
    });
    expect(await get('/part.ts')).toContain('part = 0');
    save(join(root, 'part.ts'), 'export const part = 1;\n');
    await new Promise((done) => setTimeout(done, QUIET_MS * 3));
    server.watcher.emit('change', join(root, 'part.ts'));
    await new Promise((done) => setTimeout(done, 1000));
    expect(warnings).toEqual([]);
  });

  it('drops a served file deleted with no event from the page once the watcher has been quiet', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('[watch] part.ts was deleted with no file event')]);
    await new Promise((done) => setTimeout(done, QUIET_MS * 4));
    expect(warnings).toHaveLength(1);
  });

  it('pushes a served file deleted and then made again with no event, with no request', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('[watch] part.ts was deleted with no file event')]);
    writeFileSync(join(root, 'part.ts'), 'export const part = 1;\n');
    await expect.poll(() => warnings, PUSHED).toEqual([expect.anything(), expect.stringContaining('[watch] part.ts was created with no file event')]);
    expect(await get('/part.ts')).toContain('part = 1');
  });

  it('drops a stylesheet another one imports when it is deleted before recovery first looks', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    expect(await get('/sheet.css')).toContain('top: 0px');
    rmSync(join(root, 'part.css'));
    await outwait();
    expect(await get('/sheet.css')).not.toContain('top: 0px');
    await get('/sheet.css');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css was deleted with no file event')]);
  });

  it('hands an importer that accepts the module a hot update rather than a reload', async () => {
    const { root, get, pushed } = await start([watchRecovery({ quietMs: QUIET_MS })], {
      'main.ts': `import { part } from './part.ts';\nconsole.log(part);\nimport.meta.hot?.accept(() => {});\n`,
      'part.ts': 'export const part = 0;\n',
    });
    await get('/main.ts');
    await get('/part.ts');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    await expect.poll(() => pushed.flatMap((p) => (p.type === 'update' ? p.updates.map((u) => u.path) : [])), PUSHED).toContain('/main.ts');
    expect(pushed.map((p) => p.type)).not.toContain('full-reload');
  });

  it('stops checking once a restarted server closes', async () => {
    const { root, server, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], {
      'part.ts': 'export const part = 0;\n',
    });
    await server.restart();
    expect(await get('/part.ts')).toContain('part = 0');
    await server.close();
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    await new Promise((done) => setTimeout(done, 1000));
    expect(warnings).toEqual([]);
  });

  it('keeps each live server\'s recovery its own when two share the plugin', async () => {
    const plugins = [watchRecovery({ quietMs: 60_000 })];
    const a = await start(plugins, { 'part.ts': 'export const part = 0;\n' });
    const b = await start(plugins, { 'part.ts': 'export const part = 0;\n' });
    expect(await a.get('/part.ts')).toContain('part = 0');
    expect(await b.get('/part.ts')).toContain('part = 0');
    await edit(join(a.root, 'part.ts'), 'export const part = 1;\n');
    expect(await a.get('/part.ts')).toContain('part = 1');
    expect(b.warnings).toEqual([]);
    await edit(join(b.root, 'part.ts'), 'export const part = 2;\n');
    a.server.watcher.emit('change', join(b.root, 'part.ts'));
    expect(await b.get('/part.ts')).toContain('part = 2');
  });

  it('leaves an edit under half a second old to the watcher on a request, and serves it once older', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    writeFileSync(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/part.ts')).toContain('part = 0');
    expect(warnings).toEqual([]);
    await new Promise((done) => setTimeout(done, 600));
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toHaveLength(1);
  });

  it('serves an edit to a module its page asked for by another URL', async () => {
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'entry.ts': 'export const entry = 0;\n' });
    expect(await get('/entry')).toContain('entry = 0');
    await edit(join(root, 'entry.ts'), 'export const entry = 1;\n');
    expect(await get('/entry')).toContain('entry = 1');
  });

  it("learns a module's other URL once it serves, after a request for it that failed", async () => {
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'entry.ts': 'export const entry = ;\n' });
    await get('/entry');
    await edit(join(root, 'entry.ts'), 'export const entry = 0;\n');
    expect(await get('/entry')).toContain('entry = 0');
    await edit(join(root, 'entry.ts'), 'export const entry = 1;\n');
    expect(await get('/entry')).toContain('entry = 1');
  });

  it('serves an edit on the first request to name its module by another URL, plain, by path, by id, or as a stylesheet link', async () => {
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'entry.ts': 'export const entry = 0;\n', 'sheet.css': '.a { top: 0px; }\n' }, undefined, ['**/*']);
    const file = join(root, 'entry.ts');
    await get('/entry.ts');
    for (const [i, url] of ['/entry', `/@fs${file}`, `/@id/${file}`].entries()) {
      await edit(file, `export const entry = ${i + 1};\n`);
      expect(await get(url)).toContain(`entry = ${i + 1}`);
    }
    const link = { accept: 'text/css,*/*;q=0.1' };
    expect(await get('/sheet.css', link)).toContain('top: 0px');
    await edit(join(root, 'sheet.css'), '.a { top: 1px; }\n');
    expect(await get('/sheet.css', link)).toContain('top: 1px');
  });

  it("serves an edit to one of two files a resolver tells apart by a URL's query", async () => {
    const themes: Plugin = {
      name: 'themes',
      resolveId: { order: 'pre', handler: (id) => (id.startsWith('/theme.ts?theme=') ? join(root, `${id.slice(id.indexOf('=') + 1)}.ts`) : undefined) },
    };
    const { root, get } = await start([themes, watchRecovery({ quietMs: Infinity })], { 'light.ts': 'export const light = 0;\n', 'dark.ts': 'export const dark = 0;\n' });
    expect(await get('/theme.ts?theme=light')).toContain('light = 0');
    expect(await get('/theme.ts?theme=dark')).toContain('dark = 0');
    await edit(join(root, 'light.ts'), 'export const light = 1;\n');
    expect(await get('/theme.ts?theme=light')).toContain('light = 1');
    expect(await get('/theme.ts?theme=dark')).toContain('dark = 0');
  });

  it('serves an edit to a module that a plugin listed ahead of it loads', async () => {
    const loader: Plugin = {
      name: 'loader',
      enforce: 'pre',
      load: { order: 'pre', handler: (id) => (id.endsWith('.md') ? `export default ${JSON.stringify(readFileSync(id, 'utf8'))};` : undefined) },
    };
    const { root, get } = await start([loader, watchRecovery({ quietMs: Infinity })], { 'doc.md': 'one' }, undefined, ['**/*.md']);
    expect(await get('/doc.md?import')).toContain('one');
    await edit(join(root, 'doc.md'), 'two');
    expect(await get('/doc.md?import')).toContain('two');
  });

  it('serves an edit under a base other than the root', async () => {
    const based: Plugin = { name: 'based', config: () => ({ base: '/app/' }) };
    const { root, get } = await start([based, watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/app/part.ts')).toContain('part = 0');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/app/part.ts')).toContain('part = 1');
  });

  it('renders a page from an unreported edit to a module the server loads, alone or as the client does too', async () => {
    const page: Plugin = {
      name: 'page',
      configureServer: (server) => () => {
        server.middlewares.use('/render', (_req, res, next) => {
          server.ssrLoadModule('/page.ts').then(({ html }) => res.end(html), next);
        });
      },
    };
    const files = { 'page.ts': "import { own } from './own.ts';\nimport { both } from './both.ts';\nexport const html = `own ${own}, both ${both}`;\n", 'own.ts': 'export const own = 0;\n', 'both.ts': 'export const both = 0;\n' };
    const { root, get } = await start([page, watchRecovery({ quietMs: Infinity })], files);
    expect(await get('/render')).toBe('own 0, both 0');
    await get('/both.ts');
    save(join(root, 'own.ts'), 'export const own = 1;\n');
    await edit(join(root, 'both.ts'), 'export const both = 1;\n');
    expect(await get('/render')).toBe('own 1, both 1');
    expect(await get('/both.ts')).toContain('both = 1');
  });

  it('pushes an unreported edit to a module only the server renders', async () => {
    const { root, server, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], { 'data.ts': 'export const data = 0;\n' });
    expect((await server.ssrLoadModule('/data.ts')).data).toBe(0);
    await edit(join(root, 'data.ts'), 'export const data = 1;\n');
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('[watch] data.ts changed with no file event')]);
    expect((await server.ssrLoadModule('/data.ts')).data).toBe(1);
  });

  it('keeps checking a served file it cannot read for now, rather than calling it deleted', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], { 'lib/part.ts': 'export const part = 0;\n' });
    expect(await get('/lib/part.ts')).toContain('part = 0');
    chmodSync(join(root, 'lib'), 0o600);
    cleanups.unshift(async () => chmodSync(join(root, 'lib'), 0o700));
    await new Promise((done) => setTimeout(done, QUIET_MS * 3 + 600));
    expect(warnings).toEqual([]);
    chmodSync(join(root, 'lib'), 0o700);
    await edit(join(root, 'lib/part.ts'), 'export const part = 1;\n');
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('changed with no file event')]);
  });

  it('stops serving a module deleted with no event when the server has no HMR', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' }, false);
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    await outwait();
    expect(await get('/part.ts')).not.toContain('part = 0');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts was deleted with no file event')]);
  });

  it('leaves a deletion under half a second old to the watcher on a request, as a file replaced by rename is', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    await get('/part.ts');
    expect(warnings).toEqual([]);
    writeFileSync(join(root, 'part.ts'), 'export const part = 1;\n');
    await outwait();
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts changed with no file event')]);
  });

  it("leaves a file replaced by an older-dated copy to the watcher for the same half second, and then serves it", async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n', 'old.ts': 'export const part = 1;\n' });
    utimesSync(join(root, 'old.ts'), 1000, 1000);
    expect(await get('/part.ts')).toContain('part = 0');
    renameSync(join(root, 'old.ts'), join(root, 'part.ts'));
    await get('/part.ts');
    expect(warnings).toEqual([]);
    await outwait();
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toHaveLength(1);
  });

  it("serves an edit dated ahead of the server's clock half a second after a request first finds it", async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    writeFileSync(join(root, 'part.ts'), 'export const part = 1;\n');
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(root, 'part.ts'), later, later);
    expect(await get('/part.ts')).toContain('part = 0');
    await outwait();
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toHaveLength(1);
  });

  it('stops serving a module whose deletion the watcher reported when the server has no HMR', async () => {
    const { root, server, get } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' }, false);
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    server.watcher.emit('unlink', join(root, 'part.ts'));
    expect(await get('/part.ts')).not.toContain('part = 0');
  });

  it('recovers once when a server is given it twice', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: 60_000 }), watchRecovery({ quietMs: 60_000 })], {
      'part.ts': 'export const part = 0;\n',
    });
    await get('/part.ts');
    await edit(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toHaveLength(1);
  });
});

describe('watchRecovery copies', () => {
  type Hook = (this: unknown, ...args: unknown[]) => void;
  const hook = (h: unknown) => (typeof h === 'function' ? h : (h as { handler: unknown }).handler) as Hook;

  /** Whether `plugin` serves, among `plugins`: only the copy that runs adds its middleware. */
  const serves = (plugin: Plugin, plugins: Plugin[]) => {
    const use = vi.fn();
    hook(plugin.configureServer).call(undefined, {
      watcher: { on() {}, options: {} },
      middlewares: { use },
      config: { base: '/', plugins, server: { watch: {} }, cacheDir: '/cache' },
      environments: {},
    });
    return use.mock.calls.length > 0;
  };

  it("runs a config's own copy ahead of the one forge adds before it", () => {
    const fallback = createFallbackWatchRecovery();
    const own = watchRecovery({ quietMs: Infinity });
    const plugins = [fallback, own];
    expect([serves(fallback, plugins), serves(own, plugins)]).toEqual([false, true]);
    expect(recoveryIn(plugins)).toBe(own);
    expect(fallback.enforce).toBe(own.enforce);
  });

  it('starts once for a server whose config lists one copy twice', () => {
    const plugin = watchRecovery({ quietMs: Infinity });
    const use = vi.fn();
    const server = {
      watcher: { on() {}, options: {} },
      middlewares: { use },
      config: { base: '/', plugins: [plugin, plugin], server: { watch: {} }, cacheDir: '/cache' },
      environments: { client: { moduleGraph: {} } },
    };
    hook(plugin.configureServer).call(undefined, server);
    hook(plugin.configureServer).call(undefined, server);
    expect(use).toHaveBeenCalledTimes(1);
  });

  it("runs forge's copy when the config names none", () => {
    const fallback = createFallbackWatchRecovery();
    expect(serves(fallback, [fallback])).toBe(true);
  });
});

describe('watchRecovery stamps', () => {
  type Hook = (this: unknown, ...args: unknown[]) => void;
  const hook = (h: unknown) => (typeof h === 'function' ? h : (h as { handler: unknown }).handler) as Hook;

  /** The plugin's hooks driven by hand, so a load can go without its transform. */
  function drive(quietMs = Infinity, options: WatchOptions = {}) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-stamps-')));
    cleanups.push(async () => rmSync(root, { recursive: true, force: true }));
    const file = join(root, 'part.ts');
    writeFileSync(file, 'export const part = 0;\n');
    const plugin = watchRecovery({ quietMs });
    const warnings: string[] = [];
    let middleware: Hook = () => {};
    const environment = (name: string) => ({
      name,
      mode: 'dev',
      moduleGraph: { resolveUrl: async (url: string) => [url, join(root, url)], getModuleById: (id: string) => ({ id, file }), getModulesByFile: () => undefined, onFileChange() {} },
    });
    const environments = { client: environment('client'), ssr: environment('ssr') };
    const listeners = new Set<unknown>();
    hook(plugin.configureServer).call(undefined, {
      watcher: { options, on: (_event: string, fn: unknown) => listeners.add(fn), off: (_event: string, fn: unknown) => listeners.delete(fn), emit() {} },
      middlewares: {
        use: (fn: Hook) => {
          middleware = fn;
        },
      },
      config: { base: '/', root, logger: { warn: (msg: string) => void warnings.push(msg) }, plugins: [plugin], server: { watch: {} }, cacheDir: join(root, '.cache') },
      environments,
    });
    const on = (name = 'client') => ({ environment: name === 'client' ? environments.client : environments.ssr });
    return {
      file,
      load: (id: string, name?: string) => hook(plugin.load).call(on(name), id),
      transform: (id: string, name?: string) => hook(plugin.transform).call(on(name), '', id),
      request: () => new Promise((next) => middleware({ url: '/part.ts', method: 'GET', headers: {} }, {}, next)),
      close: () => hook(plugin.buildEnd).call(on()),
      warnings,
      listeners,
    };
  }

  it('drops a read whose transform never came once a minute has passed, with no other load', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const reads = pendingReads();
    reads.set('part', 1);
    vi.advanceTimersByTime(59_000);
    reads.set('other', 1);
    vi.advanceTimersByTime(1000);
    expect(vi.getTimerCount()).toBe(1);
    expect([reads.take('part'), reads.take('other')?.mtime]).toEqual([undefined, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the client's read for the client's transform when another environment transforms the module first", async () => {
    const { file, load, transform, request, warnings } = drive();
    load(file);
    transform(file, 'ssr');
    transform(file);
    await edit(file, 'export const part = 1;\n');
    await request();
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event')]);
  });

  it('pushes a change a quiet check finds once the watcher is past due, not a whole quiet interval later', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, warnings } = drive(30_000);
    load(file);
    transform(file);
    save(file, 'export const part = 1;\n');
    vi.advanceTimersByTime(30_000);
    expect(warnings).toEqual([]);
    vi.advanceTimersByTime(500);
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event; pushing it to the page')]);
  });

  it.each<[string, WatchOptions]>([
    ['a write to settle', { awaitWriteFinish: { stabilityThreshold: 1900, pollInterval: 100 } }],
    ['its next poll', { usePolling: true, interval: 2000, binaryInterval: 300 }],
  ])('leaves a change to a watcher still waiting for %s, on a request and in a quiet check', async (_wait, options) => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const requested = drive(Infinity, options);
    const checked = drive(1000, options);
    for (const { file, load, transform } of [requested, checked]) {
      load(file);
      transform(file);
      save(file, 'export const part = 1;\n');
    }
    vi.advanceTimersByTime(2300);
    await requested.request();
    expect([...requested.warnings, ...checked.warnings]).toEqual([]);
    vi.advanceTimersByTime(1800);
    await requested.request();
    expect([requested.warnings.length, checked.warnings.length]).toEqual([1, 1]);
  });

  it('gives a file saved again before its recheck the full wait from that save', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, warnings } = drive(30_000);
    load(file);
    transform(file);
    save(file, 'export const part = 1;\n');
    vi.advanceTimersByTime(30_400);
    save(file, 'export const part = 2;\n');
    vi.advanceTimersByTime(100);
    expect(warnings).toEqual([]);
    vi.advanceTimersByTime(500);
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event; pushing it to the page')]);
  });

  it('stops checking, and lets go of what it served, once its server closes', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, close, request, warnings, listeners } = drive(1000);
    load(file);
    transform(file);
    expect(listeners.size).toBe(3);
    close();
    expect(listeners.size).toBe(0);
    save(file, 'export const part = 1;\n');
    await request();
    vi.advanceTimersByTime(5000);
    expect(warnings).toEqual([]);
  });
});

describe('watchLatencyOf', () => {
  const latency = async (options: WatchOptions) => {
    const server = await createServer({ configFile: false, logLevel: 'silent', root: import.meta.dirname, server: { middlewareMode: true, watch: { ignored: ['**'], ...options } }, optimizeDeps: { noDiscovery: true } });
    try {
      return watchLatencyOf(server.watcher.options) - WATCH_LATENCY_MS;
    } finally {
      await server.close();
    }
  };

  it("reads chokidar's own defaults off a running server's watcher", async () => {
    expect(await latency({ awaitWriteFinish: true, useFsEvents: false, usePolling: false })).toBe(2100);
    expect(await latency({ usePolling: true, interval: 1000 })).toBe(1000);
    expect(await latency({ usePolling: true })).toBe(300);
  });
});
