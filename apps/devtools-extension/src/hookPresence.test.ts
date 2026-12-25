import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ExtensionApi } from './browserApi';
import { isProbeRequest, probeRequest } from './envelope';
import { inspectedPresence, watchHookPresence } from './hookPresence';
import { answerProbe } from './tabWeasel';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function page() {
  const nav = new Set<() => void>();
  const state = { hook: false };
  return {
    state,
    navigate: () => { for (const l of [...nav]) l(); },
    opts: {
      probe: async () => state.hook,
      onNavigated: (l: () => void) => { nav.add(l); return () => { nav.delete(l); }; },
      delays: [0, 100, 200],
    },
  };
}

describe('watching for a hook in the inspected page', () => {
  it('reports a hook that is there from the start', async () => {
    const p = page();
    p.state.hook = true;
    const report = vi.fn();
    watchHookPresence(p.opts, report);
    await vi.advanceTimersByTimeAsync(0);
    expect(report.mock.calls).toEqual([[true]]);
  });

  it('reports absence once the checks run out, and the hook when it turns up later', async () => {
    const p = page();
    const report = vi.fn();
    watchHookPresence(p.opts, report);
    await vi.advanceTimersByTimeAsync(300);
    expect(report.mock.calls).toEqual([[false]]);
    p.state.hook = true;
    await vi.advanceTimersByTimeAsync(200);
    expect(report.mock.calls).toEqual([[false], [true]]);
  });

  it('waits out a delay longer than one timer holds before the next check', async () => {
    const p = page();
    const probe = vi.fn(async () => false);
    watchHookPresence({ ...p.opts, probe, delays: [0, 2 ** 31] }, () => {});
    await vi.advanceTimersByTimeAsync(10);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('drops the hook on navigation and looks again', async () => {
    const p = page();
    p.state.hook = true;
    const report = vi.fn();
    watchHookPresence(p.opts, report);
    await vi.advanceTimersByTimeAsync(0);
    p.navigate();
    await vi.advanceTimersByTimeAsync(0);
    expect(report.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('reports absence once across navigations between pages without a hook', async () => {
    const p = page();
    const report = vi.fn();
    watchHookPresence(p.opts, report);
    await vi.advanceTimersByTimeAsync(300);
    p.navigate();
    await vi.advanceTimersByTimeAsync(300);
    p.state.hook = true;
    p.navigate();
    await vi.advanceTimersByTimeAsync(0);
    p.state.hook = false;
    p.navigate();
    await vi.advanceTimersByTimeAsync(300);
    expect(report.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('refuses an empty list of delays, which would probe without pause', () => {
    const p = page();
    const probe = vi.fn(async () => false);
    expect(() => watchHookPresence({ ...p.opts, probe, delays: [] }, () => {})).toThrow(RangeError);
    expect(probe).not.toHaveBeenCalled();
  });

  it('stops looking when stopped', async () => {
    const p = page();
    const report = vi.fn();
    const stop = watchHookPresence(p.opts, report);
    stop();
    p.state.hook = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(report).not.toHaveBeenCalled();
  });
});

describe('a hook that goes without a navigation', () => {
  it('reads as absent once a probe answers that no frame has one', async () => {
    const p = page();
    p.state.hook = true;
    const report = vi.fn();
    watchHookPresence(p.opts, report);
    await vi.advanceTimersByTimeAsync(0);
    // The only weasel iframe is removed; the top page stays.
    p.state.hook = false;
    await vi.advanceTimersByTimeAsync(200);
    expect(report.mock.calls).toEqual([[true], [false]]);
  });

  it('stays present through a probe that could not look', async () => {
    const p = page();
    p.state.hook = true;
    const report = vi.fn();
    let fail = false;
    watchHookPresence({ ...p.opts, probe: () => (fail ? Promise.reject(new Error('restarting')) : p.opts.probe()) }, report);
    await vi.advanceTimersByTimeAsync(0);
    fail = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(report.mock.calls).toEqual([[true]]);
  });
});

describe('stopping a presence watch from its report', () => {
  it.each([
    ['present', true, 0],
    ['absent', false, 300],
  ] as const)('ends it on %s', async (_name, hook, wait) => {
    const p = page();
    p.state.hook = hook;
    const probe = vi.fn(p.opts.probe);
    const stop: () => void = watchHookPresence({ ...p.opts, probe }, () => stop());
    await vi.advanceTimersByTimeAsync(wait);
    const calls = probe.mock.calls.length;
    await vi.advanceTimersByTimeAsync(2000);
    expect(probe).toHaveBeenCalledTimes(calls);
  });

  it('ends it on a navigation’s absent', async () => {
    const p = page();
    p.state.hook = true;
    const probe = vi.fn(p.opts.probe);
    let stop: () => void = () => {};
    stop = watchHookPresence({ ...p.opts, probe }, (present) => { if (!present) stop(); });
    await vi.advanceTimersByTimeAsync(0);
    const calls = probe.mock.calls.length;
    p.navigate();
    await vi.advanceTimersByTimeAsync(2000);
    expect(probe).toHaveBeenCalledTimes(calls);
  });
});

describe('probing the inspected tab', () => {
  /** A devtools page inspecting tab 9 and a background whose `executeScript` answers `frames`, one result per frame. */
  function extension(frames: unknown[]) {
    const executeScript = vi.fn(async () => frames.map((result) => ({ result })));
    const background = { scripting: { executeScript } } as unknown as ExtensionApi;
    const sendMessage = (message: unknown) => new Promise<unknown>((respond) => {
      if (!answerProbe(background, message, respond)) respond(undefined);
    });
    const devtools = {
      runtime: { sendMessage },
      devtools: { inspectedWindow: { tabId: 9 }, network: { onNavigated: { addListener() {}, removeListener() {} } } },
    } as unknown as ExtensionApi;
    return { executeScript, probe: inspectedPresence(devtools).probe };
  }

  it('finds a hook that only an iframe has', async () => {
    const { executeScript, probe } = extension([null, { kitVersion: '1.0.0', roots: 1 }]);
    await expect(probe()).resolves.toBe(true);
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 9, allFrames: true } }));
  });

  it('answers absent when no frame has one', async () => {
    await expect(extension([null, null]).probe()).resolves.toBe(false);
  });

  it('answers nothing either way where it could not script the tab', async () => {
    const background = { scripting: { executeScript: vi.fn(async () => { throw new Error('Cannot access a chrome:// URL'); }) } } as unknown as ExtensionApi;
    const answer = await new Promise<unknown>((respond) => { answerProbe(background, probeRequest(9), respond); });
    expect(answer).toBeNull();
    const devtools = {
      runtime: { sendMessage: async () => answer },
      devtools: { inspectedWindow: { tabId: 9 }, network: { onNavigated: { addListener() {}, removeListener() {} } } },
    } as unknown as ExtensionApi;
    await expect(inspectedPresence(devtools).probe()).rejects.toThrow(/could not probe/);
  });

  it('tells which frames have a hook', async () => {
    const results = [{ frameId: 0, result: null }, { frameId: 7, result: { kitVersion: '1', roots: 0 } }];
    const background = { scripting: { executeScript: vi.fn(async () => results) } } as unknown as ExtensionApi;
    const onHooks = vi.fn();
    await new Promise((respond) => { answerProbe(background, probeRequest(9), respond, onHooks); });
    expect(onHooks).toHaveBeenCalledWith(9, [7]);
  });

  it('leaves other messages to other listeners', () => {
    const respond = vi.fn();
    expect(answerProbe({} as ExtensionApi, { weaselDevtools: 'hello' }, respond)).toBe(false);
    expect(isProbeRequest({ weaselDevtools: 'probe', tabId: 9 })).toBe(true);
    expect(respond).not.toHaveBeenCalled();
  });
});
