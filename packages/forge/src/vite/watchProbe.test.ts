// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { ViteDevServer, WatchOptions } from 'vite';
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
    const early: WatchDir = (dir, onEvent, onFail) => {
      onEvent();
      return watch(dir, onEvent, onFail);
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

  it('stops watching, removes its directory, and rejects with the reason once its signal aborts', async () => {
    const { state, watch } = fakeWatch();
    const closing = new AbortController();
    const arrived = fileEventsArrive({ watch, waitMs: Infinity, signal: closing.signal });
    expect(existsSync(state.dir)).toBe(true);
    closing.abort(new Error('closed'));
    await expect(arrived).rejects.toThrow('closed');
    expect(state.closed).toBe(1);
    expect(existsSync(state.dir)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts nothing when its signal has already aborted', async () => {
    const { state, watch } = fakeWatch();
    await expect(fileEventsArrive({ watch, signal: AbortSignal.abort(new Error('closed')) })).rejects.toThrow('closed');
    expect(state.dir).toBe('');
  });

  it('answers false when the watch cannot start', async () => {
    const watch: WatchDir = () => {
      throw new Error('EMFILE');
    };
    await expect(fileEventsArrive({ watch, waitMs: 5000 })).resolves.toBe(false);
  });

  it('answers false once its watch fails, as it starts or after, however long the wait', async () => {
    for (const early of [true, false]) {
      let closed = 0;
      let fail = () => {};
      const watch: WatchDir = (_dir, _onEvent, onFail) => {
        fail = onFail;
        if (early) onFail();
        return () => {
          closed++;
        };
      };
      const arrived = fileEventsArrive({ watch, waitMs: Infinity });
      fail();
      await expect(arrived).resolves.toBe(false);
      expect(closed).toBe(1);
      expect(vi.getTimerCount()).toBe(0);
    }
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
  /** The signal of a server that never closes. */
  const open = new AbortController().signal;
  const serverWith = (watch: unknown, plugins: { name: string }[] = [], options: WatchOptions = {}) => {
    const warn = vi.fn();
    const server = { config: { server: { watch }, logger: { warn }, plugins }, watcher: { options } } as unknown as ViteDevServer;
    return { server, warn };
  };

  it('warns that edits will not be served when no file event arrives', async () => {
    const { server, warn } = serverWith(undefined);
    await warnWhenWatchIsSilent(server, open, async () => false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('usePolling');
  });

  it('claims a five-second wait only for its own probe, not for one it was handed', async () => {
    const { server, warn } = serverWith(undefined);
    await warnWhenWatchIsSilent(server, open, async () => false);
    expect(warn.mock.calls[0]?.[0]).not.toContain('5 s ago');
    expect(warn.mock.calls[0]?.[0]).toMatch(/^\[watch\] the watch probe found the OS file watcher reporting no changes, so/);
  });

  it('says edits are found by modification time instead when the server recovers missed events', async () => {
    const { server, warn } = serverWith(undefined, [watchRecovery()]);
    await warnWhenWatchIsSilent(server, open, async () => false);
    expect(warn.mock.calls[0]?.[0]).toContain('modification times');
    expect(warn.mock.calls[0]?.[0]).not.toContain('will not reach the page');
  });

  it('promises no sweep when the recovery plugin checks files only as they are served', async () => {
    const { server, warn } = serverWith(undefined, [watchRecovery({ quietMs: Infinity })]);
    await warnWhenWatchIsSilent(server, open, async () => false);
    expect(warn.mock.calls[0]?.[0]).toContain('modification times');
    expect(warn.mock.calls[0]?.[0]).not.toContain('within seconds');
  });

  it("describes the copy of the recovery plugin that runs, the config's own ahead of forge's", async () => {
    const { server, warn } = serverWith(undefined, [createFallbackWatchRecovery(), watchRecovery({ quietMs: Infinity })]);
    await warnWhenWatchIsSilent(server, open, async () => false);
    expect(warn.mock.calls[0]?.[0]).not.toContain('within seconds');
  });

  it('warns that it could not check, rather than rejecting, when the probe fails', async () => {
    const { server, warn } = serverWith(undefined);
    await warnWhenWatchIsSilent(server, open, async () => {
      throw new Error('ENOSPC');
    });
    expect(warn.mock.calls).toEqual([['[watch] could not check whether the OS file watcher reports changes: ENOSPC']]);
  });

  it('hands the probe a signal, and says nothing of what it answers or throws once that aborts', async () => {
    for (const end of [async () => false, async () => Promise.reject(new Error('late'))]) {
      const { server, warn } = serverWith(undefined);
      const closing = new AbortController();
      let handed: AbortSignal | undefined;
      await warnWhenWatchIsSilent(server, closing.signal, ({ signal }) => {
        handed = signal;
        closing.abort();
        return end();
      });
      expect(handed?.aborted).toBe(true);
      expect(warn).not.toHaveBeenCalled();
    }
  });

  it('says nothing when the event arrives', async () => {
    const { server, warn } = serverWith(undefined);
    await warnWhenWatchIsSilent(server, open, async () => true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('probes a server once however many times it is asked', async () => {
    const { server, warn } = serverWith(undefined);
    const probe = vi.fn(async () => false);
    await Promise.all([warnWhenWatchIsSilent(server, open, probe), warnWhenWatchIsSilent(server, open, probe)]);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not probe a server that does not watch, or whose watcher settled on polling', async () => {
    const probe = vi.fn(async () => false);
    await warnWhenWatchIsSilent(serverWith(null).server, open, probe);
    await warnWhenWatchIsSilent(serverWith(undefined, [], { usePolling: true, useFsEvents: false }).server, open, probe);
    expect(probe).not.toHaveBeenCalled();
  });

  it('probes a server on FSEvents, which ignores the polling its environment asks for', async () => {
    const probe = vi.fn(async () => true);
    await warnWhenWatchIsSilent(serverWith(undefined, [], { usePolling: true, useFsEvents: true }).server, open, probe);
    expect(probe).toHaveBeenCalledTimes(1);
  });
});

describe('watchProbe', () => {
  it('is a serve-only plugin that warns from any dev server getting no file events', async () => {
    const warn = vi.fn();
    const server = { config: { server: { watch: undefined }, logger: { warn }, plugins: [] }, watcher: { options: {} }, environments: {} } as unknown as ViteDevServer;
    const plugin = watchProbe({ probe: async () => false });
    expect(plugin.apply).toBe('serve');
    (plugin.configureServer as (server: ViteDevServer) => void)(server);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    expect(warn.mock.calls[0]?.[0]).not.toContain('forge');
  });
});
