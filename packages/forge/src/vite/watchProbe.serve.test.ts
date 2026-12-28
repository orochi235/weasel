// @vitest-environment node
import { spawnSync } from 'node:child_process';
import type * as fs from 'node:fs';
import { mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createLogger, createServer, type Plugin } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forge } from './plugin';
import { fileEventsArrive, watchProbe } from './watchProbe';

/** A volume whose events never come, for the probe's own watch; vite's watcher is outside the mock. */
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof fs>();
  const silent = { on: () => silent, close: () => {} };
  return { ...actual, watch: () => silent };
});

let root: string;
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-probe-serve-')));
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));

describe("a dev server's watch probe", () => {
  const cacheDir = () => join(root, '.cache');
  const probeDirs = (dir = cacheDir()) => readdirSync(dir).filter((name) => name.startsWith('.forge-watch-'));
  const start = (plugins: Plugin[], warnings: string[]) => {
    const customLogger = createLogger('silent');
    customLogger.warn = (msg) => void warnings.push(msg);
    return createServer({
      root,
      cacheDir: cacheDir(),
      configFile: false,
      plugins,
      server: { middlewareMode: true, ws: false, watch: { useFsEvents: false, usePolling: false } },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      customLogger,
    });
  };

  it.each<[string, () => Plugin[]]>([
    ['forge()', () => forge({ stories: ['*.stories.tsx'] })],
    ['watchProbe()', () => [watchProbe()]],
    ['the default probe named', () => [watchProbe({ probe: fileEventsArrive })]],
  ])('ends when its server closes, not at its deadline, with %s', async (_name, plugins) => {
    const warnings: string[] = [];
    // One plugin instance under two servers, as a restart leaves it: the new one opens before the old one closes.
    const shared = plugins();
    const old = await start(shared, warnings);
    const next = await start(shared, warnings);
    expect(probeDirs()).toHaveLength(2);
    await old.close();
    expect(probeDirs()).toHaveLength(1);
    await next.close();
    expect(probeDirs()).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('writes in the root where the cache directory takes no files', async () => {
    writeFileSync(cacheDir(), 'a file, so nothing can be made in it, whoever runs this');
    const warnings: string[] = [];
    const server = await start([watchProbe()], warnings);
    expect(probeDirs(root)).toHaveLength(1);
    await server.close();
    expect([probeDirs(root), warnings]).toEqual([[], []]);
  });
});

it('answers, and cleans up, in a process with nothing else to do', () => {
  const script = join(root, 'probe.mjs');
  const probe = JSON.stringify(pathToFileURL(join(import.meta.dirname, 'watchProbe.ts')).href);
  writeFileSync(
    script,
    `const { fileEventsArrive } = await import(${probe});\nconsole.log(await fileEventsArrive({ waitMs: 300, watch: () => () => {}, in: ${JSON.stringify(root)} }));\n`,
  );
  const { status, stdout, stderr } = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  expect({ status, stdout, stderr: status === 0 ? '' : stderr }).toEqual({ status: 0, stdout: 'false\n', stderr: '' });
  expect(readdirSync(root)).toEqual(['probe.mjs']);
});
