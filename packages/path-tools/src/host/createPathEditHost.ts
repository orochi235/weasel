import type { PolygonPath } from '@weasel-js/geom';
import type { PathEditHost } from '@weasel-js/core';
import { createEmitter } from '@weasel-js/registry';

/**
 * A {@link PathEditHost} that holds which path is open and which of its anchors are selected, and
 * says when either changes. One object serves as `<SceneCanvas pathEdit>`, which repaints on it,
 * and as what a panel over the open path reads (`useFilletControls`'s selection).
 */
export interface PathEditStore extends PathEditHost {
  selectedAnchors(): ReadonlySet<number>;
  setSelectedAnchors(next: ReadonlySet<number>): void;
  subscribe(listener: () => void): () => void;
  /** The path the canvas's path edit edits for `id`, whose anchors the selection counts; undefined while no
   *  canvas has handed the host its reader. */
  editablePath(id: string): PolygonPath | null | undefined;
  setEditablePath(read: ((id: string) => PolygonPath | null) | null): void;
}

/** The part of a mode registry (`@weasel-js/modes`' `ReadonlyModeRegistry`) a path-edit host reads. */
export interface PathEditModeReader {
  current(): { id: string };
  subscribe(listener: () => void): () => void;
}

/** The part of a mode registry (`@weasel-js/modes`' `ModeRegistry`) a path-edit host drives. */
export interface PathEditModes extends PathEditModeReader {
  setMode(id: string): void;
}

/**
 * The open path as a mode machine holds it: the target its path-edit mode is on. Given one, the
 * host keeps no id of its own, and its changes are heard through `modes`.
 */
export interface PathEditModeTarget {
  /** The path the mode is on, or null. Read only while `modes` is in the path-edit mode. */
  get(): string | null;
  /** Put the machine in the path-edit mode on `id`. */
  open(id: string): void;
  /** Leave the path-edit mode; called only while in it. */
  close(): void;
}

/** Options for {@link createPathEditHost}. */
export type PathEditHostOptions = {
  /** Flat indices of the anchors selected in it at the start. */
  anchors?: Iterable<number>;
  /** The path-edit mode's id. Default `'path-edit'`, as `@weasel-js/modes`' `PATH_EDIT`. */
  mode?: string;
  /** Whether `id` has anchors to edit. The mode can sit on a node that has none, and then no
   *  path is open. Default every id. */
  editable?: (id: string) => boolean;
} & (
  | {
    /** The path open at the start. Default none. */
    id?: string | null;
    /** Where closing the open path leaves the registry. Default `'normal'`. */
    exitMode?: string;
    /**
     * Makes path edit a mode: a path counts as open only while `modes` is in `mode`, opening one
     * enters it, and closing the open one leaves it for `exitMode`. A mode left some other way
     * keeps its target, so coming back to it reopens the same path.
     */
    modes?: PathEditModes;
    target?: undefined;
  }
  | {
    /** The target holds the open path; give none here. */
    id?: never;
    /** The target decides where closing leaves the machine; give none here. */
    exitMode?: never;
    /** Says when the machine is in `mode`; `target` is what enters and leaves it. */
    modes?: PathEditModeReader;
    /** Takes the open path from a mode machine instead of holding it; it then enters and leaves
     *  the mode itself. */
    target: PathEditModeTarget;
  }
);

/** A path-edit host that owns its state, optionally as a mode on `opts.modes`. */
export function createPathEditHost(opts: PathEditHostOptions = {}): PathEditStore {
  const { modes, mode = 'path-edit', exitMode = 'normal', target, editable } = opts;
  const driven = opts.target ? undefined : opts.modes;
  let id = opts.id ?? null;
  let anchors: ReadonlySet<number> = new Set(opts.anchors ?? []);
  let read: ((id: string) => PolygonPath | null) | null = null;
  const changed = createEmitter();
  const inMode = () => !modes || modes.current().id === mode;
  const held = () => (target ? target.get() : id);
  /** The path open now, read through the target only while in the mode. */
  const openNow = () => (inMode() ? held() : null);
  // The path the anchor selection counts the anchors of. A held id is the host's own, readable in any mode.
  let owner = target ? openNow() : id;
  /** Drop the anchor selection once a path other than its owner is open, however it opened. */
  function reconcile(): void {
    const open = openNow();
    if (open === null || open === owner) return;
    owner = open;
    if (anchors.size > 0) anchors = new Set();
  }
  /** Open `next`, or close the open path for null, through the target or the registry. */
  function retarget(next: string | null, wasOpen: boolean): void {
    if (target) {
      if (next !== null) target.open(next);
      else target.close();
      return;
    }
    const kept = id;
    id = next;
    try {
      if (driven && next !== null) driven.setMode(mode);
      else if (driven && wasOpen) driven.setMode(exitMode);
    } catch (err) {
      id = kept;
      throw err;
    }
  }
  return {
    editingId: () => {
      const open = openNow();
      return open !== null && (editable?.(open) ?? true) ? open : null;
    },
    setEditingId(next) {
      reconcile();
      // Without a registry, only the held path says whether one is open.
      const wasOpen = modes ? inMode() : held() !== null;
      if (target && next === null && !wasOpen) return;
      let switched = false;
      const heard = modes?.subscribe(() => { switched = true; });
      try {
        retarget(next, wasOpen);
      } finally {
        heard?.();
      }
      // After the retarget, so one that is refused, or throws, keeps the selection.
      reconcile();
      // A mode switch has told every subscriber already.
      if (!switched) changed.emit();
    },
    selectedAnchors: () => {
      reconcile();
      return anchors;
    },
    setSelectedAnchors(next) {
      reconcile();
      anchors = new Set(next);
      changed.emit();
    },
    editablePath: (node) => (read ? read(node) : undefined),
    setEditablePath(next) {
      read = next;
      changed.emit();
    },
    subscribe(listener) {
      const off = changed.subscribe(listener);
      const offModes = modes?.subscribe(listener);
      return () => { off(); offModes?.(); };
    },
  };
}
