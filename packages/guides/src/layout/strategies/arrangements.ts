import type { ContainerBounds } from '@weasel-js/core';

/** One place a child's center goes. */
export interface Slot {
  x: number;
  y: number;
  /** The direction the slot faces, in radians, where the arrangement has one
   *  — outward from the center on a ring. `slotToPose` decides what to do
   *  with it; the default ignores it. */
  angle?: number;
}

/**
 * Where a container's slots are when it holds `count` children, in fill
 * order. Returning fewer than `count` caps the container: `slots` refuses
 * whatever would not fit. The built-in arrangements give a count that is not
 * finite no slots.
 */
export type Arrangement = (bounds: ContainerBounds, count: number) => Slot[];

/** `count`, or none when it is not finite, so no arrangement lays out slots without end. */
const finiteCount = (count: number): number => (Number.isFinite(count) ? count : 0);

/** Options for `rowSlots`. */
export interface RowSlotsOptions {
  /** The axis the row runs along. Default `'x'`. */
  axis?: 'x' | 'y';
  /** Distance between neighboring slots, in world units, the row centered in
   *  the container. Absent, the slots divide the container's length evenly. */
  pitch?: number;
}

/** Slots in a line, centered across the container. */
export function rowSlots(opts: RowSlotsOptions = {}): Arrangement {
  const alongX = opts.axis !== 'y';
  return (bounds, asked) => {
    const count = finiteCount(asked);
    const length = alongX ? bounds.width : bounds.height;
    const pitch = opts.pitch ?? length / Math.max(count, 1);
    const first = length / 2 - (pitch * (count - 1)) / 2;
    const out: Slot[] = [];
    for (let i = 0; i < count; i++) {
      const along = first + i * pitch;
      out.push(
        alongX
          ? { x: bounds.x + along, y: bounds.y + bounds.height / 2 }
          : { x: bounds.x + bounds.width / 2, y: bounds.y + along },
      );
    }
    return out;
  };
}

/** Options for `gridSlots`. */
export interface GridSlotsOptions {
  /** Columns, rounded down; under one, or not finite, the grid has no slots. */
  cols: number;
  /** Rows the grid has before any child needs one, rounded down. Default 1,
   *  as is any count under one. */
  rows?: number;
}

/** Slots at the centers of a grid that fills row by row, adding a row when the
 *  last fills; the rows always divide the container's height. */
export function gridSlots(opts: GridSlotsOptions): Arrangement {
  const cols = Math.floor(opts.cols);
  const least = Math.floor(opts.rows ?? 1);
  return (bounds, asked) => {
    const count = finiteCount(asked);
    if (!(cols >= 1 && cols < Infinity)) return [];
    const rows = Math.max(least >= 1 && least < Infinity ? least : 1, Math.ceil(count / cols));
    const cw = bounds.width / cols;
    const ch = bounds.height / rows;
    const out: Slot[] = [];
    for (let i = 0; i < count; i++) {
      out.push({
        x: bounds.x + ((i % cols) + 0.5) * cw,
        y: bounds.y + (Math.floor(i / cols) + 0.5) * ch,
      });
    }
    return out;
  };
}

/** Options for `ringSlots`. */
export interface RingSlotsOptions {
  /** Angle of the first slot, in radians, 0 pointing along +x and positive
   *  turning toward +y. Default −π/2: the top, on a y-down canvas. */
  start?: number;
  /** How far round the slots run. Default a full turn, which spaces them
   *  evenly; anything less puts a slot on each end of the arc. */
  sweep?: number;
  /** Distance to pull the ring in from the container's edges. Default 0. An
   *  axis too short for it collapses to the container's center line. */
  inset?: number;
}

/** The direction from an ellipse's center to its point at parameter `t`, within half a turn of `t`. */
function outwardAt(rx: number, ry: number, t: number): number {
  if (rx === ry) return t;
  const off = Math.atan2(ry * Math.sin(t), rx * Math.cos(t)) - t;
  return t + off - 2 * Math.PI * Math.round(off / (2 * Math.PI));
}

/** Slots around the ellipse inscribed in the container, each facing outward. */
export function ringSlots(opts: RingSlotsOptions = {}): Arrangement {
  const start = opts.start ?? -Math.PI / 2;
  const sweep = opts.sweep ?? Math.PI * 2;
  const inset = opts.inset ?? 0;
  const closed = Math.abs(sweep) >= Math.PI * 2;
  return (bounds, asked) => {
    const count = finiteCount(asked);
    const rx = Math.max(0, bounds.width / 2 - inset);
    const ry = Math.max(0, bounds.height / 2 - inset);
    const steps = closed ? count : Math.max(count - 1, 1);
    const out: Slot[] = [];
    for (let i = 0; i < count; i++) {
      const t = start + (sweep * i) / steps;
      out.push({
        x: bounds.x + bounds.width / 2 + rx * Math.cos(t),
        y: bounds.y + bounds.height / 2 + ry * Math.sin(t),
        angle: outwardAt(rx, ry, t),
      });
    }
    return out;
  };
}
