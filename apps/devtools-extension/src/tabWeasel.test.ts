import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionApi } from './browserApi';
import { badgeText, probeFrame, probeTab, readTab, refreshBadge, summarize } from './tabWeasel';

const w = window as { __weaselDevtools__?: unknown };

afterEach(() => {
  delete w.__weaselDevtools__;
});

describe('probeFrame', () => {
  it('reads the hook’s version and root count', () => {
    w.__weaselDevtools__ = { kitVersion: '1.11.0', roots: () => [{}, {}] };
    expect(probeFrame()).toEqual({ kitVersion: '1.11.0', roots: 2 });
  });

  it('answers null without a hook', () => {
    expect(probeFrame()).toBeNull();
  });

  it('counts no canvases for a hook whose roots() is not a list, or throws', () => {
    w.__weaselDevtools__ = { kitVersion: '1.0.0', roots: () => new Map([[1, {}]]) };
    expect(probeFrame()).toEqual({ kitVersion: '1.0.0', roots: 0 });
    w.__weaselDevtools__ = { kitVersion: '1.0.0', roots: () => { throw new Error('broken'); } };
    expect(probeFrame()).toEqual({ kitVersion: '1.0.0', roots: 0 });
  });

  it('reads no version from a hook whose version throws when read', () => {
    w.__weaselDevtools__ = { get kitVersion() { throw new Error('broken'); }, roots: () => [{}] };
    expect(probeFrame()).toEqual({ kitVersion: '', roots: 1 });
    w.__weaselDevtools__ = { kitVersion: { toString() { throw new Error('broken'); } }, roots: () => [{}] };
    expect(probeFrame()).toEqual({ kitVersion: '', roots: 1 });
  });

  it('closes over nothing, since only its source reaches the page', () => {
    w.__weaselDevtools__ = { kitVersion: '2.0.0', roots: () => [] };
    const detached = new Function(`return (${probeFrame.toString()})()`) as () => unknown;
    expect(detached()).toEqual({ kitVersion: '2.0.0', roots: 0 });
  });
});

describe('summarize', () => {
  it('adds up the frames that have a hook', () => {
    expect(summarize([null, { kitVersion: '1.0.0', roots: 1 }, undefined, { kitVersion: '1.0.0', roots: 2 }]))
      .toEqual({ kitVersions: ['1.0.0'], roots: 3, frames: 2 });
  });

  it('keeps every version the frames report, once each', () => {
    expect(summarize([
      { kitVersion: '', roots: 1 }, { kitVersion: '1.4.0', roots: 1 }, { kitVersion: '1.2.0', roots: 1 }, { kitVersion: '1.4.0', roots: 0 },
    ])).toEqual({ kitVersions: ['1.4.0', '1.2.0'], roots: 3, frames: 4 });
  });

  it('answers null when no frame has one', () => {
    expect(summarize([null, undefined])).toBeNull();
  });

  it('skips a frame whose count is not one', () => {
    expect(summarize([{ kitVersion: '1.0.0', roots: undefined }, { kitVersion: '1.0.0', roots: 2 }]))
      .toEqual({ kitVersions: ['1.0.0'], roots: 2, frames: 1 });
  });
});

describe('badgeText', () => {
  it('counts canvases, marks a hook with none, and is empty without weasel', () => {
    expect(badgeText({ kitVersions: [], roots: 3, frames: 1 })).toBe('3');
    expect(badgeText({ kitVersions: [], roots: 0, frames: 1 })).toBe('•');
    expect(badgeText(null)).toBe('');
  });
});

function fakeApi(executeScript: () => Promise<{ result?: unknown }[]>) {
  const setBadgeText = vi.fn();
  const api = { scripting: { executeScript }, action: { setBadgeText } } as unknown as ExtensionApi;
  return { api, setBadgeText };
}

describe('probeTab', () => {
  it('reads every frame in the page’s own world', async () => {
    const executeScript = vi.fn(async () => [{ result: { kitVersion: '1.0.0', roots: 1 } }]);
    const { api } = fakeApi(executeScript);
    await expect(probeTab(api, 7)).resolves.toEqual({ kitVersions: ['1.0.0'], roots: 1, frames: 1 });
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({
      target: { tabId: 7, allFrames: true }, world: 'MAIN', func: probeFrame,
    }));
  });

  it('answers null on a page no extension may script', async () => {
    const { api } = fakeApi(() => Promise.reject(new Error('Cannot access a chrome:// URL')));
    await expect(probeTab(api, 7)).resolves.toBeNull();
  });
});

describe('probeTab, frame by frame', () => {
  it('reads the frames it may script when the browser refuses another', async () => {
    const executeScript = vi.fn(async ({ target }: { target: { frameIds?: number[] } }) => {
      if (target.frameIds?.[0] === 3) throw new Error('Cannot access contents of the page');
      return [{ result: target.frameIds?.[0] === 5 ? { kitVersion: '1.0.0', roots: 2 } : null }];
    });
    const api = {
      scripting: { executeScript }, webNavigation: { getAllFrames: async () => [{ frameId: 0 }, { frameId: 3 }, { frameId: 5 }] },
    } as unknown as ExtensionApi;
    await expect(readTab(api, 7)).resolves.toEqual({ tab: { kitVersions: ['1.0.0'], roots: 2, frames: 1 }, hooked: [5] });
    expect(executeScript).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 7, frameIds: [3] }, world: 'MAIN' }));
  });

  it('answers null when it may script no frame', async () => {
    const api = {
      scripting: { executeScript: async () => { throw new Error('Cannot access a chrome:// URL'); } },
      webNavigation: { getAllFrames: async () => [{ frameId: 0 }] },
    } as unknown as ExtensionApi;
    await expect(probeTab(api, 7)).resolves.toBeNull();
  });
});

describe('refreshBadge', () => {
  it('puts the probe’s answer on that tab’s badge', async () => {
    const { api, setBadgeText } = fakeApi(async () => [{ result: { kitVersion: '1.0.0', roots: 2 } }]);
    await refreshBadge(api, 4);
    expect(setBadgeText).toHaveBeenCalledWith({ tabId: 4, text: '2' });
  });

  it('leaves the badge alone when a later probe has overtaken it', async () => {
    const { api, setBadgeText } = fakeApi(async () => [{ result: { kitVersion: '1.0.0', roots: 2 } }]);
    // What the stale probe read is for its caller to gate: the background's per-tab probe answers with the probe
    // that overtook it.
    await refreshBadge(api, 4, () => false);
    expect(setBadgeText).not.toHaveBeenCalled();
  });

  it('settles when the tab closed while it was probed', async () => {
    const { api, setBadgeText } = fakeApi(async () => [{ result: { kitVersion: '1.0.0', roots: 2 } }]);
    setBadgeText.mockRejectedValue(new Error('No tab with id: 4'));
    await expect(refreshBadge(api, 4)).resolves.toMatchObject({ roots: 2 });
  });
});
