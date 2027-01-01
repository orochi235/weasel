import { createEmitter, sameList } from '@weasel-js/registry';
import { each } from './engine/table';
import { quietRegistry, teardownRegistry } from './teardown';
import { stateOf, type Target } from './target';
import { createTargetTable, type TargetTable } from './targetTable';

/** Which of a node's two per-anchor color arrays an override applies to. */
export type VertexColorChannel = 'fill' | 'stroke';

/** Function-form override: receives the consumer-supplied base color
 *  array and the current animation timestamp (ms, from the animator's
 *  clock). Returns a flat RGBA float array (values in 0..1, matching
 *  the renderer's `stroke.vertexColors` / `PathDrawCommand.vertexColors`
 *  color space) of the same length as `base`. */
export type ColorOverrideFn = (base: readonly number[], tMs: number) => number[];

/** Either a static per-anchor RGBA float array (0..1) or a function-form
 *  override (see {@link ColorOverrideFn}). */
export type ColorOverride = readonly number[] | ColorOverrideFn;

interface NodeOverrides {
  fill?: ColorOverride;
  stroke?: ColorOverride;
}

/** One node and channel's row in the table of colors as long as its own. */
interface ColorSlot {
  readonly table: TargetTable;
  readonly row: number;
  readonly length: number;
  /** False until an animation commits, and again once what it painted is dropped. */
  painted: boolean;
  /** The row last sampled for the version while it was moving. */
  sampled: number[] | undefined;
}

/** Every slot of one length: a table whose rows are that many numbers, and who holds each row. */
interface ColorTable {
  readonly table: TargetTable;
  readonly rows: (ColorSlot | undefined)[];
}

type NodeSlots = Partial<Record<VertexColorChannel, ColorSlot>>;

/** Per-node, per-channel store of color overrides. Attached to `useAnimator` as
 *  `animator.colorOverrides`; painted onto scene nodes by `<SceneCanvas animator>`
 *  and onto a `createPathLayer`'s nodes by its `colorOverrides` option. */
export class ColorOverrideRegistry {
  private readonly map = new Map<string, NodeOverrides>();
  private readonly slots = new Map<string, NodeSlots>();
  private readonly tables = new Map<number, ColorTable>();
  private readonly listeners = createEmitter();
  private _version = 0;
  private quiet = false;

  /** Paints `override` over `id`'s `channel`. An array is kept as it is now: edited in place
   *  afterward, it is set again to repaint. */
  set(id: string, channel: VertexColorChannel, override: ColorOverride): void {
    let entry = this.map.get(id);
    if (!entry) {
      entry = {};
      this.map.set(id, entry);
    }
    const held = entry[channel];
    if (held !== undefined && sameOverride(held, override)) return;
    // Kept as given now: an array the caller goes on editing in place is set again to repaint.
    entry[channel] = typeof override === 'function' ? override : override.slice();
    this.changed();
  }

  /** Drops `id`'s override on `channel`, and the colors a finished or canceled animation on its
   *  {@link target} left painted. An animation still running goes on. */
  clear(id: string, channel: VertexColorChannel): void {
    // Everything goes before anyone hears of it, so what a subscriber paints in reply stays.
    const released = this.drops(id, channel);
    const entry = this.map.get(id);
    const removed = entry !== undefined && Object.hasOwn(entry, channel);
    if (removed) {
      delete entry[channel];
      if (!entry.fill && !entry.stroke) this.map.delete(id);
    }
    if (released || removed) this.changed();
  }

  /** Drops only what `set` stored for `id`'s `channel`, leaving the colors its {@link target}
   *  holds; what they are then paints. */
  unset(id: string, channel: VertexColorChannel): void {
    const entry = this.map.get(id);
    if (entry === undefined || !Object.hasOwn(entry, channel)) return;
    delete entry[channel];
    if (!entry.fill && !entry.stroke) this.map.delete(id);
    this.changed();
  }

  /** Drops every override from `set`, and every resting target's colors; one notification follows. */
  clearAll(): void {
    let released = false;
    for (const [id, node] of [...this.slots]) {
      for (const channel of Object.keys(node) as VertexColorChannel[]) released = this.drops(id, channel) || released;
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
    const slots = [...this.tables.values()].flatMap((at) => at.rows.flatMap((slot) => slot ?? []));
    const changed = this.map.size > 0 || slots.some(paints);
    const targets = slots.map((slot) => slot.table.target(slot.row));
    for (const target of targets) stateOf(target).closed = true;
    each([
      () => each(targets, (target) => target.stop()),
      () => each([...this.tables.values()].flatMap((at) => at.rows.flatMap((slot) => slot ?? [])), (slot) => this.drop(slot)),
      () => {
        this.slots.clear();
        this.map.clear();
        if (changed) {
          this._version++;
          if (notify && !this.quiet) this.listeners.emit();
        }
      },
    ], (step) => step());
  }

  /** What `set` stored for `id`'s `channel`; failing that, the colors its {@link target} paints. */
  get(id: string, channel: VertexColorChannel): ColorOverride | undefined {
    const override = this.map.get(id)?.[channel];
    if (override !== undefined) return override;
    const slot = this.slots.get(id)?.[channel];
    return paints(slot) ? shownOf(slot) : undefined;
  }

  /** Whether anything paints over `id`, on either channel: an override from `set`, or a target
   *  an animation has committed. A target asked for and never moved does not count. */
  has(id: string): boolean {
    if (this.map.has(id)) return true;
    const node = this.slots.get(id);
    return node !== undefined && (paints(node.fill) || paints(node.stroke));
  }

  /** IDs currently painted by an override, including IDs outside the scene. */
  *paintedIds(): IterableIterator<string> {
    yield* this.map.keys();
    for (const id of this.slots.keys()) if (!this.map.has(id) && this.has(id)) yield id;
  }

  /**
   * The {@link Target} for `id`'s colors on `channel`: `length` numbers, flat RGBA per anchor.
   * Every caller for one node and channel gets the same one, so their animations add. The
   * registry holds its committed colors and nothing writes the scene.
   *
   * What it paints: with no override from `set`, its colors in place of the painter's own; over
   * one, only what its animations have left to travel, added on top. Ask again for each
   * animation rather than keeping it: {@link release} and {@link clear} drop a resting one, and
   * the target it had throws from then on.
   */
  target(id: string, channel: VertexColorChannel, length: number): Target<number[]> {
    if (!(length > 0) || length % 4 !== 0) {
      throw new Error(`vertex colors: length ${length} must be a positive multiple of 4`);
    }
    const held = this.slots.get(id)?.[channel];
    if (held?.length === length) return held.table.target(held.row);
    if (held) {
      if (held.table.target(held.row).active) {
        throw new Error(`vertex colors: ${id}'s ${channel} is moving as ${held.length} numbers, not ${length}`);
      }
      // The colors the old slot left painted are gone: what paints there now is the painter's own.
      // Its subscribers hear that before anything is installed, and may install a slot themselves.
      if (this.drops(id, channel)) {
        this.changed();
        return this.target(id, channel, length);
      }
    }
    let node = this.slots.get(id);
    const at = this.tableOf(length);
    const row = at.table.add(new Float64Array(length));
    const slot: ColorSlot = { table: at.table, row, length, painted: false, sampled: undefined };
    at.rows[row] = slot;
    if (!node) {
      node = {};
      this.slots.set(id, node);
    }
    node[channel] = slot;
    return at.table.target(row);
  }

  /** How many numbers `id`'s {@link target} on `channel` holds, or undefined where none is held. */
  lengthOf(id: string, channel: VertexColorChannel): number | undefined {
    return this.slots.get(id)?.[channel]?.length;
  }

  private tableOf(length: number): ColorTable {
    const held = this.tables.get(length);
    if (held) return held;
    const rows: (ColorSlot | undefined)[] = [];
    const table = createTargetTable({
      axes: length,
      set: (row) => {
        const slot = rows[row];
        if (slot) slot.painted = true;
        // An animation's commit repaints through onTick; a bare one has nothing else to.
        if (table.target(row).active) this._version++;
        else this.changed();
      },
      show: () => {
        this._version++;
      },
    });
    const made = { table, rows };
    this.tables.set(length, made);
    return made;
  }

  private drop(slot: ColorSlot): void {
    const at = this.tables.get(slot.length)!;
    at.rows[slot.row] = undefined;
    slot.table.remove(slot.row);
    if (slot.table.size === 0) this.tables.delete(slot.length);
  }

  /** Drops the colors `id`'s {@link target} on `channel` left painted, unless an animation is
   *  still moving it. An override from `set` stays. */
  release(id: string, channel: VertexColorChannel): void {
    if (this.drops(id, channel)) this.changed();
  }

  /** Drops `id`'s resting slot on `channel` without telling anyone; answers whether it painted. */
  private drops(id: string, channel: VertexColorChannel): boolean {
    const node = this.slots.get(id);
    const slot = node?.[channel];
    if (!node || !slot || slot.table.target(slot.row).active) return false;
    delete node[channel];
    if (!node.fill && !node.stroke) this.slots.delete(id);
    this.drop(slot);
    return slot.painted;
  }

  /**
   * The colors to paint on `id`'s `channel`, given the colors the painter would otherwise paint
   * and the frame's timestamp. A layer that cannot apply leaves the one under it showing:
   *
   * - A function override needs `base` and must return an array of its length; given no `base` it
   *   is passed over, and one returning another length gives `base`.
   * - With no override to apply, a {@link target} that paints gives its colors, unless `base` is
   *   given at another length, as from colors left over an anchor count since changed; then `base`.
   * - Over an override, a target in motion adds what it has left to travel.
   */
  resolve(
    id: string,
    channel: VertexColorChannel,
    base: readonly number[] | undefined,
    tMs: number,
  ): readonly number[] | undefined {
    const override = this.map.get(id)?.[channel];
    const under = override === undefined || (typeof override === 'function' && base === undefined)
      ? undefined
      : typeof override === 'function' ? this.apply(override, base!, tMs) : override;
    // Looked up after the override ran: it may have released the slot or asked for another.
    const slot = this.slots.get(id)?.[channel];
    if (under === undefined) {
      return paints(slot) && (base === undefined || base.length === slot.length) ? shownOf(slot) : base;
    }
    if (!paints(slot) || under.length !== slot.length || !slot.table.target(slot.row).active) return under;
    const { shown, committed } = slot.table;
    const at = slot.row * slot.length;
    return under.map((x, i) => x + shown[at + i]! - committed[at + i]!);
  }

  private apply(override: ColorOverrideFn, base: readonly number[], tMs: number): readonly number[] {
    const result = override(base, tMs);
    return result.length === base.length ? result : base;
  }

  /** Calls `listener` after a `set`, `clear`, or release changes what paints; an animation's
   *  frames reach a painter through `animator.onTick` instead. Returns an unsubscribe. */
  subscribe(listener: () => void): () => void {
    return this.listeners.subscribe(listener);
  }

  /** A number that changes whenever what paints may have: a `set`, `clear` or release, a frame,
   *  or an animation starting or ending on a target between frames. */
  version(): number {
    for (const at of this.tables.values()) {
      for (const slot of at.rows) {
        if (!slot) continue;
        if (sampleColor(slot)) this._version++;
      }
    }
    return this._version;
  }

  private changed(): void {
    this._version++;
    if (!this.quiet) this.listeners.emit();
  }
}

/** An empty {@link ColorOverrideRegistry}. */
export function createColorOverrideRegistry(): ColorOverrideRegistry {
  return new ColorOverrideRegistry();
}

function sampleColor(slot: ColorSlot): boolean {
  if (!slot.table.target(slot.row).active) {
    if (!slot.sampled) return false;
    slot.sampled = undefined;
    return true;
  }
  if (!slot.sampled) {
    slot.sampled = shownOf(slot);
    return true;
  }
  const { shown } = slot.table;
  const start = slot.row * slot.length;
  let changed = false;
  for (let i = 0; i < slot.length; i++) {
    const value = shown[start + i]!;
    if (Object.is(slot.sampled[i], value)) continue;
    changed = true;
    slot.sampled[i] = value;
  }
  return changed;
}

/** Whether `slot` paints: an animation committed it, or one moves it now, as a hold or a coast
 *  that commits nothing does from the moment it opens. */
function paints(slot: ColorSlot | undefined): slot is ColorSlot {
  return slot !== undefined && (slot.painted || slot.table.target(slot.row).active);
}

/** The colors `slot`'s row shows now. */
function shownOf(slot: ColorSlot): number[] {
  const { shown } = slot.table;
  const at = slot.row * slot.length;
  const out = new Array<number>(slot.length);
  for (let i = 0; i < out.length; i++) out[i] = shown[at + i]!;
  return out;
}

/** Whether two overrides paint alike: one function, or arrays of the same numbers. */
function sameOverride(a: ColorOverride, b: ColorOverride): boolean {
  if (typeof a === 'function' || typeof b === 'function') return a === b;
  return sameList(a, b, Object.is);
}
