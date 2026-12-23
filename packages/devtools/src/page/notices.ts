/** A session's change notices: the roots it follows, and what changed in each since the last flush. */
import { DEVTOOLS_PROTOCOL, type DevtoolsArea, type PageMessage } from './protocol';
import type { DevtoolsRoot } from './root';
import { runAll } from './teardown';

/** Run `flush` once, soon. The hook's default waits for the next animation frame. */
export type DevtoolsSchedule = (flush: () => void) => void;

export interface Notices {
  /** Trace this root and report its changes, until {@link Notices.unfollow}. */
  follow(root: DevtoolsRoot): void;
  /** Never throws: what the root throws while letting go is reported. */
  unfollow(rootId: string): void;
  /** The roots followed now. */
  ids(): string[];
}

export function createNotices(
  rootOf: (id: string) => DevtoolsRoot | undefined,
  schedule: DevtoolsSchedule,
  send: (m: PageMessage) => void,
): Notices {
  /** What lets go of each followed root, every step of it its own. */
  const following = new Map<string, readonly (() => void)[]>();
  /** Each followed root's info as last announced: a canvas's label or dimension can change after it registers. */
  const announced = new Map<string, string>();
  const infoKey = (root: DevtoolsRoot): string => {
    const { label, dimension } = root.info();
    return `${dimension}\u0000${label}`;
  };
  const pending = new Map<string, Set<DevtoolsArea>>();
  let scheduled = false;
  const flush = (): void => {
    scheduled = false;
    // Taken whole first: a send can change a root again, and that change belongs to the next flush.
    const batch = [...pending];
    pending.clear();
    for (const [rootId, areas] of batch) {
      const root = rootOf(rootId);
      const current = (): boolean => root !== undefined && following.has(rootId) && rootOf(rootId) === root;
      if (!root || !current()) continue;
      const key = infoKey(root);
      if (key !== announced.get(rootId)) {
        announced.set(rootId, key);
        send({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: root.info() });
        // The send can reach a listener that removes or replaces the root.
        if (!current()) continue;
      }
      if (areas.size === 0) continue;
      const versions: Partial<Record<DevtoolsArea, number>> = {};
      for (const area of areas) versions[area] = root.version(area);
      send({ type: 'changed', protocol: DEVTOOLS_PROTOCOL, rootId, areas: versions });
    }
  };

  /** Queue `rootId` for the next flush, which rechecks its info, with `area` among its changes if given. */
  const queue = (rootId: string, area?: DevtoolsArea): void => {
    let areas = pending.get(rootId);
    if (!areas) pending.set(rootId, (areas = new Set()));
    if (area) areas.add(area);
    if (!scheduled) {
      scheduled = true;
      schedule(flush);
    }
  };

  return {
    follow(root) {
      if (following.has(root.id)) return;
      announced.set(root.id, infoKey(root));
      const releaseTrace = root.source.trace.watch();
      const releaseCoords = root.source.coords.watch();
      const releaseHistory = root.source.history?.watch();
      const off = root.subscribe((area) => queue(root.id, area));
      const offInfo = root.subscribeInfo(() => queue(root.id));
      following.set(root.id, [releaseTrace, releaseCoords, ...(releaseHistory ? [releaseHistory] : []), off, offInfo]);
    },
    unfollow(rootId) {
      const releases = following.get(rootId) ?? [];
      following.delete(rootId);
      pending.delete(rootId);
      announced.delete(rootId);
      runAll(releases);
    },
    ids: () => [...following.keys()],
  };
}
