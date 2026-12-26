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

interface Pooled extends EffectTarget {
  readonly opaque: boolean;
  used: Record<FrameKind, boolean>;
  borrowed: boolean;
}

export class EffectTargets {
  private all: Pooled[] = [];
  private free: Pooled[] = [];
  /** At a tile bake's start: how many targets there were, and which the last frame borrowed. */
  private bakeMark: { made: number; borrowed: boolean[] } | null = null;
  private frame: FrameKind = 'color';
  private idIdle = 0;

  constructor(private readonly gpu: GpuDevice) {}

  /** True once anything has been allocated — what a test asks instead of
   *  reaching for the private arrays. */
  get allocated(): boolean {
    return this.all.length > 0;
  }

  /** Borrow a target sized `width` × `height` device pixels, with an id
   *  attachment when `ids` is set, and color with no alpha (`GpuTargetDesc.opaque`) when `opaque` is. */
  acquire(width: number, height: number, ids = false, opaque = false): EffectTarget {
    const i = this.free.findIndex((t) => t.width === width && t.height === height
      && (t.target.ids !== null) === ids && t.opaque === opaque);
    const target = i >= 0 ? this.free.splice(i, 1)[0] : this.create(width, height, ids, opaque);
    target.borrowed = true;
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
    this.frame = frame;
    this.all = kept;
    this.free = [...kept];
  }

  /** Open a tile bake, which draws between frames: no frame's `reclaim` follows it to take back
   *  what it borrowed or free what it made. */
  beginBake(): void {
    this.bakeMark = { made: this.all.length, borrowed: this.all.map((t) => t.borrowed) };
  }

  /** End a tile bake: take back what it still has on loan, as after a throw, and free what it made. */
  endBake(): void {
    const mark = this.bakeMark;
    if (!mark) return;
    this.bakeMark = null;
    for (const t of this.all.slice(mark.made)) this.gpu.deleteTarget(t.target);
    this.all.length = mark.made;
    this.all.forEach((t, i) => { t.borrowed = mark.borrowed[i]!; });
    this.free = [...this.all];
  }

  /** Drop every buffer. Called on dispose and on context loss, where the
   *  handles are already invalid and only the bookkeeping has to go. */
  releaseAll(): void {
    for (const t of this.all) this.gpu.deleteTarget(t.target);
    this.all = [];
    this.free = [];
    this.bakeMark = null;
  }

  private create(width: number, height: number, ids: boolean, opaque: boolean): Pooled {
    const target = this.gpu.createTarget({ width, height, stencil: true, ids, filter: 'linear', ...(opaque && { opaque }) });
    const made: Pooled = { target, width, height, opaque, used: { color: false, id: false }, borrowed: false };
    this.all.push(made);
    return made;
  }
}
