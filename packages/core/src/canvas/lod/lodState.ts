/** What one view drew each node as last frame, which hysteresis and picking both read. */
import { createEmitter, type Emitter } from '@weasel-js/registry';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Rung, RungId } from './ladder';

/** The rung a walk chose for a node, and whether it drew in place of the node's children. */
export interface LodPick {
  readonly rung: RungId;
  readonly skip: boolean;
  /** Which of the children it skips the rung draws as part of the node: `Rung.keeps`. */
  readonly keeps?: Rung['keeps'];
  /** The rung it is fading from, and how far along the change is, from 0 to 1. Absent once it has settled. `oldOnTop`:
   *  the drawing it fades from is drawn over the new one, as it is after a change turned back. */
  readonly fade?: { readonly from: LodPick; readonly t: number; readonly oldOnTop?: boolean };
}

/** A change of rung still under way: what the node showed before, and when the change began, by the walk's clock.
 *  `oldOnTop` keeps the drawing that was on top there through a change that turns back, so it never swaps in a frame. */
export interface LodFade {
  readonly from: LodPick;
  readonly since: number;
  /** Duration used to measure progress from `since`. */
  readonly duration?: number;
  readonly oldOnTop?: boolean;
  /** How far along the walk that recorded it drew it, from 0 to 1: what a walk drawing that frame again draws. */
  readonly t?: number;
}

/** What the last walk drew a node as, `pick` with the change it was in the middle of, as far along as it was then. */
export function paintedLodPick(pick: LodPick, fade: LodFade | undefined): LodPick {
  if (fade?.t === undefined) return pick;
  return { ...pick, fade: { from: fade.from, t: fade.t, ...(fade.oldOnTop ? { oldOnTop: true } : {}) } };
}

/** What a view last drew each node as: what its picking and its snapping read, so what is drawn is what is hit. */
export type LodDrawn = Pick<LodState, 'rungOf' | 'skips' | 'collapsedAbove' | 'paintedOver' | 'overPaints' | 'generation'>;

/** The last pick for a node in a view: `null` names the surface's own view, a string one declared on its canvas. */
export type LodPicksByView = (viewId: string | null, id: string) => LodPick | undefined;

/** A view's level-of-detail record: one map per walk key, replaced whole by each walk. */
export interface LodState {
  /** The rung this view drew `id` at in its last frame, or undefined when it has no recorded pick.
   *  Nodes that always paint at plain full need no entry. */
  rungOf(id: string): RungId | undefined;
  /** Whether `id` was drawn in its last frame at a rung that skips its children. */
  skips(id: string): boolean;
  /** The outermost of `ancestors` (innermost first) drawn at a rung that skips its children, or null. */
  collapsedAbove(ancestors: readonly { id: string }[]): string | null;
  /** What `id` painted over its children in its last frame (`overChildren`), or undefined for nothing: what
   *  a press on a container's label lands on. Absent, no node is known to. */
  paintedOver?(id: string): readonly DrawCommand[] | undefined;
  /** The nodes {@link LodState.paintedOver} answers for, with what it answers, but for those whose paint is the kit's own
   *  label: a pick index boxes that from the scene, and a frame can hold thousands. */
  overPaints?(): Iterable<readonly [id: string, commands: readonly DrawCommand[]]>;
  /** How many rungs are held: at most what the walks of the last frame visited. */
  size(): number;
  /** Moves whenever a walk ends having chosen other than the last one did, so what is derived from the record can be
   *  kept while it stands still. Two records from `createLodState` that differ never share one. */
  generation?(): number;
  /** Every node drawn at a rung that skips its children, `'none'` included, with that rung. */
  skipping(): Iterable<readonly [id: string, rung: RungId]>;
  /** Every node drawn at a rung other than a plain `full` (one that walks its children), with that rung and whether
   *  it skips them: what a pick elsewhere needs to agree with this view. */
  rungs(): Iterable<readonly [id: string, rung: RungId, skip: boolean]>;
  /** Whether some node was between two rungs in its last walk, so the view owes another frame. */
  fading?(): boolean;
  /** Hear, as each walk ends, that some node is still between two rungs, here or in a view within. Returns an
   *  unsubscribe. */
  subscribe?(fn: () => void): () => void;
  /** The record of a view declared on this one's canvas (a `<CanvasView>`), made when first asked for: it draws the
   *  same layers through a camera of its own. Absent, such a view draws with no record. */
  within?(viewId: string): LodState;
  /** Drop the records {@link LodState.within} made for every view not in `viewIds`. */
  keepWithin?(viewIds: Iterable<string>): void;
  /** Capture the last picks for a departure, including each declared view. */
  snapshotPicks?(ids: readonly string[]): LodPicksByView;
  /** Start a walk under `key` (one per scene layer the view paints): the previous walk's picks
   *  stay readable as `prev` until `end`. */
  begin(key: string): LodWalkRecord;
  /** Drop the record of every walk key not in `keys`: what the view's owner calls when a scene
   *  layer stops being painted, so its last picks no longer answer for it. */
  keep(keys: Iterable<string>): void;
}

/** One walk's writes into a {@link LodState}. */
export interface LodWalkRecord {
  /** What the previous walk under the same key chose for `id`. */
  prev(id: string): LodPick | undefined;
  record(id: string, pick: LodPick): void;
  /** `id` painted `commands` over its children. `indexed` leaves it out of {@link LodState.overPaints}. */
  recordOver?(id: string, commands: readonly DrawCommand[], indexed?: boolean): void;
  /** The change of rung `id` was in the middle of as the previous walk under the same key ended. */
  fadeOf?(id: string): LodFade | undefined;
  /** `id` is in the middle of `fade`. A record without this changes every rung within a frame. */
  recordFade?(id: string, fade: LodFade): void;
  /** Replace the key's map with this walk's, dropping every node it did not visit. */
  end(): void;
  /** The walk draws the last frame again: each node it visited then is drawn at the rung it was, a change under way as
   *  far along as it was, and nothing is recorded or advanced. */
  readonly replay?: boolean;
}

/** The record of a view within for a reading to stand in for: one not drawn yet is set aside, out of what the state
 *  answers, until `within` asks for it, so both name the same record. */
const HELD_VIEW = Symbol('weasel: view record for a reading');
type ViewRecords = { [HELD_VIEW]?: ((id: string) => LodState) | undefined };

/** The record a reading stands in for, kept on the reading. */
const READS = Symbol('weasel: the record a reading of it stands in for');

/** The record that is the view's identity: `state` itself, or the record a reading of it stands in for. A painter's
 *  `viewKey` is this, so a walk drawing a frame again keys what it caches as the walk that drew it. */
export function viewKeyOf(state: LodState): LodState {
  return (state as { [READS]?: LodState })[READS] ?? state;
}

/** `state` for a walk that draws the view's last frame again: it takes the rungs and the fades `state` holds, as far along
 *  as the last walk drew them, and leaves no mark: no rung, fade or generation moves, and nothing is told a fade is owed.
 *  Its {@link viewKeyOf} is `state`'s. */
export function readingLodState(state: LodState): LodState {
  const heldView = (state as ViewRecords)[HELD_VIEW];
  const reading: LodState & ViewRecords = {
    rungOf: state.rungOf,
    skips: state.skips,
    collapsedAbove: state.collapsedAbove,
    size: state.size,
    skipping: state.skipping,
    rungs: state.rungs,
    ...(state.paintedOver ? { paintedOver: state.paintedOver } : {}),
    ...(state.overPaints ? { overPaints: state.overPaints } : {}),
    ...(state.generation ? { generation: state.generation } : {}),
    ...(state.fading ? { fading: state.fading } : {}),
    ...(state.snapshotPicks ? { snapshotPicks: state.snapshotPicks } : {}),
    ...(state.within ? {
      within: (viewId: string) => readingLodState(heldView?.(viewId) ?? createLodState()),
      keepWithin() {},
    } : {}),
    [HELD_VIEW]: heldView,
    keep() {},
    begin: (key) => {
      const held = state.begin(key);
      return { prev: held.prev, ...(held.fadeOf ? { fadeOf: held.fadeOf } : {}), replay: true, record() {}, end() {} };
    },
  };
  Object.defineProperty(reading, READS, { value: viewKeyOf(state) });
  return reading;
}

let generations = 0;

/** A generation no record has had, later than every one given before: what caches on one may be handed another record. */
export function nextLodGeneration(): number {
  return ++generations;
}

/** A view's record of the rung each node showed in its last walk, per walk key, for hysteresis. */
export function createLodState(): LodState {
  return lodStateWith(createEmitter());
}

/** A record whose fades are told to `owed`, which the views within it share. */
function lodStateWith(owed: Emitter): LodState & ViewRecords {
  const walks = new Map<string, Map<string, LodPick>>();
  const fades = new Map<string, Map<string, LodFade>>();
  const overs = new Map<string, Map<string, readonly DrawCommand[]>>();
  /** Those of `overs` no index boxes. */
  const loose = new Map<string, Map<string, readonly DrawCommand[]>>();
  const inner = new Map<string, LodState>();
  /** Views only a reading has asked for. */
  const reserved = new Map<string, LodState>();
  // A record with no walk yet answers as every such record does, so all of them may say 0.
  let generation = 0;
  const find = (id: string): LodPick | undefined => {
    for (const m of walks.values()) {
      const p = m.get(id);
      if (p !== undefined) return p;
    }
    return undefined;
  };
  function* ownedPicks(): Iterable<readonly [string, LodPick]> {
    const seen = walks.size > 1 ? new Set<string>() : undefined;
    for (const map of walks.values()) {
      for (const entry of map) {
        if (seen?.has(entry[0])) continue;
        seen?.add(entry[0]);
        yield entry;
      }
    }
  }
  return {
    rungOf: (id) => find(id)?.rung,
    skips: (id) => find(id)?.skip === true,
    collapsedAbove(ancestors) {
      if (walks.size === 0) return null;
      // Outermost first: a collapsed group hides every collapsed group inside it.
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const id = ancestors[i]!.id;
        if (find(id)?.skip === true) return id;
      }
      return null;
    },
    paintedOver(id) {
      for (const m of overs.values()) {
        const commands = m.get(id);
        if (commands !== undefined) return commands;
      }
      return undefined;
    },
    *overPaints() {
      for (const m of loose.values()) yield* m;
    },
    size() {
      let n = 0;
      for (const m of walks.values()) n += m.size;
      return n;
    },
    generation: () => generation,
    fading: () => fades.size > 0,
    subscribe: owed.subscribe,
    *skipping() {
      for (const [id, pick] of ownedPicks()) if (pick.skip) yield [id, pick.rung];
    },
    *rungs() {
      for (const [id, pick] of ownedPicks()) if (pick.skip || pick.rung !== 'full') yield [id, pick.rung, pick.skip];
    },
    keep(keys) {
      const kept = new Set(keys);
      for (const held of [walks, overs, loose, fades]) for (const key of [...held.keys()]) if (!kept.has(key) && held.delete(key)) generation = nextLodGeneration();
      for (const s of inner.values()) s.keep(kept);
    },
    [HELD_VIEW](viewId) {
      let s = inner.get(viewId) ?? reserved.get(viewId);
      if (s === undefined) reserved.set(viewId, s = lodStateWith(owed));
      return s;
    },
    within(viewId) {
      let s = inner.get(viewId);
      if (s === undefined) {
        inner.set(viewId, s = reserved.get(viewId) ?? lodStateWith(owed));
        reserved.delete(viewId);
      }
      return s;
    },
    keepWithin(viewIds) {
      const kept = new Set(viewIds);
      for (const held of [inner, reserved]) for (const id of [...held.keys()]) if (!kept.has(id)) held.delete(id);
    },
    snapshotPicks(ids) {
      const own = new Map<string, LodPick>();
      for (const id of ids) {
        for (const [key, walk] of walks) {
          const pick = walk.get(id);
          if (pick === undefined) continue;
          own.set(id, paintedLodPick(pick, fades.get(key)?.get(id)));
          break;
        }
      }
      const views = new Map<string, LodPicksByView>();
      for (const [id, state] of inner) {
        const snapshot = state.snapshotPicks?.(ids);
        if (snapshot) views.set(id, snapshot);
      }
      return (viewId, id) => viewId === null ? own.get(id) : views.get(viewId)?.(null, id);
    },
    begin(key) {
      const before = walks.get(key);
      const next = new Map<string, LodPick>();
      let over: Map<string, readonly DrawCommand[]> | null = null;
      let unboxed: Map<string, readonly DrawCommand[]> | null = null;
      let moved = false;
      const fadesBefore = fades.get(key);
      let fading: Map<string, LodFade> | null = null;
      return {
        fadeOf: (id) => fadesBefore?.get(id),
        recordFade: (id, fade) => { (fading ??= new Map()).set(id, fade); },
        prev: (id) => before?.get(id),
        record: (id, pick) => {
          const was = before?.get(id);
          if (was !== pick && (was?.rung !== pick.rung || was.skip !== pick.skip)) moved = true;
          next.set(id, pick);
        },
        recordOver: (id, commands, indexed) => {
          (over ??= new Map()).set(id, commands);
          if (indexed === true) unboxed?.delete(id);
          else (unboxed ??= new Map()).set(id, commands);
        },
        end: () => {
          const replaced = walks.get(key);
          if (moved || replaced !== before || next.size !== (replaced?.size ?? 0)) generation = nextLodGeneration();
          if (fading === null) fades.delete(key);
          else fades.set(key, fading);
          if (over === null) overs.delete(key);
          else overs.set(key, over);
          if (!unboxed?.size) loose.delete(key);
          else loose.set(key, unboxed);
          if (next.size === 0) walks.delete(key);
          else walks.set(key, next);
          if (fading !== null) owed.emit();
        },
      };
    },
  };
}
