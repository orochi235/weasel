// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViteDevServer } from 'vite';
import type { ComponentGraph } from '../story/types';

const builds: ((graph: ComponentGraph) => void)[] = [];

vi.mock('./componentGraph.ts', () => ({
  clientResolver: () => async () => null,
  createComponentGraph: () => ({
    build: () => new Promise<ComponentGraph>((done) => builds.push(done)),
    invalidate: () => false,
    reset: () => {},
  }),
}));
vi.mock('./history.ts', () => ({ createHistoryReader: () => ({ read: async () => ({}) }) }));
vi.mock('./virtualModules.ts', () => ({ invalidateVirtual: () => {} }));

const { createDepsFeed } = await import('./depsFeed');

const graph = (source: string): ComponentGraph => ({ A: { source } }) as unknown as ComponentGraph;
const settle = () => new Promise((done) => setTimeout(done, 0));

describe('createDepsFeed', () => {
  beforeEach(() => {
    builds.length = 0;
  });

  it('drops a rebuild that was running when reset, and rebuilds nothing more until a page asks again', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;

    const served = feed.module(async () => null);
    builds.shift()!(graph('old.tsx'));
    await served;

    feed.redeps(server);
    expect(builds).toHaveLength(1);
    feed.reset();
    builds.shift()!(graph('older.tsx'));
    await settle();
    expect(send).not.toHaveBeenCalled();

    feed.redeps(server);
    expect(builds).toHaveLength(0);
  });

  it('builds deps.js again for the new root when reset lands while it builds', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const served = feed.module(async () => null);
    feed.reset();
    builds.shift()!(graph('old.tsx'));
    await settle();
    builds.shift()!(graph('new.tsx'));
    expect(await served).toContain('new.tsx');
  });

  it('pushes an edit that lands while the first deps.js build runs', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;
    const served = feed.module(async () => null);
    feed.redeps(server);
    builds.shift()!(graph('before.tsx'));
    expect(await served).toContain('before.tsx');
    await settle();
    expect(builds).toHaveLength(1);
    builds.shift()!(graph('after.tsx'));
    await settle();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ event: 'forge:deps', data: graph('after.tsx') }));
  });

  it('runs no rebuild queued before reset, since no page has asked for the new root', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;
    const served = feed.module(async () => null);
    builds.shift()!(graph('old.tsx'));
    await served;

    feed.redeps(server);
    feed.redeps(server);
    feed.reset();
    builds.shift()!(graph('older.tsx'));
    await settle();
    expect(builds).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('pushes an edit landing while a later deps.js is served after the graph it serves', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const events: string[] = [];
    const send = vi.fn((message: { data: ComponentGraph }) => events.push(`pushed ${message.data.A?.source}`));
    const server = { ws: { send } } as unknown as ViteDevServer;
    const first = feed.module(async () => null);
    builds.shift()!(graph('first.tsx'));
    await first;

    const served = feed.module(async () => null);
    feed.redeps(server);
    for (const done of builds.splice(1)) done(graph('new.tsx'));
    await settle();
    builds.shift()!(graph('old.tsx'));
    await served;
    events.push('served');
    await settle();
    for (const done of builds.splice(0)) done(graph('new.tsx'));
    await settle();
    expect(events).toEqual(['served', 'pushed new.tsx']);
  });

  it('holds an edit landing during two overlapping deps.js builds until both are served', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;
    const first = feed.module(async () => null);
    const second = feed.module(async () => null);
    feed.redeps(server);
    builds.shift()!(graph('before.tsx'));
    await first;
    await settle();
    expect(builds).toHaveLength(1);
    builds.shift()!(graph('before.tsx'));
    await second;
    await settle();
    expect(builds).toHaveLength(1);
    builds.shift()!(graph('after.tsx'));
    await settle();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ event: 'forge:deps', data: graph('after.tsx') }));
  });

  it('pushes the newer graph served since a rebuild started, never the older one the rebuild made', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;
    const first = feed.module(async () => null);
    builds.shift()!(graph('first.tsx'));
    await first;

    feed.redeps(server);
    const rebuilding = builds.shift()!;
    const served = feed.module(async () => null);
    builds.shift()!(graph('new.tsx'));
    expect(await served).toContain('new.tsx');
    rebuilding(graph('old.tsx'));
    await settle();
    expect(send.mock.calls.map(([message]) => message.data)).toEqual([graph('new.tsx')]);
  });

  it('pushes a graph put back as it was, when a page was served the one between', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const send = vi.fn();
    const server = { ws: { send } } as unknown as ViteDevServer;
    for (const source of ['first.tsx', 'between.tsx']) {
      const served = feed.module(async () => null);
      builds.shift()!(graph(source));
      await served;
    }
    feed.redeps(server);
    builds.shift()!(graph('first.tsx'));
    await settle();
    expect(send.mock.calls.map(([message]) => message.data)).toEqual([graph('first.tsx')]);
  });

  it('serves a component titled `__proto__` as an entry of the graph', async () => {
    const feed = createDepsFeed({ root: () => '/repo', index: () => [], logError: (err) => { throw err; } });
    const served = feed.module(async () => null);
    builds.shift()!(JSON.parse('{"__proto__": {"source": "proto.tsx"}}') as ComponentGraph);
    const source = (await served).replace(/^export default /, 'return ');
    const value = new Function(source)() as Record<string, unknown>;
    expect(Object.hasOwn(value, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
  });
});
