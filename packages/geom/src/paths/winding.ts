/**
 * Contour orientation: which way a path winds, and the same path wound the
 * other way. Under `'nonzero'` two overlapping contours fill their overlap
 * only when they wind the same way, so composing shapes from different
 * sources into one compound path first needs them to agree.
 */

import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, forEachSegment } from '../commands';
import type { Path, PolygonPath } from '../path';
import { fillsOpenSubpaths } from '../openFill';
import { carryCorners } from './cornerCarry';
import { resolveCorners } from './corners';

// Three-point Gauss-Legendre: exact for polynomials up to degree 5, and the
// Green's-theorem integrand of a cubic is degree 5.
const GL_T = [0.5 - Math.sqrt(15) / 10, 0.5, 0.5 + Math.sqrt(15) / 10];
const GL_W = [5 / 18, 8 / 18, 5 / 18];

/** {@link pathSignedArea} with every subpath counted as closed, whatever
 *  `openFill` says: for a reader that closes every subpath itself. */
export function closedSignedArea(path: Path): number {
  return pathSignedArea(path.kind === 'polygon' ? { ...path, openFill: 'close' } : path);
}

/**
 * Signed area enclosed by `path`, summed over its contours. Positive for a
 * contour that turns clockwise on a y-down screen (the shoelace sign), so a
 * hole wound against its outer contour subtracts. An open contour counts as
 * closed by a straight edge back to its start where a fill closes it, and as
 * nothing where one does not: see `fillsOpenSubpaths`.
 * Curved segments are integrated exactly, not through their control polygon.
 * Corner shapes count as they are drawn. A `RectPath` turns from `(x, y)`
 * toward `(x + width, y)`, so it counts as positive unless exactly one of its
 * extents is negative.
 */
export function pathSignedArea(path: Path): number {
  if (path.kind === 'rect') return path.width * path.height;
  const { commands, coords } = resolveCorners(path);
  const fillsOpen = fillsOpenSubpaths(path);
  let total = 0;
  let twice = 0;
  let startX = 0, startY = 0;
  let open = false;
  let endX = 0, endY = 0;
  const close = (drawn: boolean) => {
    if (open && (drawn || fillsOpen)) total += twice + endX * startY - startX * endY;
    twice = 0;
    open = false;
  };
  forEachSegment(commands, coords, (cmd, ci, px, py) => {
    if (cmd === PATH_M) {
      close(false);
      startX = endX = coords[ci];
      startY = endY = coords[ci + 1];
      open = true;
      return;
    }
    if (cmd === PATH_Z) { close(true); endX = startX; endY = startY; return; }
    if (!open) { startX = px; startY = py; open = true; }
    if (cmd === PATH_L) {
      endX = coords[ci]; endY = coords[ci + 1];
      twice += px * endY - endX * py;
      return;
    }
    const cubic = cmd === PATH_C;
    const x1 = coords[ci], y1 = coords[ci + 1];
    const x2 = coords[ci + 2], y2 = coords[ci + 3];
    const x3 = cubic ? coords[ci + 4] : x2, y3 = cubic ? coords[ci + 5] : y2;
    for (let k = 0; k < 3; k++) {
      const t = GL_T[k], u = 1 - t;
      let x: number, y: number, dx: number, dy: number;
      if (cubic) {
        x = u * u * u * px + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
        y = u * u * u * py + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
        dx = 3 * (u * u * (x1 - px) + 2 * u * t * (x2 - x1) + t * t * (x3 - x2));
        dy = 3 * (u * u * (y1 - py) + 2 * u * t * (y2 - y1) + t * t * (y3 - y2));
      } else {
        x = u * u * px + 2 * u * t * x1 + t * t * x2;
        y = u * u * py + 2 * u * t * y1 + t * t * y2;
        dx = 2 * (u * (x1 - px) + t * (x2 - x1));
        dy = 2 * (u * (y1 - py) + t * (y2 - y1));
      }
      twice += GL_W[k] * (x * dy - y * dx);
    }
    endX = x3; endY = y3;
  }, { x: 0, y: 0 });
  close(false);
  return total / 2;
}

interface Segment {
  cmd: number;
  /** Control points followed by the end point, as the command stores them. */
  args: number[];
  fromX: number;
  fromY: number;
  /** The anchor commands the segment starts from, -1 for an implicit start, and ends on. */
  from: number;
  to: number;
}

function isPointSegment({ args, fromX, fromY }: Segment): boolean {
  return args.every((v, i) => v === (i % 2 === 0 ? fromX : fromY));
}

function leadingPointSegments(segs: readonly Segment[]): number {
  const firstDrawn = segs.findIndex((s) => !isPointSegment(s));
  return Math.max(0, firstDrawn);
}

/**
 * `path` with every contour traversed backwards: same region, same curves,
 * opposite winding. A closed contour keeps its starting point; an open one
 * starts from where it used to end. Corner specs stay on their anchors, and
 * the anchors `pathToAnchors` reads stay as many: a last anchor that sits on
 * the first, separate because a line closes onto it, stays separate where the
 * reversed contour closes with a curve.
 */
export function reversePath(path: PolygonPath): PolygonPath {
  const cmds: number[] = [];
  const out: number[] = [];
  let segs: Segment[] = [];
  const sources: number[] = [];
  let sx = 0, sy = 0;
  let started = false;
  let anchor = -1, start = -1;

  const flush = (closed: boolean) => {
    if (!started) return;
    let last = segs[segs.length - 1];
    const written = closed && segs.length > 1 && last.cmd !== PATH_L
      && last.fromX === sx && last.fromY === sy && isPointSegment(last);
    if (written) {
      segs.pop();
      last = segs[segs.length - 1];
    }
    const ex = last ? last.args[last.args.length - 2] : sx;
    const ey = last ? last.args[last.args.length - 1] : sy;
    const lastAnchor = last ? last.to : start;
    // An implicit closing edge turns explicit, and a straight first segment becomes the implicit one in its place.
    const implicit = closed && (ex !== sx || ey !== sy);
    // Whether the last anchor sits on the first without being it, as after a closing line.
    const separate = closed && !implicit && last !== undefined && (written || last.cmd === PATH_L);
    // Cross repeated starting anchors before reversing so their edges stay drawn at the seam.
    const prefix = closed ? leadingPointSegments(segs) : 0;
    const emit = (s: Segment, source: number) => {
      cmds.push(s.cmd);
      if (s.cmd === PATH_C) out.push(s.args[2], s.args[3], s.args[0], s.args[1]);
      else if (s.cmd === PATH_Q) out.push(s.args[0], s.args[1]);
      out.push(s.fromX, s.fromY);
      sources.push(source);
    };
    if (closed) {
      cmds.push(PATH_M); out.push(sx, sy); sources.push(prefix > 0 ? segs[prefix - 1].to : start);
      for (let i = prefix - 1; i >= 0; i--) emit(segs[i], segs[i].from);
      if (implicit) { cmds.push(PATH_L); out.push(ex, ey); sources.push(lastAnchor); }
    } else {
      cmds.push(PATH_M); out.push(ex, ey); sources.push(lastAnchor);
    }
    const foldLine = closed && !separate && segs[prefix]?.cmd === PATH_L;
    const end = prefix + Number(foldLine);
    for (let i = segs.length - 1; i >= end; i--) {
      const s = segs[i];
      emit(s, i === end && separate ? lastAnchor : s.from);
    }
    const final = segs[end];
    // A curve ending on the start folds into it, unless the straight close is written out after it.
    if (separate && final && final.cmd !== PATH_L && final.fromX === sx && final.fromY === sy) {
      cmds.push(PATH_C); out.push(sx, sy, sx, sy, sx, sy); sources.push(-1);
    }
    if (closed) cmds.push(PATH_Z);
    segs = [];
    started = false;
  };

  const { commands, coords } = path;
  forEachSegment(commands, coords, (cmd, ci, px, py) => {
    if (cmd === PATH_M) {
      flush(false);
      sx = coords[ci]; sy = coords[ci + 1];
      start = ++anchor;
      started = true;
      return;
    }
    if (cmd === PATH_Z) { flush(true); return; }
    if (!started) { sx = px; sy = py; start = -1; started = true; }
    const n = cmd === PATH_C ? 6 : cmd === PATH_Q ? 4 : 2;
    const from = segs.length > 0 ? anchor : start;
    segs.push({ cmd, args: Array.from(coords.subarray(ci, ci + n)), fromX: px, fromY: py, from, to: ++anchor });
  }, { x: 0, y: 0 });
  flush(false);

  const reversed = { ...path, commands: new Uint8Array(cmds), coords: new Float32Array(out) };
  return path.corners ? carryCorners(path, reversed, sources) : reversed;
}
