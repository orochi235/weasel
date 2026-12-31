import { resolveScreenLength, type CommandStroke } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import {
  PATH_L, PATH_M, pxExtent, pxExtentInFrame, type Affine, type PolygonPath, maxOf, minOf, type Point, type Rect,
  type View,
} from '@weasel-js/geom';
import { linesIn, type AxisLines, type GridLines } from './axes';

/** The strokes of a lattice's three line families. */
export type LatticeStyles = { line: CommandStroke; accent: CommandStroke; sub: CommandStroke };

/** How a lattice divides: accents every N cells, sub-lines per cell. Both
 *  are counts, read as `wholeCount` does, and apply only to an axis with a
 *  pitch. */
export interface LatticeShape {
  accentEvery?: number | undefined;
  subdivisions?: number | undefined;
}

/** Closest, in CSS pixels, a line family is drawn; denser ones are left out. */
const MIN_SCREEN_SPACING = 4;

// Written so a non-finite extent, which a zero view scale gives, fails it too.
export function hasArea(r: Rect): boolean {
  return r.width > 0 && r.height > 0 && Number.isFinite(r.width) && Number.isFinite(r.height);
}

/** `n` rounded down, or 0 where that is under `least` or not finite. */
function wholeCount(n: number | undefined, least: number): number {
  const whole = Math.floor(n ?? 0);
  return Number.isFinite(whole) && whole >= least ? whole : 0;
}

type Axis = 'x' | 'y';
const other = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x');

/**
 * The lines of `lines` inside `b`: sub-lines, cell lines and accents. `b` is
 * in `frame`'s coordinates, which `frame` carries to world; absent, it is
 * world. A line runs across `b`, or across the other axis's range where its
 * pitch is limited to one with length: a range of no length holds a single
 * line, crossed by whole lines as an explicit one is. Lines are a screen pixel wide either way.
 */
export function lattice(
  b: Rect, lines: GridLines, shape: LatticeShape, view: View, styles: LatticeStyles, frame?: Affine,
): DrawCommand[] {
  // Every line runs along one of the lattice's axes, so its width runs along
  // the other, and one pixel of it is that axis's extent.
  const px = frame ? pxExtentInFrame(1, view.scale, frame) : pxExtent(1, view.scale);
  const span = { x: [b.x, b.x + b.width] as const, y: [b.y, b.y + b.height] as const };
  const children: DrawCommand[] = [];

  // The stretch of `axis` a line across it covers.
  const across = (axis: Axis): [number, number] => {
    const a = lines[axis];
    const [lo, hi] = span[axis];
    return a && 'pitch' in a && a.from !== a.to ? [Math.max(lo, a.from), Math.min(hi, a.to)] : [lo, hi];
  };

  const draw = (axis: Axis, at: readonly number[], s: CommandStroke): void => {
    const [lo, hi] = across(other(axis));
    if (!(hi > lo)) return;
    const width = resolveScreenLength(s.width ?? 1, 1) * px[axis];
    for (const p of at) {
      // Measured from the line's start, so a line far from world zero keeps its fraction in float32.
      const [origin, coords] = axis === 'x' ? [{ x: p, y: lo }, [0, 0, 0, hi - lo]] : [{ x: lo, y: p }, [0, 0, hi - lo, 0]];
      const path: PolygonPath = {
        kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L]), coords: new Float32Array(coords), fillRule: 'nonzero', origin,
      };
      children.push({ kind: 'path', path, stroke: { ...s, width } });
    }
  };

  // A pitch's lines `every`-th apart, leaving out each `skipEvery`-th (the
  // ones a coarser family draws), and none once they would sit closer than
  // MIN_SCREEN_SPACING on screen.
  const periodic = (axis: Axis, a: Extract<AxisLines, { pitch: number }>, step: number, skipEvery: number, s: CommandStroke) => {
    if (!(step / px[axis] >= MIN_SCREEN_SPACING)) return;
    const at = linesIn({ ...a, pitch: step }, ...span[axis]);
    draw(axis, skipEvery > 0 ? at.filter((p) => Math.round((p - a.offset) / step) % skipEvery !== 0) : at, s);
  };

  const accentEvery = wholeCount(shape.accentEvery, 1);
  const subdivisions = wholeCount(shape.subdivisions, 2);
  const passes: ((axis: Axis, a: Extract<AxisLines, { pitch: number }>) => void)[] = [
    // Sub-lines first so cell lines paint on top, accents last of all.
    (axis, a) => { if (subdivisions) periodic(axis, a, a.pitch / subdivisions, subdivisions, styles.sub); },
    (axis, a) => periodic(axis, a, a.pitch, accentEvery, styles.line),
    (axis, a) => { if (accentEvery) periodic(axis, a, a.pitch * accentEvery, 0, styles.accent); },
  ];
  for (const pass of passes) {
    for (const axis of ['x', 'y'] as const) {
      const a = lines[axis];
      if (a && 'pitch' in a) pass(axis, a);
    }
  }
  for (const axis of ['x', 'y'] as const) {
    const a = lines[axis];
    // Thinned before the cut to the view, so panning never changes which lines are kept.
    if (a && 'at' in a) draw(axis, linesIn({ at: thinned(a.at, px[axis] * MIN_SCREEN_SPACING) }, ...span[axis]), styles.line);
  }
  return children;
}

/** `at` (ascending) less each line closer than `gap` to the last one kept. */
function thinned(at: readonly number[], gap: number): number[] {
  const out: number[] = [];
  for (const p of at) if (out.length === 0 || p - out[out.length - 1]! >= gap) out.push(p);
  return out;
}

/** The axis-aligned box around `outline`. */
export function outlineBox(outline: readonly Point[]): Rect {
  const x = minOf(outline, (p) => p.x);
  const y = minOf(outline, (p) => p.y);
  return { x, y, width: maxOf(outline, (p) => p.x) - x, height: maxOf(outline, (p) => p.y) - y };
}

/** Where `a` and `b` overlap; no area where they don't. */
export function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, width: Math.min(end(a.x, a.width), end(b.x, b.width)) - x, height: Math.min(end(a.y, a.height), end(b.y, b.height)) - y };
}

// A rect without end on an axis starts at -Infinity and is Infinity wide, which do not sum.
const end = (start: number, size: number): number => (size === Infinity ? Infinity : start + size);
