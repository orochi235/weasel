// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { ViteDevServer } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileEventsArrive, warnWhenWatchIsSilent, watchProbe, type WatchDir } from './watchProbe';
import { createFallbackWatchRecovery, watchRecovery } from './watchRecovery';

/** A directory watch that reports nothing until the test calls `report`. */
function fakeWatch() {
  const state = { dir: '', closed: 0, report: () => {} };
  const watch: WatchDir = (dir, onEvent) => {
    state.dir = dir;
    state.report = onEvent;
    return () => {
      state.closed++;
    };
  };
  return { state, watch };
}

describe('fileEventsArrive', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers true once the watch reports the write, and leaves no watch or directory behind', async () => {
    const { state, watch } = fakeWatch();
    const arrived = fileEventsArrive({ watch, waitMs: 5000 });
    expect(existsSync(join(state.dir, 'probe'))).toBe(true);
    state.report();
    await expect(arrived).resolves.toBe(true);
    expect(state.closed).toBe(1);
    expect(existsSync(state.dir)).toBe(false);
  });

  it('answers false when the wait passes with no report, and leaves no watch or directory behind', async () => {
    const { state, watch } = fakeWatch();
    const arrived = fileEventsArrive({ watch, waitMs: 5000 });
    await vi.advanceTimersByTimeAsync(4999);
    expect(existsSync(state.dir)).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    await expect(arrived).resolves.toBe(false);
    expect(state.closed).toBe(1);
    expect(existsSync(state.dir)).toBe(false);
  });

  it('waits for the report, never answering false at once, when the wait is longer than a timer holds', async () => {
    for (const waitMs of [Infinity, 2 ** 31]) {
      const { state, watch } = fakeWatch();
      let answer: boolean | undefined;
      const arrived = fileEventsArrive({ watch, waitMs }).then((a) => (answer = a));
      await vi.advanceTimersByTimeAsync(10_000);
      expect(answer).toBeUndefined();
      state.report();
      await expect(arrived).resolves.toBe(true);
    }
  });

  it('writes again while it waits, since a watch misses a write made before it has started', async () => {
    const { state, watch } = fakeWatch();
    const arrived = fileEventsArrive({ watch, waitMs: 5000 });
    const first = readFileSync(join(state.dir, 'probe'), 'utf8');
    await vi.advanceTimersByTimeAsync(600);
    expect(readFileSync(join(state.dir, 'probe'), 'utf8')).not.toBe(first);
    state.report();
    await arrived;
  });

  it('ignores a report made before its write, and closes that watch once at the deadline', async () => {
    let closed = 0;
    const watch: WatchDir = (_dir, onEvent) => {
      onEvent();
      return () => {
        closed++;
      };
    };
    const arrived = fileEventsArrive({ watch, waitMs: 5000 });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(arrived).resolves.toBe(false);
    expect(closed).toBe(1);
  });

  it('answers true from a report after its write when the watch also reported as it started', async () => {
    const { state, watch } = fakeWatch();
    const early: WatchDir = (dir, onEvent) => {
      onEvent();
      return watch(dir, onEvent);
    };
    const arrived = fileEventsArrive({ watch: early, waitMs: 5000 });
    expect(existsSync(join(state.dir, 'probe'))).toBe(true);
    state.report();
    await expect(arrived).resolves.toBe(true);
    expect(state.closed).toBe(1);
  });

  it('answers, and removes its directory, when the watch it is handed throws as it stops', async () => {
    let dir = '';
    let report = () => {};
    const watch: WatchDir = (d, onEvent) => {
      dir = d;
      report = onEvent;
      return () => {
        throw new Error('already closed');
      };
    };
    const arrived = fileEventsArrive({ watch, waitMs: 5000 });
    expect(() => report()).not.toThrow();
    await expect(arrived).resolves.toBe(true);
    expect(existsSync(dir)).toBe(false);
  });

  it('rejects a wait that is not a number of milliseconds, leaving no watch or directory behind', async () => {
    for (const waitMs of [Number.NaN, -1]) {
      const { state, watch } = fakeWatch();
      await expect(fileEventsArrive({ watch, waitMs })).rejects.toThrow(RangeError);
      expect(state.dir).toBe('');
    }
  });

  it('answers false when the watch cannot start', async () => {
    const watch: WatchDir = () => {
      throw new Error('EMFILE');
    };
    await expect(fileEventsArrive({ watch, waitMs: 5000 })).resolves.toBe(false);
  });

  it('makes its directory where it is told, on the filesystem it is to test', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'forge-probe-in-'));
    try {
      const { state, watch } = fakeWatch();
      const arrived = fileEventsArrive({ watch, waitMs: 5000, in: parent });
      expect(dirname(state.dir)).toBe(parent);
      state.report();
      await expect(arrived).resolves.toBe(true);
      expect(readdirSync(parent)).toEqual([]);
    } finally {
      rmSync(parent, { recursive: true, force: true });
    }
  });

  it('rejects, rather than throwing, when it cannot make its temp directory', async () => {
    vi.stubEnv('TMPDIR', '/no/such/forge-tmp');
    try {
      const arrived = fileEventsArrive({ watch: fakeWatch().watch, waitMs: 5000 });
      await expect(arrived).rejects.toThrow('ENOENT');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('warnWhenWatchIsSilent', () => {
  const LINUX = { platform: 'linux', env: {}, fseventsLoads: false } as const;
  const warnOn = (server: ViteDevServer, probe: () => Promise<boolean>) => warnWhenWatchIsSilent(server, probe, LINUX);
  const serverWith = (watch: unknown, plugins: { name: string }[] = []) => {
    const warn = vi.fn();
    const server = { config: { server: { watch }, logger: { warn }, plugins } } as unknown as ViteDevServer;
    return { server, warn };
  };

  it('warns that edits will not be served when no file event arrives', async () => {
    const { server, warn } = serverWith(undefined);
    await warnOn(server, async () => false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('usePolling');
  });

  it('claims a five-second wait only for its own probe, not for one it was handed', async () => {
    const { server, warn } = serverWith(undefined);
    await warnOn(server, async () => false);
    expect(warn.mock.calls[0]?.[0]).not.toContain('5 s ago');
    expect(warn.mock.calls[0]?.[0]).toMatch(/^\[watch\] the watch probe found the OS file watcher reporting no changes, so/);
  });

  it('says edits are found by modification time instead when the server recovers missed events', async () => {
    const { server, warn } = serverWith(undefined, [watchRecovery()]);
    await warnOn(server, async () => false);
    expect(warn.mock.calls[0]?.[0]).toContain('modification times');
    expect(warn.mock.calls[0]?.[0]).not.toContain('will not reach the page');
  });

  it('promises no sweep when the recovery plugin checks files only as they are served', async () => {
    const { server, warn } = serverWith(undefined, [watchRecovery({ quietMs: Infinity })]);
    await warnOn(server, async () => false);
    expect(warn.mock.calls[0]?.[0]).toContain('modification times');
    expect(warn.mock.calls[0]?.[0]).not.toContain('within seconds');
  });

  it("describes the copy of the recovery plugin that runs, the config's own ahead of forge's", async () => {
    const { server, warn } = serverWith(undefined, [createFallbackWatchRecovery(), watchRecovery({ quietMs: Infinity })]);
    await warnOn(server, async () => false);
    expect(warn.mock.calls[0]?.[0]).not.toContain('within seconds');
  });

  it('warns that it could not check, rather than rejecting, when the probe fails', async () => {
    const { server, warn } = serverWith(undefined);
    await warnOn(server, async () => {
      throw new Error('ENOSPC');
    });
    expect(warn.mock.calls).toEqual([['[watch] could not check whether the OS file watcher reports changes: ENOSPC']]);
  });

  it('says nothing when the event arrives', async () => {
    const { server, warn } = serverWith(undefined);
    await warnOn(server, async () => true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('probes a server once however many times it is asked', async () => {
    const { server, warn } = serverWith(undefined);
    const probe = vi.fn(async () => false);
    await Promise.all([warnOn(server, probe), warnOn(server, probe)]);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not probe a server that polls or does not watch', async () => {
    const probe = vi.fn(async () => false);
    for (const watch of [null, { usePolling: true }]) {
      const { server, warn } = serverWith(watch);
      await warnOn(server, probe);
      expect(warn).not.toHaveBeenCalled();
    }
    expect(probe).not.toHaveBeenCalled();
  });

  it('does not probe a server whose watcher polls because the environment or a missing fsevents says so', async () => {
    const probe = vi.fn(async () => false);
    const { server } = serverWith(undefined);
    await warnWhenWatchIsSilent(server, probe, { ...LINUX, env: { CHOKIDAR_USEPOLLING: 'true' } });
    await warnWhenWatchIsSilent(serverWith(undefined).server, probe, { platform: 'darwin', env: {}, fseventsLoads: false });
    expect(probe).not.toHaveBeenCalled();
  });
});

describe('watchProbe', () => {
  it('is a serve-only plugin that warns from any dev server getting no file events', async () => {
    const warn = vi.fn();
    const server = { config: { server: { watch: undefined }, logger: { warn }, plugins: [] } } as unknown as ViteDevServer;
    const plugin = watchProbe({ probe: async () => false });
    expect(plugin.apply).toBe('serve');
    (plugin.configureServer as (server: ViteDevServer) => void)(server);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(warn.mock.calls[0]?.[0]).not.toContain('forge');
  });
});
