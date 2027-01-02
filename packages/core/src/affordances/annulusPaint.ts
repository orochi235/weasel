import { DEFAULT_FLATTEN_TOLERANCE_PX, type DrawCommand } from '@weasel-js/renderer';
import type { CommandFill, CommandStroke } from '@weasel-js/paint';
import { PATH_L, PATH_M, PATH_Z, lerp } from '@weasel-js/geom';
import { annulusHasCutout } from './hitAffordanceRegions';
import type { AnnulusRegionShape } from './types';

type Pt = { x: number; y: number };
type Cut = { l: number; r: number; t: number; b: number };

/** Segments around the whole ellipse; 24 a quarter is smooth at typical zooms. */
const ELLIPSE_SAMPLES = 96;

/**
 * The draw commands painting an annulus region: the (contracted) outer ellipse
 * minus the inner rect, in target-local coords carried to the screen
 * by `toScreen`. The fill is the ring split into disjoint pieces, one above the
 * rect, one below and one either side, so it is the ring under either fill rule
 * wherever the rect sits. The stroke is the ring's own outline, a closed contour
 * round each of its parts. Empty when the band collapses.
 */
export function annulusCommands(
  shape: AnnulusRegionShape,
  semiAxes: { rx: number; ry: number },
  insetPx: number,
  toScreen: (x: number, y: number) => [number, number],
  fill: CommandFill | undefined,
  stroke: CommandStroke | undefined,
): DrawCommand[] {
  const { rx, ry } = semiAxes;
  if (rx <= 0 || ry <= 0) return [];
  const { cx, cy } = shape;
  const cut: Cut = {
    l: shape.innerX,
    r: shape.innerX + shape.innerWidth,
    t: shape.innerY,
    b: shape.innerY + shape.innerHeight,
  };
  const [sx, sy] = toScreen(cx, cy);
  const [ux, uy] = toScreen(cx + rx, cy);
  const [vx, vy] = toScreen(cx, cy + ry);
  const radius = Math.hypot(ux - sx, uy - sy, vx - sx, vy - sy);
  const count = Math.max(ELLIPSE_SAMPLES, Math.ceil(Math.PI * Math.sqrt(radius / (2 * DEFAULT_FLATTEN_TOLERANCE_PX))));
  const ellipse: Pt[] = [];
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count;
    ellipse.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  const outline = insetPx > 0 ? insetEllipse(ellipse, toScreen, insetPx) : ellipse;
  if (outline.length < 3) return [];
  const hasCut = annulusHasCutout(shape);
  const out: DrawCommand[] = [];
  if (fill) {
    const pieces = hasCut ? ringPieces(outline, cut) : [outline];
    if (pieces.length > 0) out.push({ kind: 'path', path: polygonOf(pieces, toScreen), fill });
  }
  if (stroke) {
    const contours = hasCut ? ringContours(outline, cut) : [outline];
    if (contours.length > 0) out.push({ kind: 'path', path: polygonOf(contours, toScreen), stroke });
  }
  return out;
}

/** Clip in local coordinates against edges offset by their screen-space distance. */
function insetEllipse(ellipse: Pt[], toScreen: (x: number, y: number) => [number, number], inset: number): Pt[] {
  const screen = ellipse.map(({ x, y }) => toScreen(x, y));
  const [ax, ay] = screen[0]!;
  const [bx, by] = screen[1]!;
  const [cx, cy] = screen[2]!;
  const winding = Math.sign((bx - ax) * (cy - by) - (by - ay) * (cx - bx));
  if (winding === 0) return [];
  let poly = ellipse.map((local, i) => ({ local, screen: screen[i]! }));
  for (let i = 0; i < screen.length && poly.length >= 3; i++) {
    const [x, y] = screen[i]!;
    const [nextX, nextY] = screen[(i + 1) % screen.length]!;
    const dx = nextX - x, dy = nextY - y;
    const limit = inset * Math.hypot(dx, dy);
    const distance = ([px, py]: [number, number]) => winding * (dx * (py - y) - dy * (px - x)) - limit;
    const clipped: typeof poly = [];
    for (let j = 0; j < poly.length; j++) {
      const a = poly[j]!, b = poly[(j + 1) % poly.length]!;
      const da = distance(a.screen), db = distance(b.screen);
      if (da >= 0) clipped.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        clipped.push({
          local: at(a.local, b.local, t),
          screen: [lerp(a.screen[0], b.screen[0], t), lerp(a.screen[1], b.screen[1], t)],
        });
      }
    }
    poly = clipped;
  }
  return poly.map(({ local }) => local);
}

/** The ring as disjoint convex pieces: the ellipse above the cut, below it, and
 *  left and right of it within its rows. */
function ringPieces(ellipse: Pt[], cut: Cut): Pt[][] {
  const rows = (p: Pt[]) => clip(clip(p, 'y', cut.t, false), 'y', cut.b, true);
  return [
    clip(ellipse, 'y', cut.t, true),
    clip(ellipse, 'y', cut.b, false),
    clip(rows(ellipse), 'x', cut.l, true),
    clip(rows(ellipse), 'x', cut.r, false),
  ].filter((p) => p.length >= 3);
}

/** Sutherland–Hodgman against one half-plane: keeps `p[axis] <= v` when `below`, else `>= v`. */
function clip(poly: Pt[], axis: 'x' | 'y', v: number, below: boolean): Pt[] {
  const inside = (p: Pt) => (below ? p[axis] <= v : p[axis] >= v);
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push(at(a, b, (v - a[axis]) / (b[axis] - a[axis])));
  }
  return out;
}

/**
 * The ring's outline, one closed contour per boundary: each run of the ellipse
 * outside the cut, closed along the cut's edge between the points where the run
 * meets it. Both being convex, that edge lies inside the ellipse. Where they do
 * not cross, the ellipse, and the cut with it when it is inside.
 */
function ringContours(ellipse: Pt[], cut: Cut): Pt[][] {
  const { runs, whole } = runsOutside(ellipse, cut);
  if (!whole) return runs.map((run) => [...run, ...cornersBetween(run[run.length - 1]!, run[0]!, cut)]);
  const holed = holds(ellipse, { x: (cut.l + cut.r) / 2, y: (cut.t + cut.b) / 2 });
  return holed ? [ellipse, cornersOf(cut).reverse()] : [ellipse];
}

/** The cut's corners in the order the ellipse's points run. */
function cornersOf({ l, r, t, b }: Cut): Pt[] {
  return [{ x: l, y: t }, { x: r, y: t }, { x: r, y: b }, { x: l, y: b }];
}

/** The cut's corners passed going back along its edge from `from` to `to`, points on that edge. */
function cornersBetween(from: Pt, to: Pt, cut: Cut): Pt[] {
  const w = cut.r - cut.l, h = cut.b - cut.t, round = 2 * (w + h);
  const start = alongCut(from, cut);
  const back = (s: number) => (start - s + round) % round;
  const span = back(alongCut(to, cut));
  return cornersOf(cut)
    .map((p, i) => ({ p, d: back([0, w, w + h, 2 * w + h][i]!) }))
    .filter(({ d }) => d > 0 && d < span)
    .sort((a, b) => a.d - b.d)
    .map(({ p }) => p);
}

/** How far along the cut's edge from its first corner `p` is, `p` being on the edge. */
function alongCut(p: Pt, cut: Cut): number {
  const w = cut.r - cut.l, h = cut.b - cut.t;
  const sides: [off: number, along: number][] = [
    [Math.abs(p.y - cut.t), p.x - cut.l], [Math.abs(p.x - cut.r), w + p.y - cut.t],
    [Math.abs(p.y - cut.b), w + h + cut.r - p.x], [Math.abs(p.x - cut.l), 2 * w + h + cut.b - p.y],
  ];
  return sides.reduce((best, side) => (side[0] < best[0] ? side : best))[1];
}

/** Whether the convex `poly`, its points running clockwise on screen, holds `p`. */
function holds(poly: Pt[], p: Pt): boolean {
  return poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0;
  });
}

/** A crossing this short, or this near a segment's end, as a fraction of the segment, may be rounding's alone: a
 *  corner or a side of the cut that only touches the ellipse. */
const TOUCH = 1e-9;

/** The parameter interval of `a → b` inside the cut, by Liang–Barsky, or null when it only touches it. */
function insideCut(a: Pt, b: Pt, cut: Cut): [number, number] | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, a.x - cut.l], [dx, cut.r - a.x], [-dy, a.y - cut.t], [dy, cut.b - a.y]] as const) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const u = q / p;
    if (p < 0) t0 = Math.max(t0, u);
    else t1 = Math.min(t1, u);
  }
  return t1 - t0 > TOUCH ? [t0 < TOUCH ? 0 : t0, t1 > 1 - TOUCH ? 1 : t1] : null;
}

/** The parts of the closed `loop` outside the cut as polylines, joined across its vertices and its own start; `whole`
 *  when that is all of it. */
function runsOutside(loop: Pt[], cut: Cut): { runs: Pt[][]; whole: boolean } {
  const runs: Pt[][] = [];
  let cur: Pt[] | null = [loop[0]!];
  let whole = true;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length]!;
    const inside = insideCut(a, b, cut);
    if (!inside) {
      (cur ??= [a]).push(b);
      return;
    }
    whole = false;
    if (inside[0] > 0) (cur ??= [a]).push(at(a, b, inside[0]));
    if (cur && cur.length > 1) runs.push(cur);
    cur = inside[1] < 1 ? [at(a, b, inside[1]), b] : null;
  });
  if (whole) return { runs: [loop], whole };
  const last: Pt[] | null = cur;
  if (last) {
    // The run that reaches the loop's start goes on into the one that leaves it.
    if (runs[0]?.[0] === loop[0]) runs[0] = [...last, ...runs[0]!.slice(1)];
    else runs.push(last);
  }
  return { runs, whole };
}

function at(a: Pt, b: Pt, t: number): Pt {
  if (t === 0) return a;
  if (t === 1) return b;
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** `contours`, each closed, as one path on screen. */
function polygonOf(contours: readonly Pt[][], toScreen: (x: number, y: number) => [number, number]) {
  const cmds: number[] = [];
  const coords: number[] = [];
  for (const pts of contours) {
    pts.forEach((p, i) => {
      cmds.push(i === 0 ? PATH_M : PATH_L);
      coords.push(...toScreen(p.x, p.y));
    });
    cmds.push(PATH_Z);
  }
  return {
    kind: 'polygon' as const,
    commands: new Uint8Array(cmds),
    coords: new Float32Array(coords),
    fillRule: 'nonzero' as const,
  };
}
