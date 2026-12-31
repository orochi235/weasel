import type { Scene } from '@weasel-js/core';
import { maxOf } from '@weasel-js/geom';
import type { SerializedHistory } from '@weasel-js/history';
import { isRecord, ownAt, setOwn } from '../../config/path';
import { editStamp, seedEditStamp } from '../../undo/editStamp';

/** What the ordering needs of a scene: its history entries and depth, and the two moves. */
export interface HistoryScene {
  /** Every entry reachable from the present state, the applied ones first, each under an id that lasts as
   *  long as the entry does. */
  historyEntries(): readonly { id: string }[];
  historyIndex(): number;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Where `dropRedo` takes its redo from. A scene without one keeps its redo. */
  history?: { dropRedo?(): void };
}

/**
 * One undo ordering over several scenes.
 *
 * Each target's marks live in their own scene and each scene owns its own undo
 * stack, so "take back the last thing I did" is a question no single scene can
 * answer. This keeps the order changes arrived in.
 *
 * The order is maintained from each scene's history entries, compared by id
 * with what it held when last seen, not from its subscribe callback: a scene
 * notifies on ephemeral changes that are not history at all, an undo driven
 * from inside a pane's own keymap has to *move* this ordering rather than
 * append to it, and a push at a history limit, a jump over several entries, or
 * a prune leaves a depth that says nothing of what happened.
 */
export class MarkHistory {
  /** Every scene followed, by target. */
  private readonly followed = new Map<string, HistoryScene>();
  /** Per target, the ids of the entries its scene had applied when last seen, oldest first. */
  private readonly applied = new Map<string, readonly string[]>();
  /** Per target, the ids of the entries its scene could redo when last seen, the next redo first. */
  private readonly ahead = new Map<string, readonly string[]>();
  /** Per change, its target and when it was first made. */
  private undoable: MarkOrderStep[] = [];
  private redoable: MarkOrderStep[] = [];
  /** The last coalesce key changes were made under, and the group they joined: the next write under it continues
   *  the group, until any other change comes between. */
  private open: { key: string; group: number } | null = null;
  /** The group changes join while `grouped` runs. */
  private active: number | undefined;
  private lastGroup = 0;

  private see(target: string, scene: HistoryScene): { applied: string[]; ahead: string[] } {
    const now = scene.historyIndex();
    const ids = scene.historyEntries().map((e) => e.id);
    const seen = { applied: ids.slice(0, now), ahead: ids.slice(now) };
    this.applied.set(target, seen.applied);
    this.ahead.set(target, seen.ahead);
    return seen;
  }

  /** Start following `scene` under `target`. Idempotent per target. */
  track(target: string, scene: HistoryScene): void {
    if (this.followed.has(target)) return;
    this.followed.set(target, scene);
    this.see(target, scene);
  }

  /** Call on every notification from `target`'s scene. Each entry is classed by where its id was and is now: one
   *  step moves per entry undone or redone, a new entry adds one, and one gone from the scene takes its step with it. */
  observe(target: string, scene: HistoryScene): void {
    const wasApplied = new Set(this.applied.get(target) ?? []);
    const wasAhead = new Set(this.ahead.get(target) ?? []);
    const now = this.see(target, scene);
    const isApplied = new Set(now.applied);
    const isAhead = new Set(now.ahead);
    const gone = (id: string) => !isApplied.has(id) && !isAhead.has(id);

    // Evicted by a limit, pruned or cleared: a step the scene can no longer take back, nor make again.
    const evicted = [...wasApplied].filter(gone).length;
    const droppedRedo = [...wasAhead].filter(gone).length;
    if (evicted > 0) dropOldest(this.undoable, target, evicted);
    if (droppedRedo > 0) dropOldest(this.redoable, target, droppedRedo);

    const undone = now.ahead.filter((id) => wasApplied.has(id));
    const redone = now.applied.filter((id) => wasAhead.has(id));
    const made = now.applied.filter((id) => !wasApplied.has(id) && !wasAhead.has(id));

    // An undo or redo comes between the last keyed write and the next, so the next starts a group of its own.
    if (undone.length > 0 || redone.length > 0) this.open = null;
    // One step per entry: the target's newest undoable for each undone, its next redoable for each redone.
    for (let n = 0; n < undone.length; n++) {
      this.redoable.push(drop(this.undoable, target) ?? { target, stamp: editStamp() });
    }
    for (let n = 0; n < redone.length; n++) {
      this.undoable.push(drop(this.redoable, target) ?? this.step(target));
    }
    if (made.length > 0) {
      // A change drops whatever was redoable. Its own scene did the same to its stack; every
      // other target's scene still holds its redo, which a pane's own Redo would bring back.
      this.redoable = [];
      for (const [other, s] of this.followed) {
        if (other !== target && s.canRedo()) s.history?.dropRedo?.();
      }
      for (let n = 0; n < made.length; n++) this.undoable.push(this.step(target));
    }
  }

  private step(target: string): MarkOrderStep {
    const group = this.active;
    if (group === undefined) this.open = null;
    return { target, stamp: editStamp(), ...(group !== undefined ? { group } : {}) };
  }

  /** Runs `fn`, whose changes on any target join the ones last made under `key`, so they undo and redo as one
   *  step: a restyle of a selection spanning targets is one burst, and each target's scene records its own part.
   *  `fn` gets the key its scenes coalesce under: one per group, so a scene never folds a write into an entry
   *  from before a change elsewhere came between. */
  grouped(key: string, fn: (sceneKey: string) => void): void {
    if (this.open?.key !== key) this.lastGroup += 1;
    const group = this.open?.key === key ? this.open.group : this.lastGroup;
    this.open = { key, group };
    const outer = this.active;
    this.active = group;
    try {
      fn(`${key}#${group}`);
    } finally {
      this.active = outer;
    }
  }

  /** The change `undo` would act on, skipping any whose scene has nothing
   *  left — a scene can drop entries this ordering still lists. */
  private next(
    stack: readonly MarkOrderStep[],
    can: (s: HistoryScene) => boolean,
    at: (t: string) => HistoryScene | undefined,
  ): MarkOrderStep | null {
    for (let i = stack.length - 1; i >= 0; i--) {
      const step = stack[i];
      if (step === undefined) continue;
      const scene = at(step.target);
      if (scene && can(scene)) return step;
    }
    return null;
  }

  canUndo(at: (t: string) => HistoryScene | undefined): boolean {
    return this.next(this.undoable, (s) => s.canUndo(), at) !== null;
  }

  canRedo(at: (t: string) => HistoryScene | undefined): boolean {
    return this.next(this.redoable, (s) => s.canRedo(), at) !== null;
  }

  /** When the change `undo` would take back was made. */
  undoStamp(at: (t: string) => HistoryScene | undefined): number | undefined {
    return this.next(this.undoable, (s) => s.canUndo(), at)?.stamp;
  }

  /** When the change `redo` would make again was first made. */
  redoStamp(at: (t: string) => HistoryScene | undefined): number | undefined {
    return this.next(this.redoable, (s) => s.canRedo(), at)?.stamp;
  }

  /** Drop everything the marks could redo, as a new change elsewhere does. That change comes between the last keyed
   *  write and the next, so the next starts a group of its own. */
  dropRedo(at: (t: string) => HistoryScene | undefined): void {
    this.open = null;
    const targets = new Set(this.redoable.map((s) => s.target));
    this.redoable = [];
    for (const target of targets) at(target)?.history?.dropRedo?.();
  }

  undo(at: (t: string) => HistoryScene | undefined): boolean {
    return this.move(
      () => this.undoable,
      (s) => s.canUndo(),
      (s) => s.undo(),
      at,
    );
  }

  redo(at: (t: string) => HistoryScene | undefined): boolean {
    return this.move(
      () => this.redoable,
      (s) => s.canRedo(),
      (s) => s.redo(),
      at,
    );
  }

  /** Takes the next step off `stack`, and every step after it in the same group. */
  private move(
    stack: () => readonly MarkOrderStep[],
    can: (s: HistoryScene) => boolean,
    run: (s: HistoryScene) => boolean,
    at: (t: string) => HistoryScene | undefined,
  ): boolean {
    this.open = null;
    const first = this.next(stack(), can, at);
    const scene = first === null ? undefined : at(first.target);
    if (!first || !scene || !run(scene)) return false;
    if (first.group === undefined) return true;
    // Bounded by the stack: a scene whose move did not reach `observe` must not loop here.
    for (let left = stack().length; left > 0; left--) {
      const step = this.next(stack(), can, at);
      const more = step?.group === first.group ? at(step.target) : undefined;
      if (!more || !run(more)) break;
    }
    return true;
  }

  /** The order as data: each change's target and when it was first made, both ways. */
  toJSON(): MarkOrder {
    return {
      undoable: this.undoable.map((s) => ({ ...s })),
      redoable: this.redoable.map((s) => ({ ...s })),
    };
  }

  /** Put back an order `toJSON` wrote, once every target it names is tracked. A stamp
   *  handed out after is later than any it holds. */
  fromJSON(saved: unknown): void {
    const order = saved as Partial<MarkOrder> | null | undefined;
    this.undoable = steps(order?.undoable);
    this.redoable = steps(order?.redoable);
    const all = [...this.undoable, ...this.redoable];
    seedEditStamp(maxOf(all, (s) => s.stamp));
    // A group made after is not one the saved order holds.
    this.lastGroup = Math.max(
      0,
      maxOf(all, (s) => s.group ?? 0),
    );
  }
}

/** What `MarkHistory.toJSON` writes. */
export interface MarkOrder {
  undoable: MarkOrderStep[];
  redoable: MarkOrderStep[];
}

/** A mark store's undo as data: each target's scene history and the order across them. */
export interface SerializedMarkHistory extends MarkOrder {
  /** Keyed by target, each as its scene's `serializeHistory` wrote it. */
  scenes: Record<string, SerializedHistory>;
}

/** What saving and restoring a target's history needs of its scene. */
type SavedScene = Pick<Scene<never, never, never>, 'serializeHistory' | 'restoreHistory'>;

/** `history`'s order, with the history of each scene in `scenes`. */
export function markHistoryOf(
  history: MarkHistory,
  scenes: ReadonlyMap<string, SavedScene>,
): SerializedMarkHistory {
  const out: Record<string, SerializedHistory> = {};
  for (const [target, scene] of scenes) setOwn(out, target, scene.serializeHistory());
  return { scenes: out, ...history.toJSON() };
}

/** Restore `target`'s scene history from `saved`, over the marks it was saved beside. */
export function restoreSceneHistory(scene: SavedScene, target: string, saved: unknown): void {
  const scenes = (saved as Partial<SerializedMarkHistory> | null | undefined)?.scenes;
  const held = isRecord(scenes)
    ? (ownAt(scenes, target) as SerializedHistory | undefined)
    : undefined;
  if (held) scene.restoreHistory(held);
}

/** A saved mark set without its undo history: what a copy of the marks starts from. */
export function withoutMarkHistory(doc: unknown): unknown {
  if (doc === null || typeof doc !== 'object' || !('history' in doc)) return doc;
  const { history: _history, ...rest } = doc as Record<string, unknown>;
  return rest;
}

function steps(raw: unknown): MarkOrderStep[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (s): s is MarkOrderStep =>
      typeof s?.target === 'string' &&
      typeof s?.stamp === 'number' &&
      (s.group === undefined || Number.isSafeInteger(s.group)),
  );
}

/** A mark store's undo, over `history`'s ordering of the scenes `at` finds. */
export function markUndo(history: MarkHistory, at: (t: string) => HistoryScene | undefined) {
  return {
    canUndo: () => history.canUndo(at),
    canRedo: () => history.canRedo(at),
    undo: () => history.undo(at),
    redo: () => history.redo(at),
    undoStamp: () => history.undoStamp(at),
    redoStamp: () => history.redoStamp(at),
    dropRedo: () => history.dropRedo(at),
  };
}

/** One change in the ordering. */
export interface MarkOrderStep {
  target: string;
  stamp: number;
  /** Steps sharing a group were made under one coalesce key, and undo and redo together. */
  group?: number;
}

/** Remove the first `n` steps on `target`, in place: the oldest of an undo stack, the furthest of a redo stack. */
function dropOldest(stack: MarkOrderStep[], target: string, n: number): void {
  let left = n;
  for (let i = 0; i < stack.length && left > 0; ) {
    if (stack[i]?.target === target) {
      stack.splice(i, 1);
      left -= 1;
    } else i += 1;
  }
}

/** Remove the last step on `target`, in place, and return it. */
function drop(stack: MarkOrderStep[], target: string): MarkOrderStep | undefined {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i]?.target === target) return stack.splice(i, 1)[0];
  }
  return undefined;
}

/** A `Scene` satisfies `HistoryScene`; this names the narrowing once. */
export const asHistoryScene = (scene: Scene<never, never, never> | HistoryScene): HistoryScene =>
  scene as HistoryScene;
