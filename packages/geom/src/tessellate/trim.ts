/**
 * Shortening a flattened subpath so a filled marker is not speared by its own
 * line. SVG has no equivalent — it paints the marker over a full-length
 * stroke — so this is the one place our rendering deliberately differs.
 *
 * Runs before dash splitting, so a dash pattern fits the visible line rather
 * than running off under the head.
 */

import { anchorParamsBetween } from './anchorParams';
import type { Polyline } from './polyline';
import { lerp } from '../scalar';

const EPS = 1e-9;

interface Sample {
  x: number; y: number;
  a: number; b: number; t: number;
  w: number;
  o: number;
  /** Index of the first original point at or after this sample. */
  next: number;
}

function sampleAt(
  pl: Polyline, cum: Float64Array,
  A: Uint32Array, B: Uint32Array, T: Float32Array, W: Float32Array | undefined, O: Float32Array | undefined,
  dist: number,
  /** For a cut landing exactly on a vertex: whether the vertex belongs to the
   *  run after the sample (a head) or before it (a tail), so it is kept once. */
  vertexFollows: boolean,
): Sample {
  const n = cum.length;
  let i = 1;
  while (i < n - 1 && (vertexFollows ? cum[i] <= dist : cum[i] < dist)) i++;
  const segStart = cum[i - 1];
  const segLen = cum[i] - segStart;
  const f = segLen > EPS ? (dist - segStart) / segLen : 0;

  const px = pl.points[(i - 1) * 2], py = pl.points[(i - 1) * 2 + 1];
  const qx = pl.points[i * 2], qy = pl.points[i * 2 + 1];

  const [a, b, t] = anchorParamsBetween(A[i - 1], B[i - 1], T[i - 1], A[i], B[i], T[i], f);

  const w = W ? lerp(W[i - 1], W[i], f) : 0;
  const o = O ? lerp(O[i - 1], O[i], f) : 0;
  return { x: lerp(px, qx, f), y: lerp(py, qy, f), a, b, t, w, o, next: i };
}

/** Point `i` of `pl` as a sample, less where it falls among the points. */
function vertexSample(
  pl: Polyline, A: Uint32Array, B: Uint32Array, T: Float32Array, W: Float32Array | undefined, O: Float32Array | undefined,
  i: number,
): Omit<Sample, 'next'> {
  return { x: pl.points[i * 2], y: pl.points[i * 2 + 1], a: A[i], b: B[i], t: T[i], w: W ? W[i] : 0, o: O ? O[i] : 0 };
}

/** Float32 rounding relative to a length, with headroom: what an inset measured in
 *  `Float32Array` lengths and the same length summed in doubles can disagree by. */
const ROUNDING = 4 * 2 ** -23;

/** Whether sample `s` lies within rounding of point `i`, for a run `total` long. */
function nearVertex(pl: Polyline, s: Sample, i: number, total: number): boolean {
  const x = pl.points[i * 2], y = pl.points[i * 2 + 1];
  return Math.hypot(s.x - x, s.y - y) <= ROUNDING * total;
}

/**
 * Shorten `pl` by `startInset` from its first point and `endInset` from its
 * last, both in the same world units as the points.
 *
 * Returns `pl` itself when there is nothing to do (both insets zero, or the
 * subpath is closed and so has no free ends), and `null` when the insets
 * consume the whole run — a caller should then draw no ribbon at all.
 */
export function trimPolyline(
  pl: Polyline,
  startInset: number,
  endInset: number,
): Polyline | null {
  const from = Math.max(0, startInset);
  const to = Math.max(0, endInset);
  if (from <= 0 && to <= 0) return pl;
  if (pl.closed) return pl;

  const n = pl.points.length / 2;
  if (n < 2) return null;

  const A = pl.anchorA ?? new Uint32Array(n);
  const B = pl.anchorB ?? new Uint32Array(n);
  const T = pl.anchorT ?? new Float32Array(n);
  const W = pl.widths;
  const O = pl.offsets;

  const cum = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const dx = pl.points[i * 2] - pl.points[(i - 1) * 2];
    const dy = pl.points[i * 2 + 1] - pl.points[(i - 1) * 2 + 1];
    cum[i] = cum[i - 1] + Math.hypot(dx, dy);
  }
  const total = cum[n - 1];
  const cutA = from;
  const cutB = total - to;
  if (cutB - cutA <= EPS) return null;

  // An end not cut keeps every point to it, a last chord too short to sample along included.
  const head = from > 0 ? sampleAt(pl, cum, A, B, T, W, O, cutA, true) : { ...vertexSample(pl, A, B, T, W, O, 0), next: 0 };
  const tail = to > 0 ? sampleAt(pl, cum, A, B, T, W, O, cutB, false) : { ...vertexSample(pl, A, B, T, W, O, n - 1), next: n };
  // A cut within float rounding of a kept vertex is that vertex: the sliver
  // between them has a direction made of noise, which skews a cap or a head.
  const interior = tail.next - head.next;
  const headOnVertex = from <= 0 || (interior > 0 && nearVertex(pl, head, head.next, total));
  const tailOnVertex = to <= 0
    || (interior > 0 && nearVertex(pl, tail, tail.next - 1, total) && interior + (headOnVertex ? 0 : 1) >= 2);

  const points: number[] = [];
  const aOut: number[] = [];
  const bOut: number[] = [];
  const tOut: number[] = [];
  const wOut: number[] | undefined = W ? [] : undefined;
  const oOut: number[] | undefined = O ? [] : undefined;
  const push = (s: Sample) => {
    points.push(s.x, s.y);
    aOut.push(s.a); bOut.push(s.b); tOut.push(s.t);
    if (wOut) wOut.push(s.w);
    if (oOut) oOut.push(s.o);
  };

  if (!headOnVertex) push(head);
  for (let i = head.next; i < tail.next; i++) {
    points.push(pl.points[i * 2], pl.points[i * 2 + 1]);
    aOut.push(A[i]); bOut.push(B[i]); tOut.push(T[i]);
    if (wOut) wOut.push(W![i]);
    if (oOut) oOut.push(O![i]);
  }
  if (!tailOnVertex) push(tail);

  return {
    points,
    closed: false,
    anchorA: new Uint32Array(aOut),
    anchorB: new Uint32Array(bOut),
    anchorT: new Float32Array(tOut),
    ...(wOut ? { widths: new Float32Array(wOut) } : {}),
    ...(oOut ? { offsets: new Float32Array(oOut) } : {}),
  };
}
