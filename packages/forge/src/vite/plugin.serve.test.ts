// @vitest-environment node
import { EventEmitter } from 'node:events';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CaptureEndpoint } from './capture/endpoint';
import { forge } from './plugin';
import { WATCH_PROBE } from './watchProbe';

const endpoints: (CaptureEndpoint & { close: ReturnType<typeof vi.fn> })[] = [];

vi.mock('./servePages.ts', () => ({
  servePages: () => {
    const endpoint = { revise: vi.fn(), close: vi.fn(async () => {}) };
    endpoints.push(endpoint);
    return endpoint;
  },
}));
vi.mock('./issues/endpoint.ts', () => ({ serveIssues: () => {} }));

const redeps = vi.hoisted(() => vi.fn());
vi.mock('./depsFeed.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./depsFeed')>();
  return { createDepsFeed: (...args: Parameters<typeof actual.createDepsFeed>) => ({ ...actual.createDepsFeed(...args), redeps }) };
});

type Hook = (this: unknown, ...args: unknown[]) => unknown;
const hook = (h: unknown) => (typeof h === 'function' ? h : (h as { handler: unknown }).handler) as Hook;

const roots: string[] = [];
afterEach(() => {
  endpoints.length = 0;
  redeps.mockClear();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** forge's own plugin, its config resolved under a fresh root, and a way to hand it a server. */
function drive(stories: string[]) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-serve-')));
  roots.push(root);
  const plugin = forge({ stories, propControls: false, api: false }).find((p) => p.name === 'weaselforge') as Plugin;
  const plugins = [plugin, { name: WATCH_PROBE }];
  hook(plugin.configResolved).call(undefined, { root, base: '/', logger: { warn() {}, error() {} }, plugins });
  const serve = () => {
    const add = vi.fn();
    hook(plugin.configureServer).call(undefined, { watcher: { add, on() {} }, config: { root, plugins } });
    return add;
  };
  return { root, plugin, serve };
}

describe('forge serving', () => {
  it("watches each story glob's directory outside the root, so a story added there is reported", () => {
    const { root, serve } = drive(['../../packages/*/src/**/*.stories.tsx', './src/**/*.stories.tsx', '../lab/One.stories.tsx']);
    expect(serve().mock.calls[0]?.[0]).toEqual([join(root, '../../packages'), join(root, '../lab')]);
  });

  it("closes the capture endpoint of the server closing, not the one a restart has just opened", async () => {
    const { plugin, serve } = drive([]);
    serve();
    serve();
    await hook(plugin.closeServer).call(undefined);
    expect(endpoints.map((e) => e.close.mock.calls.length)).toEqual([1, 0]);
    await hook(plugin.closeServer).call(undefined);
    expect(endpoints.map((e) => e.close.mock.calls.length)).toEqual([1, 1]);
  });

  it('pushes the dependency graph after a story is added, though reloading the importers fails', async () => {
    const { root, plugin } = drive(['*.stories.tsx']);
    const watcher = Object.assign(new EventEmitter(), { add: vi.fn() });
    const errors: string[] = [];
    const moduleGraph = { getModuleById: () => ({}), invalidateModule: vi.fn() };
    const client = { moduleGraph, reloadModule: vi.fn(async () => Promise.reject(new Error('reload failed'))) };
    const server = { watcher, config: { root, plugins: [{ name: WATCH_PROBE }], logger: { error: (m: string) => errors.push(m) } }, environments: { client }, ws: { send: vi.fn() } };
    hook(plugin.configResolved).call(undefined, { root, base: '/', logger: server.config.logger, plugins: [{ name: WATCH_PROBE }] });
    hook(plugin.configureServer).call(undefined, server);
    const file = join(root, 'b.stories.tsx');
    writeFileSync(file, `export default { title: 'ui/B' };\nexport const One = {};\n`);
    watcher.emit('add', file);
    await vi.waitFor(() => expect(redeps).toHaveBeenCalled());
    expect(client.reloadModule).toHaveBeenCalled();
    expect(errors).toEqual([expect.stringContaining('reload failed')]);
  });
});
