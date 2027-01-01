import { createEmitter, deepEqual } from '@weasel-js/registry';
import { each } from './engine/table';
import { quietRegistry, teardownRegistry } from './teardown';
import { createTarget, stateOf, type Target } from './target';

/** A stroke trim's window edges as fractions of the path, as `Stroke.trim`'s bare numbers are:
 *  of the length or the anchor range, by the stroke's own `pace`. An edge left out keeps the
 *  stroke's own. */
export interface TrimOverride {
  start?: number;
  end?: number;
}

/** One edge of a trim window. */
export type TrimEdge = 'start' | 'end';

const EDGES: readonly TrimEdge[] = ['start', 'end'];

/** One node and edge's target, and whether what it holds is painted. */
interface EdgeSlot {
  target: Target<number>;
  value: number;
  /** False until an animation commits. */
  painted: boolean;
  /** The value last sampled for the version while the slot was moving. */
  sampled: number | undefined;
  released: boolean;
  /** Committed bare, with nothing moving it: subscribers hear of it once the commit has shown it. */
  bare: boolean;
}

type NodeSlots = Partial<Record<TrimEdge, EdgeSlot>>;

/** Per-node, per-edge store of stroke trim overrides. Attached to `useAnimator` as
 *  `animator.trimOverrides`; painted onto scene nodes by `<SceneCanvas animator>`. Picking reads
 *  the authored `Stroke.trim` and never these. */
export class TrimOverrideRegistry {
  private readonly map = new Map<string, TrimOverride>();
  private readonly slots = new Map<string, NodeSlots>();
  private readonly listeners = createEmitter();
  private _version = 0;
  private quiet = false;

  /** Paints `override`'s edges over `id`'s trim. One giving neither edge drops `id`'s override
   *  from `set`, as nothing then paints; its targets stay. */
  set(id: string, override: TrimOverride): void {
    if (override.start === undefined && override.end === undefined) {
      if (this.map.delete(id)) this.changed();
      return;
    }
    const held = this.map.get(id);
    if (held && deepEqual(held, override, { undefinedAsAbsent: true })) return;
    this.map.set(id, { ...override });
    this.changed();
  }

  /** Drops `id`'s override, and the edges a finished or canceled animation on its
   *  {@link target}s left painted. An animation still running goes on. */
  clear(id: string): void {
    // Everything goes before anyone hears of it, so what a subscriber paints in reply stays.
    let released = false;
    for (const edge of EDGES) released = this.drops(id, edge) || released;
    if (this.map.delete(id) || released) this.changed();
  }

  /** Drops every override from `set`, and every resting target's value; one notification follows. */
  clearAll(): void {
    let released = false;
    for (const [id, node] of [...this.slots]) {
      for (const edge of Object.keys(node) as TrimEdge[]) released = this.drops(id, edge) || released;
    }
    const removed = this.map.size > 0;
    this.map.clear();
    if (released || removed) this.changed();
  }

  [quietRegistry](run: () => void): void {
    const quiet = this.quiet;
    this.quiet = true;
    try { run(); } finally { this.quiet = quiet; }
  }

  [teardownRegistry](notify: boolean): void {
    const slots = [...this.slots.values()].flatMap((node) => EDGES.flatMap((edge) => node[edge] ?? []));
    const changed = this.map.size > 0 || slots.some((slot) => slot.painted || slot.target.active);
    for (const { target } of slots) stateOf(target).closed = true;
    each([
      () => each(slots, ({ target }) => target.stop()),
      () => {
        for (const node of this.slots.values()) for (const edge of EDGES) {
          const slot = node[edge];
          if (!slot) continue;
          stateOf(slot.target).closed = true;
          slot.released = true;
        }
        this.slots.clear();
        this.map.clear();
        if (changed) {
          this._version++;
          if (notify && !this.quiet) this.listeners.emit();
        }
      },
    ], (step) => step());
  }

  /** What paints on `id`'s edges now: see {@link resolve}. */
  get(id: string): TrimOverride | undefined {
    return this.resolve(id);
  }

  /** Whether anything paints over `id`'s trim: an override from `set`, or a target an
   *  animation has committed. A target asked for and never moved does not count. */
  has(id: string): boolean {
    if (this.map.has(id)) return true;
    const node = this.slots.get(id);
    return node !== undefined && (paints(node.start) || paints(node.end));
  }

  /** IDs currently painted by an override, including IDs outside the scene. */
  *paintedIds(): IterableIterator<string> {
    yield* this.map.keys();
    for (const id of this.slots.keys()) if (!this.map.has(id) && this.has(id)) yield id;
  }

  /**
   * The {@link Target} for `id`'s `edge`, committed at the whole stroke's (`start` 0, `end` 1)
   * until something moves it. Every caller for one node and edge gets the same one, so their
   * animations add. The registry holds its committed value and nothing writes the scene.
   *
   * What it paints, on its own edge only: with no override from `set` on that edge, its value in
   * place of the stroke's own; over one, only what its animations have left to travel, added on
   * top. Ask again for each animation rather than keeping it: {@link release} and {@link clear}
   * drop a resting one, and the target it had throws from then on.
   */
  target(id: string, edge: TrimEdge): Target<number> {
    let node = this.slots.get(id);
    const held = node?.[edge];
    if (held) return held.target;
    const state: Omit<EdgeSlot, 'target'> = { value: edge === 'start' ? 0 : 1, painted: false, sampled: undefined, released: false, bare: false };
    const live = (): void => {
      if (state.released) throw new Error(`trim overrides: ${id}'s ${edge} target was released`);
    };
    const target = createTarget<number>({
      get: () => { live(); return state.value; },
      set: (value) => {
        live();
        state.value = value;
        state.painted = true;
        this._version++;
        // An animation's commit repaints through onTick; a bare one has nothing else to, and
        // tells subscribers from `show`, which `commit` calls after its last read of the target.
        if (!target.active) state.bare = true;
      },
      show: () => {
        this._version++;
        if (!state.bare) return;
        state.bare = false;
        this.changed();
      },
    });
    if (!node) {
      node = {};
      this.slots.set(id, node);
    }
    node[edge] = Object.assign(state, { target });
    return target;
  }

  /** Drops the value `id`'s {@link target} on `edge` left painted, unless an animation is still
   *  moving it. An override from `set` stays. */
  release(id: string, edge: TrimEdge): void {
    if (this.drops(id, edge)) this.changed();
  }

  /** Drops `id`'s resting slot on `edge` without telling anyone; answers whether it painted. */
  private drops(id: string, edge: TrimEdge): boolean {
    const node = this.slots.get(id);
    const slot = node?.[edge];
    if (!node || !slot || slot.target.active) return false;
    delete node[edge];
    if (!node.start && !node.end) this.slots.delete(id);
    slot.released = true;
    stateOf(slot.target).closed = true;
    return slot.painted;
  }

  /**
   * The edges to paint on `id`'s stroke, each on its own: the override from `set` for that
   * edge plus what its {@link target} has left to travel; failing a `set` value, the target's
   * value once an animation has committed it. An edge with neither is left out, so the stroke's
   * own stands. `undefined` when neither edge is overridden.
   */
  resolve(id: string): TrimOverride | undefined {
    const override = this.map.get(id);
    const node = this.slots.get(id);
    const start = edgeOf(override?.start, node?.start);
    const end = edgeOf(override?.end, node?.end);
    if (start === undefined && end === undefined) return undefined;
    return { ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}) };
  }

  /** Calls `listener` after a `set`, `clear`, or release changes what paints; an animation's
   *  frames reach a painter through `animator.onTick` instead. Returns an unsubscribe. */
  subscribe(listener: () => void): () => void {
    return this.listeners.subscribe(listener);
  }

  /** A number that changes whenever what paints may have: a `set`, `clear` or release, a frame,
   *  or an animation starting or ending on a target between frames. */
  version(): number {
    for (const node of this.slots.values()) {
      for (const edge of EDGES) {
        const slot = node[edge];
        if (!slot) continue;
        const value = slot.target.active ? slot.target.read() : undefined;
        if (Object.is(value, slot.sampled)) continue;
        slot.sampled = value;
        this._version++;
      }
    }
    return this._version;
  }

  private changed(): void {
    this._version++;
    if (!this.quiet) this.listeners.emit();
  }
}

/** An empty {@link TrimOverrideRegistry}. */
export function createTrimOverrideRegistry(): TrimOverrideRegistry {
  return new TrimOverrideRegistry();
}

/** Whether `slot` paints: an animation committed it, or one moves it now, as a hold that commits
 *  nothing does from the moment it opens. */
const paints = (slot: EdgeSlot | undefined): boolean => slot !== undefined && (slot.painted || slot.target.active);

/** One edge's painted value: `set`'s plus a moving target's travel, else a painted or held target's. */
function edgeOf(set: number | undefined, slot: EdgeSlot | undefined): number | undefined {
  const painted = paints(slot);
  if (set === undefined) return painted ? slot!.target.read() : undefined;
  return painted && slot!.target.active ? set + slot!.target.read() - slot!.value : set;
}
