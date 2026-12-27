// @vitest-environment node
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { build, createLogger, createServer, type HotPayload, type InlineConfig, type Plugin, type ViteDevServer } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { IndexEntry } from '../story/types';
import { forge } from './plugin';
import { watchProbe } from './watchProbe';

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, globSync: vi.fn(actual.globSync) };
});

/** How long a poll waits for the index to follow a file written to disk.
 *  Under a loaded machine 5s has run out; the project's test timeout is 20s. */
const FOLLOWS = { timeout: 15_000, interval: 50 };

/** macOS file events for a temp directory can go missing for longer than `FOLLOWS` waits. */
const POLLED = { usePolling: true, interval: 50 };

/**
 * Resolves once `s`'s watcher reports a file added to `dir`. A polling watcher's baseline for a directory is a stat
 * on libuv's threadpool, which every vite server in the process shares, and it can land after the watcher says it
 * is ready: a file added before that stat is in the baseline and is never reported. Any test that writes waits here.
 */
const watching = async (s: ViteDevServer, dir: string) => {
  const added = new Set<string>();
  const seen = (path: string) => {
    if (resolve(path).startsWith(join(dir, 'watch-probe-'))) added.add(path);
  };
  s.watcher.on('add', seen);
  try {
    let probes = 0;
    // `vi.waitFor` rather than `expect.poll`, which a `beforeAll` cannot call.
    await vi.waitFor(
      () => {
        if (added.size === 0) writeFileSync(join(dir, `watch-probe-${probes++}.txt`), '');
        expect(added.size).toBeGreaterThan(0);
      },
      { timeout: FOLLOWS.timeout, interval: 100 },
    );
  } finally {
    s.watcher.off('add', seen);
  }
};

/**
 * No test here needs prebundled dependencies, and `server.close()` resolves while rolldown is still writing them
 * under the root: removing it then fails the run with an unhandled `Failed to write file`, or rmSync with ENOTEMPTY.
 */
const NO_PREBUNDLE = { noDiscovery: true };

const story = (title: string, ...names: string[]) =>
  `export default { title: '${title}' };\n${names.map((n) => `export const ${n} = {};`).join('\n')}\n`;

// The entries import forge's and labkit's published modules, which a temp root cannot resolve.
const stubs: Plugin = {
  name: 'stub-weasel',
  enforce: 'pre',
  resolveId: (id) => (id.startsWith('@weasel-js/') ? `\0stub:${id}.js` : undefined),
  load: (id) =>
    // The side effects, which keep what they are given, stop the bundler from dropping the shell or its options as dead code.
    id.startsWith('\0stub:')
      ? 'export const mountWorkshop = (options) => { globalThis.mounted = options; return { setIndex() {} }; };\nexport const followEdits = () => ({ importers() {}, dependencies() {} });\nexport const mountFrame = (options) => { globalThis.mounted = options; };\n'
      : undefined,
};

/** A virtual module's source as `server` loads it. */
async function loadSource(server: ViteDevServer, name: string): Promise<string> {
  const loaded = await server.pluginContainer.load(`\0virtual:forge/${name}`);
  if (!loaded) throw new Error(`nothing loads virtual:forge/${name}`);
  return typeof loaded === 'string' ? loaded : loaded.code;
}

/** The importers module as the page asks for it. */
const IMPORTERS_URL = '/@id/__x00__virtual:forge/importers.js';

describe('forge vite plugin', () => {
  let root: string;
  let server: ViteDevServer;
  let http: Server;
  let port: number;

  const loadIndex = async () =>
    ((await server.ssrLoadModule('virtual:forge/index.js')) as { default: IndexEntry[] }).default;

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-plugin-')));
    writeFileSync(join(root, 'a.stories.tsx'), story('ui/A', 'Second', 'First'));
    writeFileSync(join(root, 'b.stories.tsx'), story('ui/B', 'Only'));
    server = await createServer({
      root,
      configFile: false,
      plugins: [forge({ stories: ['*.stories.tsx'] })],
      server: { middlewareMode: true, watch: POLLED },
      appType: 'custom',
      optimizeDeps: NO_PREBUNDLE,
      logLevel: 'silent',
    });
    await watching(server, root);
    http = createHttpServer(server.middlewares);
    await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
    port = (http.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise((done) => http?.close(done));
    await server?.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });

  it('indexes every story file, each in source order', async () => {
    expect((await loadIndex()).map((e) => e.id)).toEqual(['ui-a--second', 'ui-a--first', 'ui-b--only']);
  });

  it('writes an importer per story file', async () => {
    const result = await server.transformRequest('virtual:forge/importers.js');
    expect(result?.code).toContain(join(root, 'a.stories.tsx'));
    expect(result?.code).toContain(join(root, 'b.stories.tsx'));
  });

  /** The body forge answered with, or null when the request fell through the whole stack. */
  const request = async (method: string, path: string) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method });
    return res.status === 200 ? res.text() : null;
  };

  const entry = (name: string) => loadSource(server, name);

  it('mounts the frame with its own stylesheet', async () => {
    const code = await entry('frame-entry.js');
    expect(code).toContain('mountFrame({ index, importers, setup });');
    expect(code).toContain(`import '@weasel-js/forge/frame.css';`);
    expect(code).not.toContain('loadNativeModule');
  });

  it('mounts the workshop with a frame url under base and the story globs', async () => {
    const code = await entry('shell-entry.js');
    expect(code).toContain('frameUrl: "/frame.html"');
    expect(code).toContain('stories: ["*.stories.tsx"]');
    expect(code).toContain('captureBase: "/"');
    expect(code).toContain('issuesBase: "/"');
    expect(code).toContain(`import '@weasel-js/labkit/styles.css';`);
    expect(code).toContain(`import '@weasel-js/forge/shell.css';`);
  });

  it('serves the workshop and frame documents', async () => {
    expect(await request('GET', '/')).toContain('/@id/virtual:forge/shell-entry.js');
    expect(await request('GET', '/index.html')).toContain('/@id/virtual:forge/shell-entry.js');
    expect(await request('GET', '/frame.html')).toContain('/@id/virtual:forge/frame-entry.js');
  });

  it('lets every other request fall through', async () => {
    expect(await request('GET', '/other.html')).toBeNull();
    expect(await request('POST', '/')).toBeNull();
  });

  it('re-indexes when a story file is added', async () => {
    writeFileSync(join(root, 'c.stories.tsx'), story('ui/C', 'Third'));
    await expect.poll(async () => (await loadIndex()).length, FOLLOWS).toBe(4);
    expect((await loadIndex()).at(-1)?.id).toBe('ui-c--third');
  });

  it("titles a file whose meta names none the way Storybook does, relative to its glob's directory", async () => {
    mkdirSync(join(root, 'Button'));
    writeFileSync(join(root, 'Button', 'Button.stories.tsx'), 'export default {};\nexport const Primary = {};\n');
    const nested = await createServer({
      root,
      configFile: false,
      plugins: [forge({ stories: ['*/*.stories.tsx'] })],
      server: { middlewareMode: true, ws: false, watch: POLLED },
      appType: 'custom',
      optimizeDeps: NO_PREBUNDLE,
      logLevel: 'silent',
    });
    try {
      const index = ((await nested.ssrLoadModule('virtual:forge/index.js')) as { default: IndexEntry[] }).default;
      expect(index.map((e) => [e.id, e.title])).toEqual([['button--primary', 'Button']]);
    } finally {
      await nested.close();
    }
  });

  it('checks an added file against the globs without re-globbing the tree', async () => {
    vi.mocked(globSync).mockClear();
    writeFileSync(join(root, 'd.other.tsx'), story('ui/E', 'Unmatched'));
    writeFileSync(join(root, 'd.stories.tsx'), story('ui/D', 'Fourth'));
    await expect.poll(async () => (await loadIndex()).map((e) => e.id), FOLLOWS).toContain('ui-d--fourth');
    expect((await loadIndex()).map((e) => e.id)).not.toContain('ui-e--unmatched');
    expect(globSync).not.toHaveBeenCalled();
  });
});

describe('forge vite plugin, served apart from the shared fixture', () => {
  let root: string | undefined;
  let server: ViteDevServer | undefined;
  let http: Server | undefined;

  afterEach(async () => {
    if (http) await new Promise((done) => http?.close(done));
    await server?.close();
    if (root) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    http = undefined;
    server = undefined;
    root = undefined;
  });

  /** `writes: false` for a test that writes nothing once the server is up, so it needs no file events to arrive. `under`
   *  is the vite root, below the directory the files are written in. */
  const start = async (files: Record<string, string>, config: InlineConfig = {}, { writes = true, under = '' } = {}) => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-plugin-')));
    root = dir;
    for (const [name, code] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), code);
    }
    server = await createServer({
      root: join(dir, under),
      configFile: false,
      plugins: [forge({ stories: ['*.stories.tsx'] })],
      server: { middlewareMode: true, watch: POLLED },
      appType: 'custom',
      optimizeDeps: NO_PREBUNDLE,
      logLevel: 'silent',
      ...config,
    });
    if (writes) await watching(server, join(dir, under));
    return { dir, server };
  };

  const indexOf = async (s: ViteDevServer) =>
    ((await s.ssrLoadModule('virtual:forge/index.js')) as { default: IndexEntry[] }).default.map((e) => e.id);

  it('logs and skips a story file that fails to parse at startup, and indexes it once fixed', async () => {
    const errors: string[] = [];
    const customLogger = createLogger('silent');
    customLogger.error = (msg) => {
      errors.push(msg);
    };
    const { dir, server: s } = await start(
      { 'a.stories.tsx': story('ui/A', 'First'), 'bad.stories.tsx': 'export default {' },
      { customLogger },
    );
    expect(await indexOf(s)).toEqual(['ui-a--first']);
    expect(errors.join('\n')).toContain(join(dir, 'bad.stories.tsx'));
    writeFileSync(join(dir, 'bad.stories.tsx'), story('ui/Bad', 'Fixed'));
    await expect.poll(async () => indexOf(s), FOLLOWS).toContain('ui-bad--fixed');
  });

  it('leaves the watch probe to a watchProbe plugin beside it', async () => {
    const probe = vi.fn(async () => true);
    await start(
      { 'a.stories.tsx': story('ui/A', 'First') },
      { plugins: [forge({ stories: ['*.stories.tsx'] }), watchProbe({ probe })], server: { middlewareMode: true, watch: {} } },
      { writes: false },
    );
    await vi.waitFor(() => expect(probe).toHaveBeenCalledTimes(1));
  });

  it('warns once when two story files declare one story id', async () => {
    const warnings: string[] = [];
    const customLogger = createLogger('silent');
    customLogger.warn = (msg) => {
      warnings.push(msg);
    };
    const { server: s } = await start(
      { 'a.stories.tsx': story('ui/Button', 'Primary'), 'b.stories.tsx': story('ui/Button', 'Primary', 'Other') },
      { customLogger },
    );
    await indexOf(s);
    await indexOf(s);
    expect(warnings.filter((w) => w.includes('ui-button--primary'))).toEqual([
      '[forge] story id ui-button--primary is declared by a.stories.tsx, b.stories.tsx; the workshop shows only the first. Rename one of the exports, or retitle one file.',
    ]);
  });

  it("titles a native story by its meta when forge's meta reaches it through a helper module, and re-decides when the helper changes", async () => {
    const forgeEntry = join(import.meta.dirname, '../index.ts');
    const native = (from: string) =>
      `import { meta, story } from '${from}';\nexport default meta({ title: 'ui/Thing' });\nexport const Basic = story({ render: () => null });\n`;
    const { dir, server: s } = await start(
      {
        'forge-helpers.ts': `export { meta, story } from '@weasel-js/forge';\n`,
        'impostor.ts': `export const meta = (spec: object) => spec;\nexport const story = (spec: object) => spec;\n`,
        'thing.stories.tsx': native('./forge-helpers'),
        'other.stories.tsx': native('./impostor').replace('ui/Thing', 'ui/Other'),
      },
      { resolve: { alias: { '@weasel-js/forge': forgeEntry } } },
    );
    expect(await indexOf(s)).toEqual(['other--basic', 'ui-thing--basic']);
    writeFileSync(join(dir, 'forge-helpers.ts'), `export const meta = (spec: object) => spec;\nexport const story = meta;\n`);
    await expect.poll(async () => indexOf(s), FOLLOWS).toEqual(['other--basic', 'thing--basic']);
  });

  it('re-decides a story whose helper module did not exist until after it was indexed', async () => {
    const forgeEntry = join(import.meta.dirname, '../index.ts');
    const { dir, server: s } = await start(
      {
        'thing.stories.tsx': `import { meta, story } from './forge-helpers';\nexport default meta({ title: 'ui/Thing' });\nexport const Basic = story({ render: () => null });\n`,
      },
      { resolve: { alias: { '@weasel-js/forge': forgeEntry } } },
    );
    expect(await indexOf(s)).toEqual(['thing--basic']);
    writeFileSync(join(dir, 'forge-helpers.ts'), `export { meta, story } from '@weasel-js/forge';\n`);
    await expect.poll(async () => indexOf(s), FOLLOWS).toEqual(['ui-thing--basic']);
  });

  it('serves the component graph and the importers from the settled index, though asked before the index', async () => {
    const forgeEntry = join(import.meta.dirname, '../index.ts');
    const { dir, server: s } = await start(
      {
        'A.tsx': `export const A = () => null;\n`,
        'forge-helpers.ts': `export { meta, story } from '@weasel-js/forge';\n`,
        'thing.stories.tsx': `import { meta, story } from './forge-helpers';\nimport { A } from './A';\nexport default meta({ title: 'ui/Thing', component: A });\nexport const Basic = story({});\n`,
        'hidden.stories.tsx': `import { meta, story } from './forge-helpers';\nexport default meta({ title: 'ui/Hidden', excludeStories: ['Basic'] });\nexport const Basic = story({});\n`,
      },
      { resolve: { alias: { '@weasel-js/forge': forgeEntry } } },
    );
    const graph = (await s.ssrLoadModule('virtual:forge/deps.js')) as { default: Record<string, unknown> };
    expect(Object.keys(graph.default)).toEqual(['ui/Thing']);
    const importers = await s.transformRequest('virtual:forge/importers.js');
    expect(importers?.code).not.toContain(join(dir, 'hidden.stories.tsx'));
  });

  it('follows an import to the file that answers it once the file it resolved to is deleted', async () => {
    const { dir, server: s } = await start({
      'A.tsx': `import { B } from './B';\nexport const A = () => <B />;\n`,
      'B.tsx': `export const B = () => null;\n`,
      'B/index.tsx': `export const B = () => null;\n`,
      'a.stories.tsx': `import { A } from './A';\nexport default { title: 'ui/A', component: A };\nexport const One = {};\n`,
      'b.stories.tsx': `import { B } from './B/index';\nexport default { title: 'ui/B', component: B };\nexport const One = {};\n`,
    });
    const graph = async () =>
      ((await s.ssrLoadModule('virtual:forge/deps.js')) as { default: Record<string, { uses: string[] }> }).default;
    expect((await graph())['ui/A']?.uses).toEqual([]);
    rmSync(join(dir, 'B.tsx'));
    await expect.poll(async () => (await graph())['ui/A']?.uses, FOLLOWS).toEqual(['ui/B']);
  });

  it('serves the component graph from source, and pushes it again when a component file changes', async () => {
    const { dir, server: s } = await start({
      'A.tsx': `import { B } from './B';\nexport const A = () => <B />;\n`,
      'B.tsx': `export const B = () => null;\n`,
      'a.stories.tsx': `import { A } from './A';\nexport default { title: 'ui/A', component: A };\nexport const One = {};\n`,
      'b.stories.tsx': `import { B } from './B';\nexport default { title: 'ui/B', component: B };\nexport const One = {};\n`,
    });
    const sent = vi.spyOn(s.ws, 'send');
    const graph = async () =>
      ((await s.ssrLoadModule('virtual:forge/deps.js')) as { default: Record<string, { uses: string[]; usedBy: string[] }> }).default;
    expect(await graph()).toEqual({
      'ui/A': { source: 'A.tsx', uses: ['ui/B'], usedBy: [] },
      'ui/B': { source: 'B.tsx', uses: [], usedBy: ['ui/A'] },
    });
    writeFileSync(join(dir, 'A.tsx'), `export const A = () => null;\n`);
    await expect.poll(async () => (await graph())['ui/A']?.uses, FOLLOWS).toEqual([]);
    expect(sent).toHaveBeenCalledWith(expect.objectContaining({ event: 'forge:deps' }));
  });

  /** Repeats `write` until `holds`: a polling watcher takes its baseline some time after a path is added to it. */
  const writeUntil = (write: (turn: number) => void, holds: () => Promise<void>) => {
    let turn = 0;
    return vi.waitFor(async () => {
      write(turn++);
      await vi.waitFor(holds, { timeout: 2_000, interval: 50 });
    }, FOLLOWS);
  };

  it('follows an edit to a component outside the root that no page has loaded', async () => {
    const { dir, server: s } = await start({
      'lib/A.tsx': `import { B } from './B';\nexport const A = () => <B />;\n`,
      'lib/B.tsx': `export const B = () => null;\n`,
      'app/a.stories.tsx': `import { A } from '../lib/A';\nexport default { title: 'ui/A', component: A };\nexport const One = {};\n`,
      'app/b.stories.tsx': `import { B } from '../lib/B';\nexport default { title: 'ui/B', component: B };\nexport const One = {};\n`,
    }, {}, { under: 'app' });
    const usesOfA = async () =>
      ((await s.ssrLoadModule('virtual:forge/deps.js')) as { default: Record<string, { uses: string[] }> }).default['ui/A']?.uses;
    expect(await usesOfA()).toEqual(['ui/B']);
    await writeUntil(
      (turn) => writeFileSync(join(dir, 'lib/A.tsx'), `export const A = () => null;\n// ${'x'.repeat(turn)}\n`),
      async () => expect(await usesOfA()).toEqual([]),
    );
  });

  it('re-decides a story when a file added outside the root takes over an import it follows', async () => {
    const { dir, server: s } = await start({
      'app/forge.ts': 'export const meta = (spec) => spec;\nexport const story = (spec) => spec;\n',
      'lib/helper/index.ts': 'export const make = () => ({ a: 1 });\n',
      'app/a.stories.tsx': `import { meta, story } from '@weasel-js/forge';\nimport { make } from '../lib/helper';\nexport default meta({ title: 'ui/A' });\nexport const One = story({});\nexport const Made = make();\n`,
    }, { resolve: { alias: { '@weasel-js/forge': './forge.ts' } } }, { under: 'app' });
    expect(await indexOf(s)).toEqual(['ui-a--one']);
    writeFileSync(join(dir, 'lib/helper.ts'), `import { story } from '../app/forge';\nexport const make = () => story({});\n`);
    await expect.poll(() => indexOf(s), FOLLOWS).toEqual(['ui-a--one', 'ui-a--made']);
  });

  // The workshop entry imports forge's and labkit's published modules, which a temp root cannot resolve.
  const served = (): InlineConfig => ({
    plugins: [stubs, forge({ stories: ['*.stories.tsx'] })],
  });

  /** Fetches what an opening workshop page fetches, which is what puts those modules in vite's graph under the page's URLs. */
  const open = async (s: ViteDevServer, ...more: string[]) => {
    const listening = createHttpServer(s.middlewares);
    http = listening;
    await new Promise<void>((done) => listening.listen(0, '127.0.0.1', done));
    const { port } = listening.address() as AddressInfo;
    for (const url of ['/@id/virtual:forge/shell-entry.js', IMPORTERS_URL, ...more]) {
      expect((await fetch(`http://127.0.0.1:${port}${url}`)).status).toBe(200);
    }
  };

  /** Every payload the server pushes to the page from here on, forge's events and vite's updates alike. */
  const pushed = (s: ViteDevServer) => {
    const payloads: HotPayload[] = [];
    const keep = (payload: unknown) => {
      if (typeof payload === 'object' && payload !== null && !payloads.includes(payload as HotPayload)) payloads.push(payload as HotPayload);
    };
    vi.spyOn(s.ws, 'send').mockImplementation(keep);
    vi.spyOn(s.environments.client.hot, 'send').mockImplementation(keep);
    return payloads;
  };
  const storyEvents = (payloads: readonly HotPayload[]) =>
    payloads.flatMap((p) => (p.type === 'custom' && p.event === 'forge:story' ? [(p.data as { file: string }).file] : []));
  /** Where in `payloads` vite tells the workshop entry to take the importers module again; -1 when it has not. */
  const importersUpdate = (payloads: readonly HotPayload[]) =>
    payloads.findIndex((p) => p.type === 'update' && p.updates.some((u) => u.acceptedPath.endsWith('virtual:forge/importers.js')));

  /**
   * Writes `code` to `file` until the server tells the workshop entry to take the importers again. `watching` says
   * the directory's baseline is taken, not the file's own, so one write is not enough on a busy machine.
   */
  const writeUntilPushed = async (payloads: readonly HotPayload[], file: string, code: string) => {
    let writes = 0;
    await expect
      .poll(() => {
        if (importersUpdate(payloads) === -1) writeFileSync(file, `${code}// ${writes++}\n`);
        return importersUpdate(payloads);
      }, { timeout: FOLLOWS.timeout, interval: 500 })
      .not.toBe(-1);
  };

  it('names the story file to reload when it changes, or a module it imports does', async () => {
    const { dir, server: s } = await start(
      {
        'rows.ts': `export const rows = [1];\n`,
        'a.stories.tsx': `import { rows } from './rows';\nexport default { title: 'ui/A' };\nexport const One = { args: { rows } };\n`,
      },
      served(),
    );
    await open(s, '/a.stories.tsx');
    const payloads = pushed(s);
    await writeUntilPushed(payloads, join(dir, 'rows.ts'), `export const rows = [1, 2];\n`);
    const named = payloads.findIndex((p) => p.type === 'custom' && p.event === 'forge:story');
    expect([...new Set(storyEvents(payloads))]).toEqual([join(dir, 'a.stories.tsx')]);
    expect(named).toBeLessThan(importersUpdate(payloads));
    // The story names the update that carries it, and the importers fetched at that update name it back.
    const update = payloads[importersUpdate(payloads)] as HotPayload & { type: 'update' };
    const revision = update.updates.find((u) => u.acceptedPath.endsWith('importers.js'))!.timestamp;
    expect(payloads).toContainEqual(expect.objectContaining({ event: 'forge:story', data: { file: join(dir, 'a.stories.tsx'), revision } }));
    const { port } = http!.address() as AddressInfo;
    const fetched = await (await fetch(`http://127.0.0.1:${port}${IMPORTERS_URL}?t=${revision}`)).text();
    expect(fetched).toContain('export const revision');
    expect(Number(/a\.stories\.tsx\?t=(\d+)/.exec(fetched)?.[1])).toBeGreaterThanOrEqual(revision);

    payloads.length = 0;
    await writeUntilPushed(payloads, join(dir, 'a.stories.tsx'), story('ui/A', 'One'));
    expect([...new Set(storyEvents(payloads))]).toEqual([join(dir, 'a.stories.tsx')]);
  });

  it('hands the open workshop an importer for a story file added while it runs', async () => {
    const { dir, server: s } = await start({ 'a.stories.tsx': story('ui/A', 'First') }, served());
    await open(s);
    const payloads = pushed(s);
    // Written once: a second write would be a change to a file the first scan had already counted, not an add.
    writeFileSync(join(dir, 'b.stories.tsx'), story('ui/B', 'Added'));
    await expect.poll(() => importersUpdate(payloads), FOLLOWS).not.toBe(-1);
    expect((await s.transformRequest('virtual:forge/importers.js'))?.code).toContain(join(dir, 'b.stories.tsx'));
  });

  it('indexes a file added under a glob written with a leading ./', async () => {
    const { dir, server: s } = await start(
      { 'a.stories.tsx': story('ui/A', 'First') },
      { plugins: [forge({ stories: ['./*.stories.tsx'] })] },
    );
    expect(await indexOf(s)).toEqual(['ui-a--first']);
    writeFileSync(join(dir, 'b.stories.tsx'), story('ui/B', 'Added'));
    await expect.poll(async () => indexOf(s), FOLLOWS).toContain('ui-b--added');
  });

  it('serves the workshop at its base with or without the trailing slash', async () => {
    const { server: s } = await start({}, { base: '/x/' });
    const listening = createHttpServer(s.middlewares);
    http = listening;
    await new Promise<void>((done) => listening.listen(0, '127.0.0.1', done));
    const at = (path: string) =>
      fetch(`http://127.0.0.1:${(listening.address() as AddressInfo).port}${path}`).then((r) => (r.status === 200 ? r.text() : null));
    expect(await at('/x')).toContain('virtual:forge/shell-entry.js');
    expect(await at('/x/')).toContain('virtual:forge/shell-entry.js');
    expect(await at('/x/frame.html')).toContain('virtual:forge/frame-entry.js');
  });
});

describe('forge vite plugin, with a config module per realm', () => {
  let root: string;
  let server: ViteDevServer;

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-config-')));
    writeFileSync(join(root, 'a.stories.tsx'), story('ui/A', 'First'));
    writeFileSync(join(root, 'forge.frame.ts'), `export default { parameters: { layout: 'centered' } };\n`);
    writeFileSync(join(root, 'forge.shell.ts'), `export default { title: 'Acme workshop', globals: {} };\n`);
    server = await createServer({
      root,
      configFile: false,
      plugins: [
        forge({ stories: ['*.stories.tsx'], frameConfig: 'forge.frame.ts', shellConfig: 'forge.shell.ts', frameStyles: ['frame.css'] }),
      ],
      server: { middlewareMode: true, watch: POLLED },
      appType: 'custom',
      optimizeDeps: NO_PREBUNDLE,
      logLevel: 'silent',
    });
  });

  afterAll(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  const entry = (name: string) => loadSource(server, name);
  const loadDefault = async (id: string) => ((await server.ssrLoadModule(id)) as { default: unknown }).default;

  it('serves each config module as its own virtual module', async () => {
    expect(await loadDefault('virtual:forge/frame-config.js')).toEqual({ parameters: { layout: 'centered' } });
    expect(await loadDefault('virtual:forge/shell-config.js')).toEqual({ title: 'Acme workshop', globals: {} });
  });

  it('imports the shell config only from the workshop entry, and the frame config from both', async () => {
    const shell = await entry('shell-entry.js');
    const frame = await entry('frame-entry.js');
    expect(shell).toContain('virtual:forge/shell-config.js');
    expect(shell).toContain('virtual:forge/frame-config.js');
    expect(shell).toContain('virtual:forge/importers.js');
    expect(frame).toContain('virtual:forge/frame-config.js');
    expect(frame).not.toContain('shell-config');
  });

  it("titles the served documents with the shell config's title, before any script has run", async () => {
    const http = createHttpServer(server.middlewares);
    await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
    const page = async (path: string) => (await fetch(`http://127.0.0.1:${(http.address() as AddressInfo).port}${path}`)).text();
    onTestFinished(() => new Promise<void>((done) => void http.close(() => done())));
    expect(await page('/')).toContain('<title>Acme workshop</title>');
    expect(await page('/frame.html')).toContain('<title>Acme workshop</title>');
  });

  it('imports a frame stylesheet from the frame entry alone', async () => {
    const sheet = `import ${JSON.stringify(join(root, 'frame.css'))};`;
    expect(await entry('frame-entry.js')).toContain(sheet);
    expect(await entry('shell-entry.js')).not.toContain('frame.css');
  });

  it('accepts a story edit in both entries: the workshop reloads the story, a frame reloads itself', async () => {
    const shell = await entry('shell-entry.js');
    const frame = await entry('frame-entry.js');
    expect(shell).toContain('followEdits(import.meta.hot, workshop)');
    expect(shell).toContain(`import.meta.hot?.accept('virtual:forge/importers.js', (next) => edits.importers(next?.default, next?.revision))`);
    expect(frame).toContain(`import.meta.hot?.accept('virtual:forge/importers.js', () => {})`);
  });

  it('adds the story globs, both config modules and its own entry modules to the dependency scan', () => {
    const entries = server.config.optimizeDeps.entries as string[];
    expect(entries).toEqual(
      expect.arrayContaining(['*.stories.tsx', join(root, 'forge.frame.ts'), join(root, 'forge.shell.ts')]),
    );
    const own = entries.filter((e) => /[/\\](shell|frame)[/\\]index\.(ts|js)$/.test(e));
    expect(own).toHaveLength(2);
    for (const file of own) expect(existsSync(file)).toBe(true);
  });

  it('serves an empty config for a realm with no module', async () => {
    const bare = await createServer({
      root,
      configFile: false,
      plugins: [forge({ stories: ['*.stories.tsx'] })],
      server: { middlewareMode: true, watch: POLLED },
      appType: 'custom',
      optimizeDeps: NO_PREBUNDLE,
      logLevel: 'silent',
    });
    try {
      expect(((await bare.ssrLoadModule('virtual:forge/frame-config.js')) as { default: unknown }).default).toEqual({});
      expect(((await bare.ssrLoadModule('virtual:forge/shell-config.js')) as { default: unknown }).default).toEqual({});
    } finally {
      await bare.close();
    }
  });
});

describe('forge vite plugin, built', () => {
  let root: string | undefined;
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    root = undefined;
  });

  it('writes the workshop and frame documents at the output root, loading bundles under base', async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-build-')));
    root = dir;
    writeFileSync(join(dir, 'a.stories.tsx'), story('ui/A', 'First'));
    const out = join(dir, 'out');
    await build({
      root: dir,
      base: '/x/',
      configFile: false,
      logLevel: 'silent',
      plugins: [stubs, forge({ stories: ['*.stories.tsx'] })],
      build: { outDir: out },
    });
    expect(existsSync(join(out, 'node_modules'))).toBe(false);
    const index = readFileSync(join(out, 'index.html'), 'utf8');
    const frame = readFileSync(join(out, 'frame.html'), 'utf8');
    expect(index).toMatch(/<script type="module"[^>]* src="\/x\/assets\/[^"]+\.js"/);
    expect(frame).toMatch(/<script type="module"[^>]* src="\/x\/assets\/[^"]+\.js"/);
    expect(index).not.toContain('virtual:forge');
    const shell = readFileSync(join(out, index.match(/src="\/x\/([^"]+)"/)![1]!), 'utf8');
    expect(shell).toContain('/x/frame.html');
    // Only the dev server serves captures and issues.
    expect(shell).not.toContain('captureBase');
    expect(shell).not.toContain('issuesBase');
  });

  it('keeps a relative base relative to the documents at the output root', async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'forge-build-')));
    root = dir;
    writeFileSync(join(dir, 'a.stories.tsx'), story('ui/A', 'First'));
    const out = join(dir, 'out');
    await build({
      root: dir,
      base: './',
      configFile: false,
      logLevel: 'silent',
      plugins: [stubs, forge({ stories: ['*.stories.tsx'] })],
      build: { outDir: out },
    });
    const index = readFileSync(join(out, 'index.html'), 'utf8');
    const src = index.match(/<script type="module"[^>]* src="([^"]+)"/)![1]!;
    expect(existsSync(join(out, src))).toBe(true);
  });
});
