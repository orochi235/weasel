/** A session's change notices: the roots it follows, and what changed in each since the last flush. */
import { DEVTOOLS_PROTOCOL, type DevtoolsArea, type PageMessage } from './protocol';
import type { DevtoolsRoot } from './root';
import { runAll } from './teardown';

/** Run `flush` once, soon. The hook's default waits for the next animation frame. */
export type DevtoolsSchedule = (flush: () => void) => void;

export interface Notices {
  /** Trace this root and report its changes, until it is taken. A root that throws while it is followed is let go of
   *  before the throw goes on. */
  follow(root: DevtoolsRoot): void;
  /** Stop following `roots`: they are out of the record when this returns, and the steps answered let go of them. */
  take(roots: readonly DevtoolsRoot[]): (() => void)[];
  /** The roots followed now. */
  roots(): DevtoolsRoot[];
}

/** One followed root. */
interface Holding {
  /** What lets go of it, every step its own. */
  readonly releases: (() => void)[];
  /** Whether everything it reports has been subscribed to. */
  ready: boolean;
  /** Its info as last announced: a canvas's label or dimension can change after it registers. */
  announced: string;
}

const infoKey = (root: DevtoolsRoot): string => {
  const { label, dimension } = root.info();
  return `${dimension}\u0000${label}`;
};

export function createNotices(
  rootOf: (id: string) => DevtoolsRoot | undefined,
  schedule: DevtoolsSchedule,
  send: (m: PageMessage) => void,
): Notices {
  const following = new Map<DevtoolsRoot, Holding>();
  const pending = new Map<DevtoolsRoot, Set<DevtoolsArea>>();
  let scheduled = false;
  const flush = (): void => {
    scheduled = false;
    // Taken whole first: a send can change a root again, and that change belongs to the next flush.
    const batch = [...pending];
    pending.clear();
    for (const [root, areas] of batch) {
      const holding = following.get(root);
      const current = (): boolean => holding?.ready === true && following.get(root) === holding && rootOf(root.id) === root;
      if (!holding || !current()) continue;
      const key = infoKey(root);
      if (key !== holding.announced) {
        holding.announced = key;
        send({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: root.info() });
        // The send can reach a listener that removes or replaces the root.
        if (!current()) continue;
      }
      if (areas.size === 0) continue;
      const versions: Partial<Record<DevtoolsArea, number>> = {};
      for (const area of areas) versions[area] = root.version(area);
      send({ type: 'changed', protocol: DEVTOOLS_PROTOCOL, rootId: root.id, areas: versions });
    }
  };

  /** Queue `root` for the next flush, which rechecks its info, with `area` among its changes if given. */
  const queue = (root: DevtoolsRoot, area?: DevtoolsArea): void => {
    let areas = pending.get(root);
    if (!areas) pending.set(root, (areas = new Set()));
    if (area) areas.add(area);
    if (!scheduled) {
      scheduled = true;
      schedule(flush);
    }
  };

  const take = (roots: readonly DevtoolsRoot[]): (() => void)[] => roots.flatMap((root) => {
    const releases = following.get(root)?.releases ?? [];
    following.delete(root);
    pending.delete(root);
    return releases;
  });

  return {
    follow(root) {
      if (following.has(root)) return;
      const holding: Holding = { releases: [], ready: false, announced: '' };
      following.set(root, holding);
      // Each of these runs the app's code, which can let go of the root before the next is reached.
      const acquire = (get: () => (() => void) | undefined): void => {
        if (following.get(root) !== holding) return;
        const release = get();
        if (!release) return;
        if (following.get(root) === holding) holding.releases.push(release);
        else runAll([release]);
      };
      try {
        const { trace, coords, history } = root.source;
        holding.announced = infoKey(root);
        acquire(() => trace.watch());
        acquire(() => coords.watch());
        acquire(() => history?.watch());
        acquire(() => root.subscribe((area) => queue(root, area)));
        acquire(() => root.subscribeInfo(() => queue(root)));
        holding.ready = true;
      } catch (err) {
        if (following.get(root) === holding) runAll(take([root]));
        throw err;
      }
    },
    take,
    roots: () => [...following.keys()],
  };
}
