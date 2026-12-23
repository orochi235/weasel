/** Reads a root's scene tree a level at a time, for {@link useSceneTree}, holding what is open apart from what is read. */
import { createEmitter } from '@weasel-js/registry';
import { DevtoolsRequestError, type DevtoolsClient } from '../client';
import { NO_NODE, type DevtoolsNodeSummary } from '../protocol';
import { coalesced } from './coalesced';

/** The key the top level is held under. */
export const TOP = '';

type Levels = ReadonlyMap<string, readonly DevtoolsNodeSummary[]>;

export interface SceneTreeState {
  /** Each loaded level, by parent id; the top level under {@link TOP}. */
  levels: Levels;
  /** The branches the user wants open, those under a folded ancestor included. */
  expanded: ReadonlySet<string>;
  /** Why each level whose last read failed did, by parent id. */
  errors: ReadonlyMap<string, string>;
}

export interface SceneTreeReader {
  state(): SceneTreeState;
  subscribe(listener: () => void): () => void;
  /** Read the tree and follow the root's scene notices. Returns the stop. */
  start(): () => void;
  setExpanded(ids: ReadonlySet<string>): void;
  /** Read again each level whose last read failed. */
  retry(): void;
}

export const isBranch = (row: DevtoolsNodeSummary): boolean => row.kind === 'group' && row.childCount > 0;

/** The parents whose rows are in view: the top, and each open branch reached through open ones. `seen` keeps a node to
 *  its first place, as the drawn tree does, since levels read at different moments can name each other. */
function openParents(levels: Levels, expanded: ReadonlySet<string>): Set<string> {
  const open = new Set([TOP]);
  const seen = new Set<string>();
  const walk = (parent: string): void => {
    const rows = (levels.get(parent) ?? []).filter((row) => !seen.has(row.id));
    for (const row of rows) seen.add(row.id);
    for (const row of rows) {
      if (!expanded.has(row.id) || !isBranch(row)) continue;
      open.add(row.id);
      walk(row.id);
    }
  };
  walk(TOP);
  return open;
}

const only = <V>(map: ReadonlyMap<string, V>, keep: ReadonlySet<string>): Map<string, V> =>
  new Map([...map].filter(([key]) => keep.has(key)));

const without = (map: ReadonlyMap<string, string>, key: string): Map<string, string> =>
  new Map([...map].filter(([k]) => k !== key));

export function createSceneTreeReader(client: DevtoolsClient, rootId: string): SceneTreeReader {
  let state: SceneTreeState = { levels: new Map(), expanded: new Set(), errors: new Map() };
  const changes = createEmitter();
  /** One per parent in view, so a level that leaves the view and returns is read afresh. */
  const readers = new Map<string, () => void>();
  let live = false;

  /** Take `patch`, let go of the levels it put out of view, and read those it brought in. */
  const update = (patch: Partial<SceneTreeState>): void => {
    const next = { ...state, ...patch };
    const open = openParents(next.levels, next.expanded);
    state = { ...next, levels: only(next.levels, open), errors: only(next.errors, open) };
    for (const parent of [...readers.keys()]) if (!open.has(parent)) readers.delete(parent);
    if (live) for (const parent of open) if (!readers.has(parent)) read(parent);
    changes.emit();
  };

  const close = (id: string): void => {
    const expanded = new Set(state.expanded);
    if (expanded.delete(id)) update({ expanded });
  };

  const failed = (parent: string, err: Error, inView: boolean, queued: boolean): void => {
    if (parent !== TOP && err instanceof DevtoolsRequestError && err.code === NO_NODE) {
      // A read queued behind this one will say whether the node came back, as an undone delete brings it.
      if (!queued) close(parent);
      return;
    }
    if (!inView) return;
    const errors = new Map(state.errors).set(parent, err.message);
    update(parent === TOP ? { errors, levels: new Map() } : { errors });
  };

  function read(parent: string): void {
    const reader = readers.get(parent);
    if (reader) return reader();
    // Out of view, a read still says whether its node is gone, until another reader takes the parent over.
    const superseded = (): boolean => !live || (readers.get(parent) ?? ask) !== ask;
    const wanted = (): boolean => !superseded() && (parent === TOP || state.expanded.has(parent));
    const ask = coalesced(async (queued) => {
      if (!wanted()) return;
      const body = parent === TOP ? { type: 'get-children' as const } : { type: 'get-children' as const, nodeId: parent };
      await client.request(rootId, body).then(
        (rows) => {
          if (superseded() || !readers.has(parent)) return;
          update({ levels: new Map(state.levels).set(parent, rows), errors: without(state.errors, parent) });
        },
        (err: Error) => { if (!superseded()) failed(parent, err, readers.has(parent), queued()); },
      );
    });
    readers.set(parent, ask);
    ask();
  }

  return {
    state: () => state,
    subscribe: changes.subscribe,
    start() {
      live = true;
      update({});
      const off = client.onChanged((id, areas) => {
        if (id === rootId && areas.includes('scene')) for (const parent of openParents(state.levels, state.expanded)) read(parent);
      });
      return () => {
        live = false;
        readers.clear();
        off();
      };
    },
    setExpanded: (expanded) => update({ expanded }),
    retry() {
      for (const parent of [...state.errors.keys()]) read(parent);
    },
  };
}
