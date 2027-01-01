// @vitest-environment node
/** `weaselPrefsCss` loading a schema as the app does: through its plugins, and its packages. */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, type Plugin, type Rolldown } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CommonJsGraph, isCommonJs } from './commonJs';
import { weaselPrefsCss } from './vite';

const BUILD = join(import.meta.dirname, '../../prefs-kernel/src/build.ts');
const SHEET = '\0virtual:weasel-prefs.css';

describe('weaselPrefsCss in an app', () => {
  let root: string;
  let made = 0;

  beforeAll(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'weasel-prefs-app-')));
    writeFileSync(join(root, 'main.js'), `import 'virtual:weasel-prefs.css';\n`);
  });
  afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));

  const write = (files: Record<string, string>) => {
    for (const [file, code] of Object.entries(files)) {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), code);
    }
  };
  /** The config of an app whose schema holds one pref, `gap`, defaulting to `value` after `imports`. */
  const appWith = (imports: string, value: string, plugins: Plugin[] = []) => {
    const file = `prefs${made++}.ts`;
    write({ [file]: `import { pref } from ${JSON.stringify(BUILD)};\n${imports}\nexport const SCHEMA = pref.group('Prefs', { gap: pref.number('Gap', ${value}) });\n` });
    return { root, configFile: false as const, plugins: [...plugins, weaselPrefsCss({ schemas: { [`./${file}`]: 'SCHEMA' } })], logLevel: 'silent' as const };
  };
  type App = ReturnType<typeof appWith>;
  const built = async (app: App): Promise<string> => {
    const { output } = (await build({ ...app, build: { write: false, rolldownOptions: { input: join(root, 'main.js') } } })) as Rolldown.RolldownOutput;
    return String((output.find((asset) => asset.fileName.endsWith('.css')) as Rolldown.OutputAsset).source);
  };
  /** Runs `body` with `load`, which serves the sheet in dev, and `change`, which reports a file saved. */
  const inDev = async (app: App, body: (load: () => Promise<string>, change: (file: string) => Promise<void>) => Promise<void>) => {
    const server = await createServer({ ...app, server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
    const { client } = server.environments;
    try {
      await body(async () => (await client.transformRequest(SHEET))?.code ?? '', async (file) => {
        await client.pluginContainer.watchChange(join(root, file), { event: 'update' });
        client.moduleGraph.invalidateAll();
      });
    } finally {
      await server.close();
    }
  };

  /** A plugin serving `virtual:tokens` from what it was configured with, and turning a `.gap` file into a module. */
  const tokens = () => {
    const calls: string[] = [];
    let gap = 0;
    const plugin: Plugin = {
      name: 'app-tokens',
      configResolved: () => { calls.push('configResolved'); gap = 21; },
      buildStart: () => { calls.push('buildStart'); },
      buildEnd: () => { calls.push('buildEnd'); },
      resolveId: (id) => (id === 'virtual:tokens' ? '\0tokens' : undefined),
      load(id) {
        if (id !== '\0tokens') return undefined;
        this.addWatchFile(join(root, 'tokens.json'));
        return `export const GAP = ${gap};`;
      },
      transform: (code, id) => (id.endsWith('.gap') ? `export const PAD = ${code.trim()};` : undefined),
    };
    return { calls, plugin };
  };
  const TOKENS = `import { GAP } from 'virtual:tokens';\nimport { PAD } from './pad.gap';`;

  it('loads what a schema imports through the app\'s plugins, each configured and started once', async () => {
    write({ 'pad.gap': '300\n', 'tokens.json': '{}' });
    const forBuild = tokens();
    expect(await built(appWith(TOKENS, 'GAP + PAD', [forBuild.plugin]))).toContain('--gap:321');
    expect(forBuild.calls).toEqual(['configResolved', 'buildStart', 'buildEnd']);

    const forDev = tokens();
    let loads = 0;
    const counted: Plugin = { name: 'app-count', load: (id) => { if (id === '\0tokens') loads++; return undefined; } };
    await inDev(appWith(TOKENS, 'GAP + PAD', [counted, forDev.plugin]), async (load, change) => {
      expect(await load()).toContain('--gap: 321;');
      expect(forDev.calls.filter((call) => call === 'configResolved')).toHaveLength(1);
      expect(forDev.calls).not.toContain('buildEnd');
      // A file a plugin watches for the module it makes rewrites the sheet too.
      await change('tokens.json');
      await load();
      expect(loads).toBe(2);
    });
  });

  it('uses client defines, environment flags, and hook context', async () => {
    const plugin: Plugin = {
      name: 'client-gap',
      resolveId: (id) => id === 'virtual:client-gap' ? '\0client-gap' : undefined,
      load(id) {
        return id === '\0client-gap'
          ? `export const gap = ${this.environment.name === 'client' && this.environment.config.consumer === 'client' ? 5 : 50};`
          : undefined;
      },
    };
    const app = appWith("import { gap } from 'virtual:client-gap';", 'import.meta.env.SSR ? 99 : gap + APP_GAP', [plugin]);
    expect(await built({ ...app, ...{ define: { APP_GAP: 1 }, environments: { client: { define: { APP_GAP: 2 } } } } })).toContain('--gap:7');
  });

  it('uses app hooks to load and transform CommonJS dependencies', async () => {
    write({ 'hooked.cjs': "module.exports = require('./hooked-inner.cjs') + STEP;", 'hooked-inner.cjs': 'module.exports = 1;' });
    const plugin: Plugin = {
      name: 'commonjs-gap',
      load: (id) => id.endsWith('/hooked-inner.cjs') ? 'module.exports = STEP;' : undefined,
      transform: (code, id) => id.endsWith('.cjs') ? code.replace('STEP', '4') : undefined,
    };
    expect(await built(appWith("import gap from './hooked.cjs';", 'gap', [plugin]))).toContain('--gap:8');
  });

  it.each([Object.freeze(new Error('frozen plugin failure')), null])('reports the original load failure for %s', async (error) => {
    const plugin: Plugin = {
      name: 'unloadable-gap',
      resolveId: (id) => id === 'virtual:unloadable-gap' ? '\0unloadable-gap' : undefined,
      load(id) {
        if (id === '\0unloadable-gap') throw error;
      },
    };
    await expect(built(appWith("import 'virtual:unloadable-gap';", '1', [plugin])))
      .rejects.toThrow(error instanceof Error ? error.message : 'null');
  });

  it('discards a pending stylesheet when a virtual dependency changes during its load', async () => {
    const dependency = 'gap-watched.txt';
    write({ [dependency]: '3' });
    let loaded = (): void => {};
    let resume = (): void => {};
    const started = new Promise<void>((resolve) => { loaded = resolve; });
    const wait = new Promise<void>((resolve) => { resume = resolve; });
    const plugin: Plugin = {
      name: 'watched-gap',
      resolveId: (id) => id === 'virtual:watched-gap' ? '\0watched-gap' : undefined,
      async load(id) {
        if (id !== '\0watched-gap') return undefined;
        const file = join(root, dependency);
        this.addWatchFile(file);
        const value = readFileSync(file, 'utf8');
        loaded();
        await wait;
        return `export const gap = ${value};`;
      },
    };
    await inDev(appWith("import { gap } from 'virtual:watched-gap';", 'gap', [plugin]), async (load, change) => {
      const pending = load();
      await started;
      try {
        write({ [dependency]: '8' });
        await change(dependency);
      } finally {
        resume();
      }
      expect(await pending).toContain('--gap: 8');
    });
  });

  it('runs a plugin where it applies to the client, and not one of another environment', async () => {
    write({ 'pad.gap': '300\n' });
    const only = (name: string, gap: number): Plugin => ({
      name: `app-${name}`,
      applyToEnvironment: (environment) => environment.name === name,
      resolveId: (id) => (id === 'virtual:gap' ? '\0gap' : undefined),
      load: (id) => (id === '\0gap' ? `export const GAP = ${gap};` : undefined),
    });
    const perClient: Plugin = {
      name: 'app-per-environment',
      applyToEnvironment: (environment) => ({ name: 'made', transform: (code, id) => (id === '\0gap' ? code.replace('7', environment.name === 'client' ? '8' : '9') : undefined) }),
    };
    expect(await built(appWith(`import { GAP } from 'virtual:gap';`, 'GAP', [only('ssr', 5), only('client', 7), perClient]))).toContain('--gap:8');
  });

  it('uses the client plugin instance and keeps refresh guards inert in a TSX schema', async () => {
    const calls: string[] = [];
    const plugin: Plugin = {
      name: 'client-defaults',
      applyToEnvironment(environment) {
        if (environment.name !== 'client') return false;
        calls.push('client');
        return {
          name: 'resolved-client-defaults',
          buildStart: () => { calls.push('start'); },
          buildEnd: () => { calls.push('end'); },
          resolveId: {
            filter: { id: /^virtual:client-gap$/ },
            handler(_id, _importer, options) {
              expect(this.environment.name).toBe('client');
              expect(options.ssr).toBe(false);
              return '\0client-gap';
            },
          },
          load(id, options) {
            if (id !== '\0client-gap') return undefined;
            expect(this.environment.config.consumer).toBe('client');
            expect(options.ssr).toBe(false);
            return 'export const GAP = 17;';
          },
          transform: {
            filter: { id: /refresh-schema\.tsx$/ },
            handler(code) {
              return `${code}\nif (import.meta.hot) throw new Error('the schema runner must not start refresh');`;
            },
          },
        };
      },
    };
    write({ 'refresh-schema.tsx': `/** @jsxRuntime classic */
      import { GAP } from 'virtual:client-gap';
      import { pref } from ${JSON.stringify(BUILD)};
      export const SCHEMA = pref.group('Prefs', { gap: pref.number('Gap', GAP) });
      export const Preview = () => <span />;` });
    const app = {
      root, configFile: false as const, logLevel: 'silent' as const,
      plugins: [plugin, weaselPrefsCss({ schemas: { './refresh-schema.tsx': 'SCHEMA' } })],
    };
    await inDev(app, async (load) => { expect(await load()).toContain('--gap: 17;'); });
    expect(calls).toEqual(['client', 'start', 'end']);
  });

  it.each(['for await (const item of []) {}', 'await using resource = null;'])(
    'recognizes module syntax in an untyped dependency: %s', async (code) => {
      const file = 'node_modules/async-pref/index.js';
      write({ 'node_modules/async-pref/package.json': '{}', [file]: code });
      expect(await isCommonJs(join(root, file), code)).toBe(false);
    },
  );

  it('restores the CommonJS extension table even when schema evaluation throws', () => {
    const file = join(root, 'register-loader.cjs');
    write({ 'register-loader.cjs': "require.extensions['.prefs-test'] = () => {}; throw new Error('broken schema');" });
    const { extensions } = createRequire(file);
    try {
      expect(() => new CommonJsGraph(new Set()).evaluate(file)).toThrow('broken schema');
      expect(Object.hasOwn(extensions, '.prefs-test')).toBe(false);
    } finally {
      Reflect.deleteProperty(extensions, '.prefs-test');
    }
  });

  it('evaluates CommonJS afresh for each sheet, a file it requires and one that threw included', async () => {
    write({ 'defaults.cjs': `exports.GAP = require('./inner.cjs').GAP;`, 'inner.cjs': 'exports.GAP = 1;' });
    await inDev(appWith(`import { GAP } from './defaults.cjs';`, 'GAP'), async (load, change) => {
      expect(await load()).toContain('--gap: 1;');
      write({ 'inner.cjs': 'exports.GAP = 2;' });
      await change('inner.cjs');
      expect(await load()).toContain('--gap: 2;');
      write({ 'defaults.cjs': `exports.GAP = require('./inner.cjs').GAP * 10;` });
      await change('defaults.cjs');
      expect(await load()).toContain('--gap: 20;');
      write({ 'inner.cjs': `throw new Error('broken');` });
      await change('inner.cjs');
      await expect(load()).rejects.toThrow(/broken/);
      write({ 'inner.cjs': 'exports.GAP = 3;' });
      await change('inner.cjs');
      expect(await load()).toContain('--gap: 30;');
    });
  });

  it('gives CommonJS files that require one module the same one', async () => {
    write({
      'shared.cjs': 'exports.values = [];',
      'first.cjs': `require('./shared.cjs').values.push(5);`,
      'second.cjs': `exports.GAP = require('./shared.cjs').values[0];`,
    });
    expect(await built(appWith(`import './first.cjs';\nimport { GAP } from './second.cjs';`, 'GAP'))).toContain('--gap:5');
  });

  it('loads a module package\'s file with no import or export as the app\'s client does', async () => {
    write({
      'node_modules/register/package.json': JSON.stringify({ name: 'register', type: 'module', main: './index.js' }),
      'node_modules/register/index.js': 'globalThis.registeredGap = import.meta.env.MODE === undefined ? 1 : 6;',
      'node_modules/untyped/package.json': JSON.stringify({ name: 'untyped', main: './index.js' }),
      'node_modules/untyped/index.js': 'globalThis.registeredPad = import.meta.env.MODE === undefined ? 1 : 30;',
    });
    expect(await built(appWith(`import 'register';\nimport 'untyped';`, 'globalThis.registeredGap + globalThis.registeredPad'))).toContain('--gap:36');
  });

  it('names the module whose error stopped the sheet, not one the schema caught', async () => {
    write({ 'optional.js': `throw new Error('no theme');` });
    const caught = (from: string) => appWith(`await import('${from}').catch(() => {});\nthrow new Error('no gap');`, '1');
    await expect(built(caught('./optional.js'))).rejects.toThrow(/prefs\d+\.ts threw "no gap"/);
    await expect(built(caught('./missing.js'))).rejects.toThrow(/prefs\d+\.ts threw "no gap"/);
    await expect(built(appWith(`import './optional.js';`, '1'))).rejects.toThrow(/optional\.js threw "no theme"/);
    await expect(built(appWith(`import './missing.js';`, '1'))).rejects.toThrow(/missing\.js/);
  });
});
