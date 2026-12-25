import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionApi } from '../browserApi';
import type { TabWeasel } from '../tabWeasel';
import { BADGE_DELAYS, watchBadges } from './badge';

const weasel = (roots: number): TabWeasel => ({ kitVersions: ['1.0.0'], roots, frames: 1 });

type Listener = (tabId: number, info: { status?: string }) => void;

function fakeApi() {
  let listener: Listener | undefined;
  let installed: (() => void) | undefined;
  let removed: ((tabId: number) => void) | undefined;
  const setBadgeText = vi.fn();
  const api = {
    runtime: { onInstalled: { addListener: (l: () => void) => { installed = l; }, removeListener: () => {} } },
    tabs: {
      onUpdated: { addListener: (l: Listener) => { listener = l; }, removeListener: () => {} },
      onRemoved: { addListener: (l: (tabId: number) => void) => { removed = l; }, removeListener: () => {} },
      query: async () => [{ id: 1 }, {}, { id: 2 }],
    },
    action: { setBadgeText },
  } as unknown as ExtensionApi;
  return {
    api, setBadgeText,
    update: (tabId: number, status: string) => listener!(tabId, { status }),
    install: () => installed!(),
    remove: (tabId: number) => removed!(tabId),
  };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('watchBadges', () => {
  it('clears a tab’s badge as it starts loading', () => {
    const { api, setBadgeText, update } = fakeApi();
    watchBadges(api, vi.fn());
    update(3, 'loading');
    expect(setBadgeText).toHaveBeenCalledWith({ tabId: 3, text: '' });
  });

  it('probes a loaded tab once per delay, for a hook installed after load', () => {
    const { api, update } = fakeApi();
    const refresh = vi.fn();
    watchBadges(api, refresh);
    update(3, 'complete');
    vi.advanceTimersByTime(BADGE_DELAYS.at(-1)!);
    expect(refresh).toHaveBeenCalledTimes(BADGE_DELAYS.length);
    expect(refresh).toHaveBeenCalledWith(3, expect.any(Function));
  });

  it('probes every open tab when installed, since those tabs loaded before it listened', async () => {
    const { api, install } = fakeApi();
    const refresh = vi.fn();
    watchBadges(api, refresh);
    install();
    await vi.waitFor(() => expect(refresh.mock.calls.map(([id]) => id)).toEqual([1, 2]));
  });

  it('leaves the badge to the newest probe of a tab, and to none from before it navigated', () => {
    const { api, update } = fakeApi();
    const refresh = vi.fn();
    watchBadges(api, refresh);
    update(3, 'complete');
    vi.advanceTimersByTime(BADGE_DELAYS[1]!);
    const [first, second] = refresh.mock.calls.map(([, current]) => current as () => boolean);
    expect(first!()).toBe(false);
    expect(second!()).toBe(true);
    update(3, 'loading');
    expect(second!()).toBe(false);
  });

  it('cancels the probes of a tab closed before they ran, and leaves the badge of one closed mid-probe', () => {
    const { api, update, remove } = fakeApi();
    const refresh = vi.fn();
    watchBadges(api, refresh);
    update(3, 'complete');
    vi.advanceTimersByTime(0);
    const [current] = refresh.mock.calls.map(([, c]) => c as () => boolean);
    remove(3);
    vi.advanceTimersByTime(BADGE_DELAYS.at(-1)!);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(current!()).toBe(false);
  });

  it('gates a probe asked for from outside with the tab’s own, so whichever started last writes the badge', async () => {
    const { api, update } = fakeApi();
    const currents: (() => boolean)[] = [];
    const badges = watchBadges(api, async (_tabId, current) => {
      currents.push(current);
      return null;
    });
    await badges.probe(4);
    update(4, 'complete');
    vi.advanceTimersByTime(0);
    expect(currents.map((c) => c())).toEqual([false, true]);
    await badges.probe(4);
    expect(currents.map((c) => c())).toEqual([false, false, true]);
  });

  it('answers an overtaken probe with the probe that overtook it', async () => {
    const { api } = fakeApi();
    const answers: ((tab: TabWeasel | null) => void)[] = [];
    const badges = watchBadges(api, () => new Promise((resolve) => { answers.push(resolve); }));
    const first = badges.probe(4);
    const second = badges.probe(4);
    answers[0]!(weasel(2));
    answers[1]!(null);
    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBeNull();
  });

  it('probes the new page for a probe a navigation dropped', async () => {
    const { api, update } = fakeApi();
    const answers: ((tab: TabWeasel | null) => void)[] = [];
    const badges = watchBadges(api, () => new Promise((resolve) => { answers.push(resolve); }));
    const asked = badges.probe(4);
    update(4, 'loading');
    answers[0]!(weasel(2));
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]!(null);
    await expect(asked).resolves.toBeNull();
  });

  it('answers null for a tab that closed while it was probed', async () => {
    const { api, remove } = fakeApi();
    const answers: ((tab: TabWeasel | null) => void)[] = [];
    const badges = watchBadges(api, () => new Promise((resolve) => { answers.push(resolve); }));
    const asked = badges.probe(4);
    remove(4);
    answers[0]!(weasel(2));
    await expect(asked).resolves.toBeNull();
  });
});
