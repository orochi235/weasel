import type { PenAnchor } from './anchors';
import { anchorsToPath } from './anchorWrite';
import { cornerContourGeometry } from './corners';
import { paramAtLength, pointAt, segLength, subCubic, type Seg } from './cornerSegments';
import type { Point } from './cubicMath';
import { cornerTrims } from './refitCorners';

function line(p0: Point, p3: Point): Seg {
  return { p0, p3, line: true, c1: p0, c2: p3 };
}

function slice(seg: Seg, lo: number, hi: number): Seg {
  if (lo === 0 && hi === 1) return seg;
  const p0 = pointAt(seg, lo);
  if (seg.line) return line(p0, pointAt(seg, hi));
  const [c1, c2, p3] = subCubic(seg, lo, hi);
  return { p0, c1, c2, p3, line: false };
}

function writeTail(sub: PenAnchor[], i: number, seg: Seg): void {
  const start = sub[i], end = sub[i + 1];
  end.x = seg.p3.x;
  end.y = seg.p3.y;
  delete end.corner;
  delete end.outHandle;
  if (seg.line) {
    delete start.outHandle;
    delete end.inHandle;
  } else {
    start.outHandle = seg.c1;
    end.inHandle = seg.c2;
  }
  sub.length = i + 2;
}

/** An edit can free room a retained corner did not have on the original outline. */
export function holdCornerTrims(sub: PenAnchor[], trims: readonly number[]): void {
  let changed: boolean;
  do {
    changed = false;
    const next = cornerTrims(sub, false).trim;
    for (let i = 0; i < Math.min(sub.length, trims.length); i++) {
      const corner = sub[i].corner;
      if (corner && next[i] > trims[i] + 1e-9 * Math.max(next[i], trims[i])) {
        sub[i].corner = { ...corner, radius: trims[i] };
        changed = true;
      }
    }
  } while (changed);
}

function drawnPieces(sub: PenAnchor[]) {
  const geometry = cornerContourGeometry(anchorsToPath([sub], [false]))[0];
  const pieces: { seg: Seg; length: number; index: number; runStart?: number }[] = [];
  const add = (seg: Seg, index: number, runStart?: number) => {
    const length = segLength(seg);
    if (length > 0) pieces.push({ seg, length, index, runStart });
  };
  geometry.runs.forEach(({ seg, span: [lo, hi] }, index) => {
    const corner = geometry.corners[index];
    if (corner) {
      let p = corner.start;
      for (const piece of corner.pieces) {
        const seg = piece.kind === 'line' ? line(p, piece.to)
          : { p0: p, c1: piece.c1, c2: piece.c2, p3: piece.to, line: false };
        add(seg, index);
        p = piece.to;
      }
    }
    add(slice(seg, lo, hi), index, lo);
  });
  return { geometry, pieces };
}

/** Trim on the drawn geometry while leaving the surviving editable anchors in place. */
export function trimCornerTail(sub: PenAnchor[], amount: number, minKeep: number): boolean {
  const { geometry, pieces } = drawnPieces(sub);
  const total = pieces.reduce((sum, p) => sum + p.length, 0);
  if (!(total > 0)) return false;
  const trims = geometry.corners.map((c) => c?.cut.trim ?? 0);
  let keep = Math.max(total - amount, total * minKeep);
  for (const [k, { seg, length, index, runStart }] of pieces.entries()) {
    if (keep > length && k + 1 < pieces.length) { keep -= length; continue; }
    const run = geometry.runs[index];
    if (runStart !== undefined) {
      const before = segLength(slice(run.seg, 0, runStart));
      const until = paramAtLength(run.seg, before + keep);
      writeTail(sub, index, slice(run.seg, 0, until));
    } else {
      const incoming = geometry.runs[index - 1];
      writeTail(sub, index - 1, slice(incoming.seg, 0, incoming.span[1]));
      let first = k;
      while (first > 0 && pieces[first - 1].index === index && pieces[first - 1].runStart === undefined) first--;
      for (let j = first; j <= k; j++) {
        const curve = pieces[j].seg;
        const drawn = j === k ? slice(curve, 0, paramAtLength(curve, keep)) : curve;
        sub.push({ x: drawn.p3.x, y: drawn.p3.y });
        writeTail(sub, sub.length - 2, drawn);
      }
    }
    holdCornerTrims(sub, trims.slice(0, runStart === undefined ? index : index + 1));
    return true;
  }
  return false;
}
