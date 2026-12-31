/** A glyph's whole outline at an instance, its components placed, and the path that draws it. */

import { OUTLINE_PRECISION } from '../parsing/OutlineFace';
import { ARGS_ARE_XY, type Bounds, type Component, type GlyphReader, type Points } from './glyf';
import type { GlyfInstance } from './glyfInstance';

const SCALED_COMPONENT_OFFSET = 0x0800;

/** How many components one glyph may reach before its composites are damage: ones naming each other nest forever. */
const MAX_COMPONENTS = 4096;

/** How many points placing them may take: `maxp` counts a glyph's in 16 bits, and nesting copies them a few times. */
const MAX_POINTS = 1 << 18;

/** The outline of glyph `gid`, or `null` when it, or a glyph it is built from, cannot be read. `spend` hears how many
 *  points each component placed takes. */
export function outlineOf(glyf: Pick<GlyfInstance, 'glyph'>, gid: number, spend: (points: number) => void = () => {}): Points | null {
  let left = MAX_COMPONENTS;
  let points = 0;
  const root = glyf.glyph(gid);
  if (!root) return null;
  if (root.kind === 'simple') return root.points;
  if (root.kind === 'empty') return joined([]);

  const active = new Set([gid]);
  const stack: Frame[] = [{ gid, components: root.components, parts: [], next: 0 }];
  const append = (frame: Frame, component: Component, part: Points): boolean => {
    const placing = part.xs.length + (component.flags & ARGS_ARE_XY
      ? 0 : frame.parts.reduce((n, previous) => n + previous.xs.length, 0));
    spend(placing);
    if ((points += placing) > MAX_POINTS) return false;
    frame.parts.push(placed(part, component, frame.parts));
    return true;
  };
  while (stack.length) {
    const frame = stack[stack.length - 1]!;
    const component = frame.components[frame.next++];
    if (!component) {
      const part = joined(frame.parts);
      active.delete(frame.gid);
      stack.pop();
      const parent = stack[stack.length - 1];
      if (!parent) return part;
      if (!append(parent, parent.components[parent.next - 1]!, part)) return null;
      continue;
    }
    if (--left < 0 || active.has(component.gid)) return null;
    const glyph = glyf.glyph(component.gid);
    if (!glyph) return null;
    if (glyph.kind === 'composite') {
      active.add(component.gid);
      stack.push({ gid: component.gid, components: glyph.components, parts: [], next: 0 });
    } else if (!append(frame, component, glyph.kind === 'simple' ? glyph.points : joined([]))) {
      return null;
    }
  }
  return null;
}

interface Frame {
  gid: number;
  components: readonly Component[];
  parts: Points[];
  next: number;
}

/** `part` through a component's matrix and offset, or moved so the two points it names meet, one of them in `before`. */
function placed(part: Points, { flags, args, matrix }: Component, before: readonly Points[]): Points {
  const [xx, xy, yx, yy] = matrix.map((m) => m / 16384) as Component['matrix'];
  const xs = part.xs.map((x, i) => x * xx + part.ys[i]! * yx);
  const ys = part.ys.map((y, i) => part.xs[i]! * xy + y * yy);
  let [dx, dy] = args;
  if (!(flags & ARGS_ARE_XY)) {
    const parent = joined(before);
    dx = (parent.xs[args[0]] ?? 0) - (xs[args[1]] ?? 0);
    dy = (parent.ys[args[0]] ?? 0) - (ys[args[1]] ?? 0);
  } else if (flags & SCALED_COMPONENT_OFFSET) {
    dx *= Math.hypot(xx, yx);
    dy *= Math.hypot(yy, xy);
  }
  return { xs: xs.map((x) => x + dx), ys: ys.map((y) => y + dy), on: part.on, ends: part.ends };
}

function joined(parts: readonly Points[]): Points {
  if (parts.length === 1) return parts[0]!;
  const count = parts.reduce((n, p) => n + p.xs.length, 0);
  const out: Points = { xs: new Float64Array(count), ys: new Float64Array(count), on: new Uint8Array(count), ends: [] };
  let at = 0;
  for (const p of parts) {
    out.xs.set(p.xs, at);
    out.ys.set(p.ys, at);
    out.on.set(p.on, at);
    for (const end of p.ends) out.ends.push(end + at);
    at += p.xs.length;
  }
  return out;
}

/** The whole-unit box around every point, control points included; zeros for an outline with none. */
export function boundsOf({ xs, ys }: Points): Bounds {
  if (xs.length === 0) return { xMin: 0, yMin: 0, xMax: 0, yMax: 0 };
  // Outward, so a scaled component's fractional points lie inside.
  const least = (values: Float64Array) => Math.floor(values.reduce((a, b) => Math.min(a, b)));
  const most = (values: Float64Array) => Math.ceil(values.reduce((a, b) => Math.max(a, b)));
  return { xMin: least(xs), yMin: least(ys), xMax: most(xs), yMax: most(ys) };
}

/** The part of opentype.js's `Path` a quadratic outline is drawn with. */
export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
}

/** Draws `points` into `path`, scaled and y down, each contour from its last point round to it again, as opentype.js
 *  draws one. */
export function drawOutline({ xs, ys, on, ends }: Points, scale: number, path: PathSink): void {
  const at = (i: number): [number, number] => [xs[i]! * scale, -ys[i]! * scale];
  const between = (i: number, j: number): [number, number] => [(xs[i]! + xs[j]!) * 0.5 * scale, -(ys[i]! + ys[j]!) * 0.5 * scale];
  let first = 0;
  for (const last of ends) {
    path.moveTo(...(on[last] ? at(last) : on[first] ? at(first) : between(last, first)));
    for (let i = first; i <= last; i++) {
      const next = i === last ? first : i + 1;
      if (on[i]) path.lineTo(...at(i));
      else path.quadraticCurveTo(...at(i), ...(on[next] ? at(next) : between(i, next)));
    }
    first = last + 1;
  }
}

/**
 * Glyph `gid` as em-space SVG path data, y down with the pen at the origin, as `glyphOutline` answers it for a code
 * point: the empty string for a glyph with no contours, and `null` for one that cannot be read or is built of too many
 * parts to be other than damage. `unitsPerEm` is the font's, from its `head` table.
 */
export function glyphPathData(glyphs: GlyphReader, gid: number, unitsPerEm: number): string | null {
  const points = outlineOf({ glyph: glyphs.read }, gid);
  if (!points) return null;
  const unit = 10 ** OUTLINE_PRECISION;
  const at = (...ns: number[]) => ns.map((n) => Math.round(n * unit) / unit + 0).join(' ');
  let d = '';
  // Each contour comes back to its start, so a `Z` after its last curve adds no line.
  const close = () => { if (d !== '') d += 'Z'; };
  drawOutline(points, 1 / unitsPerEm, {
    moveTo: (x, y) => { close(); d += `M${at(x, y)}`; },
    lineTo: (x, y) => { d += `L${at(x, y)}`; },
    quadraticCurveTo: (cx, cy, x, y) => { d += `Q${at(cx, cy, x, y)}`; },
  });
  close();
  return d;
}
