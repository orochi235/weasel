// @vitest-environment node
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createLogger, createServer, type HotPayload, type Plugin, type ViteDevServer } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFallbackWatchRecovery, recoveryIn, watchRecovery } from './watchRecovery';
import { WATCH_LATENCY_MS } from './watchServed';

/** The quiet check waits for silence, then runs every `QUIET_MS`; a loaded machine still gets there well inside this. */
const PUSHED = { timeout: 10_000, interval: 20 };
const QUIET_MS = 50;

interface Started {
  root: string;
  server: ViteDevServer;
  get: (url: string) => Promise<string>;
  warnings: string[];
  pushed: HotPayload[];
}

/**
 * A dev server whose watcher ignores every `unreported` file under a fresh root (every `.ts` file unless a test names
 * others), so a write to one is a missed event every time rather than on a bad day.
 */
async function start(plugins: Plugin[], files: Record<string, string>, hmr?: false, unreported = ['**/*.ts']): Promise<Started> {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-recovery-')));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  const warnings: string[] = [];
  const logger = createLogger('warn');
  logger.warn = (msg) => void warnings.push(msg);
  const server = await createServer({
    root,
    configFile: false,
    plugins,
    server: { middlewareMode: true, watch: { ignored: unreported }, ...(hmr === false ? { hmr } : {}) },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    customLogger: logger,
  });
  const http: Server = createHttpServer(server.middlewares);
  // One address on both sides: `localhost` lets fetch try `::1` for 250 ms and then a family nothing listens on.
  await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
  const { port } = http.address() as AddressInfo;
  const pushed: HotPayload[] = [];
  vi.spyOn(server.environments.client.hot, 'send').mockImplementation((payload: unknown) => {
    if (typeof payload === 'object' && payload !== null) pushed.push(payload as HotPayload);
  });
  cleanups.push(async () => {
    await new Promise((done) => http.close(done));
    await server.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const get = async (url: string) => (await fetch(`http://127.0.0.1:${port}${url}`)).text();
  return { root, server, get, warnings, pushed };
}

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

/**
 * Rewrites `file` and moves its modification time a minute back, so the change shows on any filesystem's clock and is
 * past the wait a request gives the watcher's own event.
 */
const edit = (file: string, text: string) => {
  const { mtime } = statSync(file);
  writeFileSync(file, text);
  const earlier = new Date(mtime.getTime() - 60_000);
  utimesSync(file, earlier, earlier);
};

/**
 * Rewrites `file` once a request would leave its change to the watcher no longer, dated after anything read before
 * the call: as an editor saves a file another one pulls in, whose modification time recovery compares with the read.
 */
const editAfterReads = async (file: string, text: string) => {
  await new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));
  writeFileSync(file, text);
  const after = new Date(Date.now() - WATCH_LATENCY_MS - 50);
  utimesSync(file, after, after);
};

describe('watchRecovery', () => {
  it('refuses a quietMs that is not above 0, which would check every served file each millisecond', () => {
    for (const quietMs of [0, -1, NaN]) expect(() => watchRecovery({ quietMs })).toThrow(RangeError);
  });

  it('with a quietMs no timer holds, checks files only as they are served', async () => {
    const interval = vi.spyOn(globalThis, 'setInterval');
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(interval).not.toHaveBeenCalledWith(expect.anything(), Infinity);
    expect(await get('/part.ts')).toContain('part = 0');
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
    expect(await get('/part.ts')).toContain('part = 1');
  });

  it('serves an edit the watcher never reported on the next request, and says which file it was', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: 60_000 })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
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
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
    await expect.poll(() => pushed.map((p) => p.type), PUSHED).toContain('full-reload');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts changed with no file event; pushing it to the page')]);
    expect(await get('/part.ts')).toContain('part = 1');
  });

  it('pushes an unreported edit to a stylesheet another one imports once it has been quiet', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings, pushed } = await start([watchRecovery({ quietMs: QUIET_MS })], files, undefined, ['**/*.css']);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await editAfterReads(join(root, 'part.css'), '.part { top: 1px; }\n');
    await expect.poll(() => pushed.length, PUSHED).toBeGreaterThan(0);
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css changed with no file event; pushing it to the page')]);
    expect(await get('/sheet.css')).toContain('top: 1px');
  });

  it('serves an unreported edit to a stylesheet another one imports on the next request for the importer', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: 60_000 })], files, undefined, ['**/*.css']);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await editAfterReads(join(root, 'part.css'), '.part { top: 1px; }\n');
    expect(await get('/sheet.css')).toContain('top: 1px');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css changed with no file event; serving the new text')]);
  });

  it('stops recovering one of the stylesheets another one imported, once dropped', async () => {
    const files = { 'sheet.css': "@import './part.css';\n@import './keep.css';\n", 'part.css': '.part { top: 0px; }\n', 'keep.css': '.keep { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    await get('/sheet.css');
    await get('/sheet.css');
    edit(join(root, 'sheet.css'), "@import './keep.css';\n.sheet { left: 0px; }\n");
    expect(await get('/sheet.css')).toContain('left: 0px');
    await get('/sheet.css');
    await editAfterReads(join(root, 'part.css'), '.part { top: 1px; }\n');
    await get('/sheet.css');
    expect(warnings).toEqual([expect.stringContaining('[watch] sheet.css changed with no file event')]);
  });

  it('stops recovering the only stylesheet another one imported, which vite keeps in its graph', async () => {
    const files = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], files, undefined, ['**/*.css']);
    await get('/sheet.css');
    await get('/sheet.css');
    edit(join(root, 'sheet.css'), '.sheet { left: 0px; }\n');
    expect(await get('/sheet.css')).toContain('left: 0px');
    await get('/sheet.css');
    await editAfterReads(join(root, 'part.css'), '.part { top: 1px; }\n');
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
    edit(join(root, 'sheet.css'), "@import './keep.css';\n.sheet { left: 0px; }\n");
    await get('/sheet.css');
    await get('/sheet.css');
    await editAfterReads(join(root, 'part.css'), '.part { top: 1px; }\n');
    expect(await get('/other.css')).toContain('top: 1px');
    expect(warnings).toEqual([expect.stringContaining('sheet.css changed'), expect.stringContaining('[watch] part.css changed with no file event')]);
  });

  it('leaves an edit to the watcher when its event arrives late', async () => {
    const { root, server, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], {
      'part.ts': 'export const part = 0;\n',
    });
    expect(await get('/part.ts')).toContain('part = 0');
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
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
    await new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));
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
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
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
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
    await new Promise((done) => setTimeout(done, 1000));
    expect(warnings).toEqual([]);
  });

  it('keeps each live server\'s recovery its own when two share the plugin', async () => {
    const plugins = [watchRecovery({ quietMs: 60_000 })];
    const a = await start(plugins, { 'part.ts': 'export const part = 0;\n' });
    const b = await start(plugins, { 'part.ts': 'export const part = 0;\n' });
    expect(await a.get('/part.ts')).toContain('part = 0');
    expect(await b.get('/part.ts')).toContain('part = 0');
    edit(join(a.root, 'part.ts'), 'export const part = 1;\n');
    expect(await a.get('/part.ts')).toContain('part = 1');
    expect(b.warnings).toEqual([]);
    edit(join(b.root, 'part.ts'), 'export const part = 2;\n');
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
    await new Promise((done) => setTimeout(done, 20));
    edit(join(root, 'entry.ts'), 'export const entry = 1;\n');
    expect(await get('/entry')).toContain('entry = 1');
  });

  it("learns a module's other URL once it serves, after a request for it that failed", async () => {
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], { 'entry.ts': 'export const entry = ;\n' });
    await get('/entry');
    edit(join(root, 'entry.ts'), 'export const entry = 0;\n');
    expect(await get('/entry')).toContain('entry = 0');
    await new Promise((done) => setTimeout(done, 20));
    edit(join(root, 'entry.ts'), 'export const entry = 1;\n');
    expect(await get('/entry')).toContain('entry = 1');
  });

  it('pushes an unreported edit to a module only the server renders', async () => {
    const { root, server, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], { 'data.ts': 'export const data = 0;\n' });
    expect((await server.ssrLoadModule('/data.ts')).data).toBe(0);
    edit(join(root, 'data.ts'), 'export const data = 1;\n');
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
    edit(join(root, 'lib/part.ts'), 'export const part = 1;\n');
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('changed with no file event')]);
  });

  it('stops serving a module deleted with no event when the server has no HMR', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' }, false);
    expect(await get('/part.ts')).toContain('part = 0');
    rmSync(join(root, 'part.ts'));
    await new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));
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
    await new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));
    expect(await get('/part.ts')).toContain('part = 1');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.ts changed with no file event')]);
  });

  it("serves an edit dated ahead of the server's clock half a second after a request first finds it", async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], { 'part.ts': 'export const part = 0;\n' });
    expect(await get('/part.ts')).toContain('part = 0');
    writeFileSync(join(root, 'part.ts'), 'export const part = 1;\n');
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(root, 'part.ts'), later, later);
    expect(await get('/part.ts')).toContain('part = 0');
    await new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));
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
    edit(join(root, 'part.ts'), 'export const part = 1;\n');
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
      watcher: { on() {} },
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
  function drive(quietMs = Infinity) {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-stamps-')));
    cleanups.push(async () => rmSync(root, { recursive: true, force: true }));
    const file = join(root, 'part.ts');
    writeFileSync(file, 'export const part = 0;\n');
    const plugin = watchRecovery({ quietMs });
    const warnings: string[] = [];
    let middleware: Hook = () => {};
    const url = (id: string) => `/${id.slice(root.length + 1)}`;
    const environment = (name: string) => ({
      name,
      mode: 'dev',
      moduleGraph: { getModuleById: (id: string) => ({ file, url: url(id) }), getModulesByFile: () => undefined, onFileChange() {} },
    });
    const environments = { client: environment('client'), ssr: environment('ssr') };
    const listeners = new Set<unknown>();
    hook(plugin.configureServer).call(undefined, {
      watcher: { on: (_event: string, fn: unknown) => listeners.add(fn), off: (_event: string, fn: unknown) => listeners.delete(fn), emit() {} },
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
      request: () => middleware({ url: '/part.ts', method: 'GET' }, { once() {} }, () => {}),
      close: () => hook(plugin.buildEnd).call(on()),
      warnings,
      listeners,
    };
  }

  it('drops a read whose transform never came once a minute has passed', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, request, warnings } = drive();
    load(file);
    vi.setSystemTime(Date.now() + 61_000);
    load(`${file}?other`);
    transform(file);
    edit(file, 'export const part = 1;\n');
    request();
    expect(warnings).toEqual([]);
  });

  it("keeps the client's read for the client's transform when another environment transforms the module first", () => {
    const { file, load, transform, request, warnings } = drive();
    load(file);
    transform(file, 'ssr');
    transform(file);
    edit(file, 'export const part = 1;\n');
    request();
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event')]);
  });

  it('pushes a change a quiet check finds once the watcher is past due, not a whole quiet interval later', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, warnings } = drive(30_000);
    load(file);
    transform(file);
    edit(file, 'export const part = 1;\n');
    vi.advanceTimersByTime(30_000);
    expect(warnings).toEqual([]);
    vi.advanceTimersByTime(500);
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event; pushing it to the page')]);
  });

  it('gives a file saved again before its recheck the full wait from that save', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, warnings } = drive(30_000);
    load(file);
    transform(file);
    edit(file, 'export const part = 1;\n');
    vi.advanceTimersByTime(30_400);
    edit(file, 'export const part = 2;\n');
    vi.advanceTimersByTime(100);
    expect(warnings).toEqual([]);
    vi.advanceTimersByTime(500);
    expect(warnings).toEqual([expect.stringContaining('part.ts changed with no file event; pushing it to the page')]);
  });

  it('stops checking, and lets go of what it served, once its server closes', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    cleanups.push(async () => void vi.useRealTimers());
    const { file, load, transform, close, request, warnings, listeners } = drive(1000);
    load(file);
    transform(file);
    expect(listeners.size).toBe(3);
    close();
    expect(listeners.size).toBe(0);
    edit(file, 'export const part = 1;\n');
    request();
    vi.advanceTimersByTime(5000);
    expect(warnings).toEqual([]);
  });
});
