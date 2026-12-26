// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, defaultClientConditions, type Rolldown, type UserConfig, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { weaselPrefsCss } from './vite';

const BUILD = join(import.meta.dirname, '../../prefs-kernel/src/build.ts');
/** Under a loaded machine the watcher's first scan alone has taken seconds. */
const FOLLOWS = { timeout: 15_000, interval: 250 };

const look = (gap: number) => `export const GAP = ${gap};\n`;

describe('weaselPrefsCss', () => {
  let root: string;
  let server: ViteDevServer;
  const plugins = () => [weaselPrefsCss({ schemas: { './prefs.ts': 'SCHEMA' }, css: { root: '.app' } })];

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-prefs-css-')));
    writeFileSync(join(root, 'look.ts'), look(4));
    writeFileSync(
      join(root, 'prefs.ts'),
      [
        `import { pref } from ${JSON.stringify(BUILD)};`,
        `import { GAP } from './look';`,
        `export const SCHEMA = pref.group('Prefs', {`,
        `  mode: pref.enum('Mode', 'dark', ['dark', 'light']),`,
        `  gap: pref.number('Gap', GAP, { unit: { scale: 1, suffix: 'px' }, scopes: [{ selector: 'mode' }] }),`,
        `});`,
      ].join('\n'),
    );
    writeFileSync(join(root, 'main.js'), `import 'virtual:weasel-prefs.css';\n`);
    server = await createServer({
      root,
      configFile: false,
      plugins: plugins(),
      server: { middlewareMode: true, ws: false },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });
  });

  afterAll(async () => {
    await server?.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    // Closing waits on the same watcher.
  }, FOLLOWS.timeout);

  const sheetUrl = async (): Promise<string> => {
    const main = (await server.transformRequest('/main.js'))?.code ?? '';
    const url = /import\s+["']([^"']*weasel-prefs\.css[^"']*)["']/.exec(main)?.[1];
    expect(url).toBe('/@id/__x00__virtual:weasel-prefs.css');
    // What the dev middleware turns that URL back into before transforming it.
    return url!.replace('/@id/__x00__', '\0');
  };

  it('serves the schema defaults in dev as a style module', async () => {
    const code = (await server.transformRequest(await sheetUrl()))?.code ?? '';
    expect(code).toContain('__vite__updateStyle');
    expect(code).toContain('--gap: 4px;');
    expect(code).toContain(":where(.app[data-mode='light'])");
  });

  it('rewrites the sheet when a module the schema imports changes', async () => {
    const url = await sheetUrl();
    const file = join(root, 'look.ts');
    writeFileSync(file, look(7));
    // Reported here, not left to the OS: delivering the event is chokidar's job, and on a loaded fleet node it
    // went 15 s without one (2026-12-14).
    server.watcher.emit('change', file);
    await expect
      .poll(async () => (await server.transformRequest(url))?.code ?? '', FOLLOWS)
      .toContain('--gap: 7px;');
  });

  it('watches an imported file whose syntax prevents the sheet from loading', async () => {
    const plugin = plugins()[0]!;
    (plugin.configResolved as (config: typeof server.config) => void)(server.config);
    const watched: string[] = [];
    const load = () => (plugin.load as (this: unknown, id: string) => Promise<string>)
      .call({ addWatchFile: (file: string) => watched.push(file) }, '\0virtual:weasel-prefs.css');
    const file = join(root, 'look.ts');
    writeFileSync(file, 'export const GAP = ;');
    try {
      await expect(load()).rejects.toThrow();
      expect(watched).toContain(file);
    } finally {
      writeFileSync(file, look(7));
    }
    expect(await load()).toContain('--gap: 7px;');
  });

  it.each([
    ['saving', 'change', 'export const GAP = ;'],
    ['creating', 'add', undefined],
  ] as const)('reloads the page on %s the helper that failed its first sheet, and only until the sheet loads', async (how, event, broken) => {
    const helper = join(root, `${how}Look.ts`);
    if (broken !== undefined) writeFileSync(helper, broken);
    writeFileSync(join(root, `${how}Prefs.ts`), [
      `import { pref } from ${JSON.stringify(BUILD)};`,
      `import { GAP } from './${how}Look';`,
      `export const SCHEMA = pref.group('Prefs', { gap: pref.number('Gap', GAP) });`,
    ].join('\n'));
    const dev = await createServer({
      root,
      configFile: false,
      plugins: [weaselPrefsCss({ schemas: { [`./${how}Prefs.ts`]: 'SCHEMA' } })],
      server: { middlewareMode: true, ws: false },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });
    try {
      const sheet = '\0virtual:weasel-prefs.css';
      const send = vi.spyOn(dev.environments.client.hot, 'send');
      const reloads = () => (send.mock.calls as unknown as [{ type?: string }][]).filter(([payload]) => payload.type === 'full-reload').length;
      await expect(dev.transformRequest(sheet)).rejects.toThrow();
      writeFileSync(helper, look(8));
      dev.watcher.emit(event, helper);
      await expect.poll(reloads, FOLLOWS).toBeGreaterThan(0);
      expect((await dev.transformRequest(sheet))?.code).toContain('--gap: 8;');

      send.mockClear();
      writeFileSync(helper, look(9));
      dev.watcher.emit('change', helper);
      await expect.poll(() => send.mock.calls.length, FOLLOWS).toBeGreaterThan(0);
      expect(reloads()).toBe(0);
      expect((await dev.transformRequest(sheet))?.code).toContain('--gap: 9;');
    } finally {
      await dev.close();
    }
  });

  it('emits the sheet as a CSS asset in a build', async () => {
    writeFileSync(join(root, 'look.ts'), look(5));
    const out = (await build({
      root,
      configFile: false,
      plugins: plugins(),
      logLevel: 'silent',
      build: { write: false, rolldownOptions: { input: join(root, 'main.js') } },
    })) as Rolldown.RolldownOutput;
    const css = out.output.filter((file) => file.fileName.endsWith('.css'));
    expect(css).toHaveLength(1);
    expect(String((css[0] as Rolldown.OutputAsset).source)).toContain('--gap:5px');
  });

  it('names a module that does not export the schema', async () => {
    const bad = await createServer({
      root,
      configFile: false,
      plugins: [weaselPrefsCss({ schemas: { './prefs.ts': 'NOPE' } })],
      server: { middlewareMode: true, ws: false },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });
    try {
      await expect(bad.transformRequest('\0virtual:weasel-prefs.css')).rejects.toThrow(/prefs\.ts exports no PrefGroup named "NOPE"/);
    } finally {
      await bad.close();
    }
  });

  /** Installs a package called `name` under `root`, holding `files`. */
  const install = (name: string, manifest: object, files: Record<string, string>) => {
    const dir = join(root, 'node_modules', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, ...manifest }));
    for (const [file, code] of Object.entries(files)) writeFileSync(join(dir, file), code);
  };

  /** The sheet a build writes for a schema whose one pref is the `GAP` that `from` exports. */
  const builtGap = async (from: string, resolve: UserConfig['resolve'] = {}): Promise<string> => {
    const file = `${from}Prefs.ts`;
    writeFileSync(join(root, file), [
      `import { pref } from ${JSON.stringify(BUILD)};`,
      `import { GAP } from '${from}';`,
      `export const SCHEMA = pref.group('Prefs', { gap: pref.number('Gap', GAP) });`,
    ].join('\n'));
    const out = (await build({
      root,
      configFile: false,
      plugins: [weaselPrefsCss({ schemas: { [`./${file}`]: 'SCHEMA' } })],
      resolve,
      logLevel: 'silent',
      build: { write: false, rolldownOptions: { input: join(root, 'main.js') } },
    })) as Rolldown.RolldownOutput;
    return String((out.output.find((asset) => asset.fileName.endsWith('.css')) as Rolldown.OutputAsset).source);
  };

  const gap = (value: number) => `export const GAP = ${value};\n`;

  it('imports the schemas under the resolve conditions the app adds', async () => {
    install('gap-source', { type: 'module', exports: { '.': { product: './product.js', default: './default.js' } } }, { 'product.js': gap(11), 'default.js': gap(3) });
    expect(await builtGap('gap-source', { conditions: ['product', ...defaultClientConditions] })).toContain('--gap:11');
  });

  it.each([
    ['browser-first', { browser: './browser.js', node: './node.js', default: './node.js' }],
    ['node-first', { node: './node.js', browser: './browser.js', default: './node.js' }],
  ])('gives the schemas the browser export of a package they import, listed %s', async (name, entry) => {
    install(`${name}-leaf`, { type: 'module', exports: { '.': entry } }, { 'browser.js': gap(12), 'node.js': gap(3) });
    // Reached through a package of its own, whose imports resolve as the app's do too.
    install(name, { type: 'module', exports: './index.js' }, { 'index.js': `export { GAP } from '${name}-leaf';\n` });
    expect(await builtGap(name)).toContain('--gap:12');
  });

  it('loads a CommonJS package a schema imports', async () => {
    install('common-gap', { main: './index.js' }, { 'index.js': `const { GAP } = require('./gap');\nexports.GAP = GAP;\n`, 'gap.js': 'exports.GAP = 14;\n' });
    expect(await builtGap('common-gap')).toContain('--gap:14');
  });

  it('names the schema and the module where a browser export cannot be evaluated in Node', async () => {
    install('window-gap', { type: 'module', exports: { browser: './browser.js', default: './node.js' } }, { 'browser.js': 'export const GAP = window.innerWidth;\n', 'node.js': gap(3) });
    await expect(builtGap('window-gap')).rejects.toThrow(/window-gapPrefs\.ts could not be evaluated.*window-gap\/browser\.js threw "window is not defined"/);
  });

  it('reads the schemas under the mode, env variables, and defines the app is built with', async () => {
    let prod = -1;
    writeFileSync(join(root, '.env.staging'), 'VITE_PAD=13\n');
    writeFileSync(join(root, 'envPrefs.ts'), [
      `import { pref } from ${JSON.stringify(BUILD)};`,
      `const env = import.meta.env;`,
      `export const SCHEMA = pref.group('Prefs', {`,
      `  mode: pref.number('Mode', import.meta.env.MODE === 'staging' ? 21 : 1),`,
      `  pad: pref.number('Pad', Number(env.VITE_PAD ?? 2)),`,
      `  prod: pref.number('Prod', import.meta.env.PROD ? 1 : 0),`,
      `  size: pref.number('Size', APP_SIZE),`,
      `  flag: pref.number('Flag', import.meta.env.APP_FLAG),`,
      `});`,
    ].join('\n'));
    const out = (await build({
      root,
      mode: 'staging',
      configFile: false,
      define: { APP_SIZE: 17, 'import.meta.env.APP_FLAG': 5 },
      plugins: [{
        name: 'same-env-as-app',
        configResolved: (config) => { prod = config.env.PROD ? 1 : 0; },
      }, weaselPrefsCss({ schemas: { './envPrefs.ts': 'SCHEMA' } })],
      logLevel: 'silent',
      build: { write: false, rolldownOptions: { input: join(root, 'main.js') } },
    })) as Rolldown.RolldownOutput;
    const css = String((out.output.find((file) => file.fileName.endsWith('.css')) as Rolldown.OutputAsset).source);
    for (const line of ['--mode:21', '--pad:13', `--prod:${prod}`, '--size:17', '--flag:5']) expect(css).toContain(line);
  });
});
