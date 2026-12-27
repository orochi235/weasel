/**
 * The roots one session holds: which it follows, what it lays over each, and which its panel has been told of.
 * Following a root, letting one go, and telling the panel all run the app's code, which can register a root, remove
 * one, greet another panel, or close the session. So a holding is taken out of the record before it is let go, and
 * every step of {@link Roster.sync} reads the record and the hook's roots afresh.
 */
import type { Notices } from './notices';
import type { LayOverride, OverrideOwner } from './overrides';
import { DEVTOOLS_PROTOCOL, type DevtoolsOverlays, type DevtoolsRootInfo, type PageMessage } from './protocol';
import type { DevtoolsRoot } from './root';
import { runAll } from './teardown';

/** What one panel lays over one canvas. */
export interface Override {
  overlays: DevtoolsOverlays;
  highlight: readonly string[];
}

export interface Roster {
  /** Let go of what the last panel held and follow every root the hook lists, for a new one. Answers those roots, or
   *  null when a later panel or the session's end came first. Throws, holding nothing, when a root cannot be followed. */
  open(): DevtoolsRootInfo[] | null;
  /** The roots followed now, for the panel already told of them, or null as {@link Roster.open} does. */
  relist(): DevtoolsRootInfo[] | null;
  /** Follow and announce what the hook now lists, and let go of what it no longer does. Nothing before a panel is
   *  greeted. */
  sync(): void;
  /** Lay `change` over what the panel already lays on `root`. */
  steer(root: DevtoolsRoot, change: Partial<Override>): void;
  /** Whether a panel has been greeted and not let go of since. */
  greeted(): boolean;
  /** A check that answers true until a later panel is greeted or the session ends. */
  serving(): () => boolean;
  /** Let go of everything, for good. */
  end(): void;
}

let nextSeq = 1;

/** `overlays` less the flags it leaves undefined, which keep what was there. */
function definedFlags(overlays: DevtoolsOverlays): DevtoolsOverlays {
  return Object.fromEntries(Object.entries(overlays).filter(([, on]) => on !== undefined));
}

export function createRoster(
  rootsOf: () => readonly DevtoolsRoot[],
  lay: LayOverride,
  notices: Notices,
  send: (m: PageMessage) => void,
): Roster {
  // One owner per greeting: an override an earlier one laid is taken away without touching a later one's.
  let owner: OverrideOwner = { seq: 0 };
  let ended = false;
  let told: Set<DevtoolsRoot> | null = null;
  /** Listed roots that threw when followed, not tried again until they leave. */
  const refused = new Set<DevtoolsRoot>();
  const overrides = new Map<DevtoolsRoot, Override>();
  let syncing: OverrideOwner | null = null;

  const serving = (): (() => boolean) => {
    const mine = owner;
    return () => !ended && owner === mine;
  };

  const release = (roots: readonly DevtoolsRoot[], by: OverrideOwner): void => {
    const laid = roots.filter((root) => overrides.delete(root));
    runAll([...notices.take(roots), ...laid.map((root) => () => lay(root, by, null))]);
  };
  const held = (): DevtoolsRoot[] => [...new Set([...notices.roots(), ...overrides.keys()])];

  /** Take one step toward what the hook lists, or answer false when there is none to take. */
  const step = (current: () => boolean): boolean => {
    const listed = new Set(rootsOf());
    for (const root of refused) if (!listed.has(root)) refused.delete(root);
    const gone = held().find((root) => !listed.has(root));
    if (gone) {
      release([gone], owner);
      if (current() && told?.delete(gone)) send({ type: 'root-removed', protocol: DEVTOOLS_PROTOCOL, rootId: gone.id });
      return true;
    }
    const followed = new Set(notices.roots());
    const fresh = [...listed].find((root) => !followed.has(root) && !refused.has(root));
    if (fresh) {
      const announcing = told !== null;
      try {
        notices.follow(fresh);
      } catch (err) {
        if (!announcing || !current()) throw err;
        refused.add(fresh);
        console.error('weasel: devtools could not follow a canvas', err);
      }
      return true;
    }
    const untold = told && [...followed].find((root) => !told!.has(root));
    if (!untold) return false;
    const info = untold.info();
    if (!current() || !rootsOf().includes(untold)) return true;
    told?.add(untold);
    send({ type: 'root-added', protocol: DEVTOOLS_PROTOCOL, root: info });
    return true;
  };

  /** Step until nothing is left to do. A call from inside a step is left to the pass running it. */
  const settle = (): void => {
    if (syncing === owner) return;
    const mine = syncing = owner;
    const current = serving();
    try {
      while (current() && step(current));
    } finally {
      if (syncing === mine) syncing = null;
    }
  };

  /** Tell the panel, through the caller's `sup`, of exactly the roots followed. */
  const list = (current: () => boolean): DevtoolsRootInfo[] | null => {
    const infos = notices.roots().map((root) => [root, root.info()] as const);
    if (!current()) return null;
    const followed = new Set(notices.roots());
    const kept = infos.filter(([root]) => followed.has(root));
    told = new Set(kept.map(([root]) => root));
    return kept.map(([, info]) => info);
  };

  return {
    open() {
      const last = owner;
      owner = { seq: nextSeq++ };
      told = null;
      refused.clear();
      const current = serving();
      release(held(), last);
      try {
        settle();
      } catch (err) {
        if (current()) release(held(), owner);
        throw err;
      }
      return current() ? list(current) : null;
    },
    relist: () => list(serving()),
    sync() { if (told) settle(); },
    steer(root, change) {
      const prev = overrides.get(root) ?? { overlays: {}, highlight: [] };
      const next: Override = {
        overlays: change.overlays ? { ...prev.overlays, ...definedFlags(change.overlays) } : prev.overlays,
        highlight: change.highlight ?? prev.highlight,
      };
      if (Object.keys(next.overlays).length > 0 || next.highlight.length > 0) {
        overrides.set(root, next);
        lay(root, owner, next);
      } else if (overrides.delete(root)) {
        lay(root, owner, null);
      }
    },
    greeted: () => told !== null,
    serving,
    end() {
      ended = true;
      release(held(), owner);
    },
  };
}
