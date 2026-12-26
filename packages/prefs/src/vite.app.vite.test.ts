// @vitest-environment node
/** `weaselPrefsCss` loading a schema as the app does. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, createServer, type Rolldown } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  const appWith = (imports: string, value: string) => {
    const file = `prefs${made++}.ts`;
    write({ [file]: `import { pref } from ${JSON.stringify(BUILD)};\n${imports}\nexport const SCHEMA = pref.group('Prefs', { gap: pref.number('Gap', ${value}) });\n` });
    return { root, configFile: false as const, plugins: [weaselPrefsCss({ schemas: { [`./${file}`]: 'SCHEMA' } })], logLevel: 'silent' as const };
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
