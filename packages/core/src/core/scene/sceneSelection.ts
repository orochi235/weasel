/**
 * The scene's selection: the transient set of active ids. Not document
 * content, so it never reaches `toJSON`; it does ride on history entries.
 * A selected node holds its subtree, so the selection keeps only the
 * outermost of the ids written to it.
 */
import type { HistorySelection } from '@weasel-js/history';
import { createEmitter, sameList } from '@weasel-js/registry';
import { outermost } from '@weasel-js/select';
import type { NodeId } from '@weasel-js/routing';

/** A scene's selection members. */
export interface SceneSelectionMembers {
  /** The transient set of active ids — "operate on these N as a unit".
   *  Session state: a `Scene` answers with its own session's, and an
   *  `EditingSession` over it with that session's (see `docs/editing-sessions.md`).
   *  Not document content: it never appears in `toJSON`. It does ride on
   *  history entries, so undo and redo put back the selection an edit was
   *  made under, into the session that steps history; changing it is never
   *  an undo step of its own. Removing a node deselects it in every session. */
  getSelection(): readonly NodeId[];
  setSelection(ids: readonly NodeId[]): void;
  /** `ids` as `setSelection` keeps them: each once, naming a node, neither
   *  locked nor hidden, not page structure, and none with an ancestor among
   *  them; the same array when it keeps every id. A selection kept off the
   *  scene reads it to hold what the scene's own would. */
  selectable(ids: readonly NodeId[]): readonly NodeId[];
}

export interface SceneSelection {
  get(): readonly NodeId[];
  /** `ids` as the selection may hold them: in reach, and none held by an ancestor among them. */
  legal(ids: readonly NodeId[]): readonly NodeId[];
  /** Select the ids of `ids` that are in reach, each once, and tell subscribers when that changes it. */
  set(ids: readonly NodeId[]): void;
  /** Drop the ids in `gone`, any a lock has put out of reach, and any an
   *  ancestor now holds. Tells no one: the edit that took them is what
   *  subscribers hear about. */
  narrow(gone?: ReadonlySet<NodeId>): void;
  /** Put a selection in place exactly as given, telling no one: for a caller
   *  returning what it read earlier, or one that has already filtered. */
  replace(ids: readonly NodeId[]): void;
  subscribe(listener: () => void): () => void;
  /** How many times subscribers have been told the selection changed. */
  changes(): number;
}

export function createSceneSelection(
  /** `ids` less those out of reach; the same array when none is. */
  reachable: (ids: readonly NodeId[]) => readonly NodeId[],
  parentOf: (id: NodeId) => NodeId | null | undefined,
  /** How a change reaches subscribers: at once by default, or held until an edit settles. */
  announce: (emit: () => void) => void = (emit) => emit(),
): SceneSelection {
  const legal = (next: readonly NodeId[]) => legalSelection(next, reachable, parentOf);
  let ids: readonly NodeId[] = [];
  let changes = 0;
  const changed = createEmitter();

  return {
    get: () => ids,
    legal,
    set(next) {
      const was = ids;
      ids = legal(next);
      if (sameIds(was, ids)) return void (ids = was);
      changes++;
      announce(changed.emit);
    },
    narrow(gone) {
      // A new array only when one is dropped: readers compare the selection by identity.
      const kept = gone !== undefined && ids.some((id) => gone.has(id)) ? ids.filter((id) => !gone.has(id)) : ids;
      ids = legal(kept);
    },
    replace(next) {
      ids = next;
    },
    subscribe: changed.subscribe,
    changes: () => changes,
  };
}

/** `ids` as a selection may hold them: each once, those `reachable` keeps, and none with an ancestor among them by
 *  `parentOf`. The scene's selection keeps this; `writtenBy` asks it of the tree a batch has staged. */
export function legalSelection<K extends string>(
  ids: readonly K[],
  reachable: (ids: readonly K[]) => readonly K[],
  parentOf: (id: K) => K | null | undefined,
): readonly K[] {
  return outermost(reachable(once(ids)), parentOf);
}

/** `ids` with each id once, at its first place; `ids` itself when none repeats. */
function once<K>(ids: readonly K[]): readonly K[] {
  if (ids.length < 2) return ids;
  const seen = new Set(ids);
  return seen.size === ids.length ? ids : [...seen];
}

function sameIds(a: readonly NodeId[], b: readonly NodeId[]): boolean {
  return sameList(a, b);
}

/** The scene's selection in the shape `createHistory` wants, for a consumer
 *  building a second History over the same scene (a modality machine, a
 *  journal owner) that should restore selection the way the scene's own
 *  history does. */
export function sceneHistorySelection(scene: {
  getSelection(): readonly NodeId[];
  setSelection(ids: readonly NodeId[]): void;
}): HistorySelection {
  return {
    get: () => scene.getSelection(),
    set: (ids) => scene.setSelection(ids as readonly NodeId[]),
  };
}
