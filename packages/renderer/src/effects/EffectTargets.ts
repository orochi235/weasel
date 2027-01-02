/**
 * Offscreen color buffers for effect passes, pooled per renderer by size.
 * Nothing is allocated until a group with effects asks for one. A group's
 * buffer covers only what its effects read and change inside the target it
 * joins (`effectsWindow`), so sizes vary from group to group. A buffer stays
 * pooled while either kind of frame still uses it.
 *
 * Clips and even-odd fills live in the stencil buffer, and an offscreen target
 * does not share the canvas's, so every target here has a stencil of its own.
 *
 * An id frame's targets also hold an id attachment (`ids`), drawn to beside
 * the color; one asked for with ids is never handed out for one without. The
 * root of an id frame over an opaque canvas is `opaque` too, and is likewise
 * handed out only for its own kind.
 *
 * Making a target first frees released ones until it fits under `maxBytes`. A
 * target on loan is never freed, so a frame holds at most the cap plus what it
 * has on loan. Which go first is `evictionOrder`.
 */

import type { GpuDevice, GpuTarget } from '../gpu/types';

export interface EffectTarget {
  /** Its color, sampled bilinear, and its id attachment for a target
   *  acquired with ids. */
  readonly target: GpuTarget;
  readonly width: number;
  readonly height: number;
}

type FrameKind = 'color' | 'id';
const ID_IDLE_FRAMES = 4;
const MAX_POOL_BYTES = 256 * 1024 * 1024;

/** How often a frame borrowed each size, by `sizeKey`. */
type Uses = Map<number, number>;

const sizeKey = (width: number, height: number, ids: boolean, opaque: boolean): number =>
  (width * 0x10000 + height) * 4 + (ids ? 2 : 0) + (opaque ? 1 : 0);

interface Pooled extends EffectTarget {
  readonly key: number;
  used: Record<FrameKind, boolean>;
  borrowed: boolean;
}

export class EffectTargets {
  private all: Pooled[] = [];
  /** Those not on loan, the one released longest ago first. */
  private free: Pooled[] = [];
  /** At a tile bake's start: the targets there were, each with whether the last frame borrowed it. */
  private bakeMark: Map<Pooled, boolean> | null = null;
  private frame: FrameKind = 'color';
  private idIdle = 0;
  /** What this frame has borrowed so far, and what the last of each kind did. */
  private uses: Uses = new Map();
  private readonly lastUses: Record<FrameKind, Uses> = { color: new Map(), id: new Map() };

  constructor(private readonly gpu: GpuDevice, private readonly maxBytes = MAX_POOL_BYTES) {}

  /** True once anything has been allocated — what a test asks instead of
   *  reaching for the private arrays. */
  get allocated(): boolean {
    return this.all.length > 0;
  }

  /** Borrow a target sized `width` × `height` device pixels, with an id
   *  attachment when `ids` is set, and color with no alpha (`GpuTargetDesc.opaque`) when `opaque` is. */
  acquire(width: number, height: number, ids = false, opaque = false): EffectTarget {
    const key = sizeKey(width, height, ids, opaque);
    const i = this.free.findIndex((t) => t.key === key);
    const target = i >= 0 ? this.free.splice(i, 1)[0] : this.create(key, width, height, ids, opaque);
    target.borrowed = true;
    this.uses.set(key, (this.uses.get(key) ?? 0) + 1);
    return target;
  }

  /** Hand one back. */
  release(target: EffectTarget): void {
    this.free.push(target as Pooled);
  }

  /** At the start of a frame: take back every target still out on loan — a
   *  frame that threw inside a group with effects never released the one it
   *  was drawing into — and retire targets neither kind of recent frame borrowed. */
  reclaim(frame: FrameKind = 'color'): void {
    this.idIdle = frame === 'id' ? 0 : this.idIdle + 1;
    const kept: Pooled[] = [];
    for (const t of this.all) {
      if (this.frame === 'color') t.used.color = t.borrowed;
      else t.used.id = t.borrowed;
      t.borrowed = false;
      if (this.idIdle >= ID_IDLE_FRAMES) t.used.id = false;
      if (t.used.color || t.used.id) kept.push(t);
      else this.gpu.deleteTarget(t.target);
    }
    this.lastUses[this.frame] = this.uses;
    this.uses = new Map();
    this.frame = frame;
    this.all = kept;
    this.freeAll();
  }

  /** Open a tile bake, which draws between frames: no frame's `reclaim` follows it to take back
   *  what it borrowed or free what it made. */
  beginBake(): void {
    this.bakeMark = new Map(this.all.map((t) => [t, t.borrowed]));
  }

  /** End a tile bake: take back what it still has on loan, as after a throw, and free what it made. */
  endBake(): void {
    const mark = this.bakeMark;
    if (!mark) return;
    this.bakeMark = null;
    const kept: Pooled[] = [];
    for (const t of this.all) {
      const borrowed = mark.get(t);
      if (borrowed === undefined) this.gpu.deleteTarget(t.target);
      else {
        t.borrowed = borrowed;
        kept.push(t);
      }
    }
    this.all = kept;
    this.freeAll();
  }

  /** Drop every buffer. Called on dispose and on context loss, where the
   *  handles are already invalid and only the bookkeeping has to go. */
  releaseAll(): void {
    for (const t of this.all) this.gpu.deleteTarget(t.target);
    this.all = [];
    this.free = [];
    this.bakeMark = null;
  }

  /** Make every pooled target free, those on loan as the last released. */
  private freeAll(): void {
    const pooled = new Set(this.all);
    const free = this.free.filter((t) => pooled.delete(t));
    this.free = [...free, ...pooled];
  }

  /** The released targets in the order to free them for one of size `key`. A size the last frame drew too says the
   *  scene is repeating itself: what this frame is done with goes first, then what it has yet to draw, then what it has drawn
   *  and will again, each with the latest released first, as that is needed again last; oldest first would free every
   *  target just before its use.
   *  A new size says the scene has changed, and the oldest are the last frame's leavings. */
  private evictionOrder(key: number): Pooled[] {
    const last = this.lastUses[this.frame];
    if (!last.has(key)) return [...this.free];
    const tiers: [done: Pooled[], ahead: Pooled[], recurring: Pooled[]] = [[], [], []];
    for (let i = this.free.length - 1; i >= 0; i--) {
      const t = this.free[i]!;
      const uses = this.uses.get(t.key) ?? 0;
      tiers[uses >= (last.get(t.key) ?? 0) ? 0 : uses === 0 ? 1 : 2].push(t);
    }
    return tiers.flat();
  }

  /** Free released targets until `bytes` more, for one of size `key`, fit under the cap or none is left. */
  private makeRoom(key: number, bytes: number): void {
    let over = bytes - this.maxBytes;
    for (const t of this.all) over += t.target.bytes;
    if (over <= 0) return;
    const gone = new Set<Pooled>();
    for (const t of this.evictionOrder(key)) {
      if (over <= 0) break;
      over -= t.target.bytes;
      this.gpu.deleteTarget(t.target);
      gone.add(t);
    }
    this.free = this.free.filter((t) => !gone.has(t));
    this.all = this.all.filter((t) => !gone.has(t));
  }

  private create(key: number, width: number, height: number, ids: boolean, opaque: boolean): Pooled {
    // Color and stencil, and the ids beside them, at four bytes a pixel each.
    this.makeRoom(key, width * height * (ids ? 12 : 8));
    const target = this.gpu.createTarget({ width, height, stencil: true, ids, filter: 'linear', ...(opaque && { opaque }) });
    const made: Pooled = { key, target, width, height, used: { color: false, id: false }, borrowed: false };
    this.all.push(made);
    return made;
  }
}
