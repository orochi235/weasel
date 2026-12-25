/**
 * Keeps each tab's toolbar badge on what weasel it runs. An app installs its hook when its first
 * canvas mounts, which can be after load, so a loaded page is probed again a little later; the
 * popup asks for one more whenever it opens. Tabs already open when the extension installs or reloads
 * get no update, so each is probed then.
 */
import { createLatest, type Latest } from '@weasel-js/registry';
import type { ExtensionApi } from '../browserApi';
import { refreshBadge, type TabWeasel } from '../tabWeasel';

export const BADGE_DELAYS = [0, 1000, 3000] as const;

type Refresh = (tabId: number, current: () => boolean) => Promise<TabWeasel | null>;

export interface Badges {
  /** Probe a tab now, as one more of its probes, and answer what its badge shows once the probe lands: a probe a later
   *  one overtakes answers with that one's result, one a navigation drops probes the new page, and a closed tab
   *  answers null. */
  probe(tabId: number): Promise<TabWeasel | null>;
}

/** A tab's probes: the newest started, and the navigations and closing that overtake them. */
interface TabProbes {
  latest: Latest;
  navigations: number;
  closed: boolean;
  /** The newest probe's answer. */
  newest: Promise<TabWeasel | null> | null;
}

export function watchBadges(api: ExtensionApi, refresh: Refresh = (tabId, current) => refreshBadge(api, tabId, current)): Badges {
  // Per tab, so a probe that answers after a later one, or after the tab navigated, leaves the badge alone.
  const probes = new Map<number, TabProbes>();
  // Per tab, so a closed tab's pending probes are cancelled rather than re-adding it to `probes`.
  const pending = new Map<number, Set<ReturnType<typeof setTimeout>>>();
  const probe = (tabId: number): Promise<TabWeasel | null> => {
    let t = probes.get(tabId);
    if (!t) probes.set(tabId, (t = { latest: createLatest(), navigations: 0, closed: false, newest: null }));
    const tp = t;
    const mine = tp.latest.take();
    const navigations = tp.navigations;
    const current = (): boolean => !tp.closed && mine() && tp.navigations === navigations;
    const answer = Promise.resolve(refresh(tabId, current)).then((tab): TabWeasel | null | Promise<TabWeasel | null> => {
      if (current()) return tab;
      if (tp.closed) return null;
      // A later probe took over: what it shows is the answer.
      if (!mine()) return tp.newest;
      // The page this probe read has gone: read the one there now.
      return probe(tabId);
    });
    tp.newest = answer;
    return answer;
  };
  const cancelPending = (tabId: number): void => {
    for (const timer of pending.get(tabId) ?? []) clearTimeout(timer);
    pending.delete(tabId);
  };
  api.tabs?.onUpdated.addListener((tabId, info) => {
    if (info.status === 'loading') {
      cancelPending(tabId);
      const t = probes.get(tabId);
      if (t) t.navigations++;
      void clearBadge(api, tabId);
    }
    if (info.status !== 'complete') return;
    cancelPending(tabId);
    let timers = pending.get(tabId);
    if (!timers) pending.set(tabId, (timers = new Set()));
    for (const delay of BADGE_DELAYS) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        void probe(tabId);
      }, delay);
      timers.add(timer);
    }
  });
  api.tabs?.onRemoved?.addListener((tabId) => {
    cancelPending(tabId);
    const t = probes.get(tabId);
    if (t) t.closed = true;
    probes.delete(tabId);
  });
  api.runtime.onInstalled?.addListener(() => {
    void api.tabs?.query({}).then((tabs) => {
      for (const { id } of tabs) if (id !== undefined) void probe(id);
    });
  });
  return { probe };
}

/** A tab closed while its badge is written rejects the write; there is nothing left to show it on. */
async function clearBadge(api: ExtensionApi, tabId: number): Promise<void> {
  try {
    await api.action?.setBadgeText({ tabId, text: '' });
  } catch {
    // The tab closed.
  }
}
