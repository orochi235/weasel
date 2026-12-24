/**
 * Shortening a flattened subpath so a filled marker is not speared by its own
 * line. SVG has no equivalent — it paints the marker over a full-length
 * stroke — so this is the one place our rendering deliberately differs.
 *
 * Runs before dash splitting, so a dash pattern fits the visible line rather
 * than running off under the head.
 */

import { anchorParamsBetween } from './anchorParams';
import { type Polyline, polylineAnchors } from './polyline';
import { lerp } from '../scalar';

interface Sample {
  x: number; y: number;
  a: number; b: number; t: number;
  w: number;
  o: number;
  /** The `bevels` flag: a vertex's own, 0 at a point between two, where there is no join. */
  v: number;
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
  const f = segLen > 0 ? (dist - segStart) / segLen : 0;

  const px = pl.points[(i - 1) * 2], py = pl.points[(i - 1) * 2 + 1];
  const qx = pl.points[i * 2], qy = pl.points[i * 2 + 1];

  const [a, b, t] = anchorParamsBetween(A[i - 1], B[i - 1], T[i - 1], A[i], B[i], T[i], f);

  const w = W ? lerp(W[i - 1], W[i], f) : 0;
  const o = O ? lerp(O[i - 1], O[i], f) : 0;
  return { x: lerp(px, qx, f), y: lerp(py, qy, f), a, b, t, w, o, v: 0, next: i };
}

/** Point `i` of `pl` as a sample, less where it falls among the points. */
function vertexSample(
  pl: Polyline, A: Uint32Array, B: Uint32Array, T: Float32Array, W: Float32Array | undefined, O: Float32Array | undefined,
  i: number,
): Omit<Sample, 'next'> {
  return {
    x: pl.points[i * 2], y: pl.points[i * 2 + 1], a: A[i], b: B[i], t: T[i], w: W ? W[i] : 0, o: O ? O[i] : 0,
    v: pl.bevels ? pl.bevels[i] : 0,
  };
}

/** Float32 rounding relative to a length, with headroom: what an inset measured in
 *  `Float32Array` lengths and the same length summed in doubles can disagree by. */
const ROUNDING = 4 * 2 ** -23;

/** Whether sample `s` lies within `slack` of point `i`. */
function nearVertex(pl: Polyline, s: Sample, i: number, slack: number): boolean {
  const x = pl.points[i * 2], y = pl.points[i * 2 + 1];
  return Math.hypot(s.x - x, s.y - y) <= slack;
}

/** Each point's length along `pl` from its first. */
function lengthsOf(pl: Polyline): Float64Array {
  const cum = new Float64Array(pl.points.length / 2);
  for (let i = 1; i < cum.length; i++) {
    const dx = pl.points[i * 2] - pl.points[(i - 1) * 2];
    const dy = pl.points[i * 2 + 1] - pl.points[(i - 1) * 2 + 1];
    cum[i] = cum[i - 1] + Math.hypot(dx, dy);
  }
  return cum;
}

/**
 * Shorten `pl` by `startInset` from its first point and `endInset` from its
 * last, both in the same world units as the points.
 *
 * Returns `pl` itself when there is nothing to do (both insets zero, or the
 * subpath is closed and so has no free ends), and `null` when the insets
 * consume the whole run — a caller should then draw no ribbon at all. An inset
 * may come from `Float32Array` lengths, so what it leaves is empty, and a cut
 * is on a vertex, when within a float32's rounding of the whole run; a cut
 * measured in doubles takes {@link cutPolyline}.
 */
export function trimPolyline(
  pl: Polyline,
  startInset: number,
  endInset: number,
): Polyline | null {
  return trimPolylineFrom(pl, startInset, endInset)?.polyline ?? null;
}

/** What {@link trimPolyline} leaves of `pl`, and how far along `pl` its first point lies: the start inset,
 *  or the length of the vertex a cut within rounding of one landed on; 0 when the start is uncut. */
export function trimPolylineFrom(
  pl: Polyline,
  startInset: number,
  endInset: number,
): { polyline: Polyline; start: number } | null {
  const from = Math.max(0, startInset);
  const to = Math.max(0, endInset);
  if ((from <= 0 && to <= 0) || pl.closed) return { polyline: pl, start: 0 };
  if (pl.points.length < 4) return null;
  const cum = lengthsOf(pl);
  const total = cum[cum.length - 1];
  return cutBetween(pl, cum, from, to > 0 ? total - to : Infinity, ROUNDING * total);
}

/**
 * The part of open `pl` between two distances along it from its first point,
 * with anchor parameters, widths and offsets interpolated at the cuts. A
 * `from` of 0 or less leaves the start uncut, and a `to` at or past the length
 * the end; `pl` itself comes back when neither end is cut or it is closed, and
 * `null` when nothing lies between them. A cut within a double's rounding of a
 * vertex is on it, however long the run.
 */
export function cutPolyline(pl: Polyline, from: number, to: number): Polyline | null {
  if (pl.closed) return pl;
  if (pl.points.length < 4) return from <= 0 && to >= 0 ? pl : null;
  const cum = lengthsOf(pl);
  const total = cum[cum.length - 1];
  if (from <= 0 && to >= total) return pl;
  const reach = pl.points.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const slack = 4 * Number.EPSILON * (cum.length * total + reach);
  return cutBetween(pl, cum, Math.max(0, from), to >= total ? Infinity : to, slack)?.polyline ?? null;
}

/** `pl`, whose points sit at lengths `cum`, between lengths `from` and `to`, uncut at 0 and at `Infinity`, and the
 *  length its first point sits at. Two lengths within `slack` count as one. */
function cutBetween(
  pl: Polyline, cum: Float64Array, from: number, to: number, slack: number,
): { polyline: Polyline; start: number } | null {
  const n = cum.length;
  const cutsEnd = to !== Infinity;
  if ((cutsEnd ? to : cum[n - 1]) - from <= slack) return null;

  const { anchorA: A, anchorB: B, anchorT: T } = polylineAnchors(pl);
  const W = pl.widths;
  const O = pl.offsets;

  // An end not cut keeps every point to it, a last chord too short to sample along included.
  const head = from > 0 ? sampleAt(pl, cum, A, B, T, W, O, from, true) : { ...vertexSample(pl, A, B, T, W, O, 0), next: 0 };
  const tail = cutsEnd ? sampleAt(pl, cum, A, B, T, W, O, to, false) : { ...vertexSample(pl, A, B, T, W, O, n - 1), next: n };
  // A cut within rounding of a kept vertex is that vertex: the sliver
  // between them has a direction made of noise, which skews a cap or a head.
  const interior = tail.next - head.next;
  const headOnVertex = from <= 0 || (interior > 0 && nearVertex(pl, head, head.next, slack));
  const tailOnVertex = !cutsEnd
    || (interior > 0 && nearVertex(pl, tail, tail.next - 1, slack) && interior + (headOnVertex ? 0 : 1) >= 2);

  const points: number[] = [];
  const aOut: number[] = [];
  const bOut: number[] = [];
  const tOut: number[] = [];
  const V = pl.bevels;
  const wOut: number[] | undefined = W ? [] : undefined;
  const oOut: number[] | undefined = O ? [] : undefined;
  const vOut: number[] | undefined = V ? [] : undefined;
  const push = (s: Sample) => {
    points.push(s.x, s.y);
    aOut.push(s.a); bOut.push(s.b); tOut.push(s.t);
    if (wOut) wOut.push(s.w);
    if (oOut) oOut.push(s.o);
    if (vOut) vOut.push(s.v);
  };

  if (!headOnVertex) push(head);
  for (let i = head.next; i < tail.next; i++) {
    points.push(pl.points[i * 2], pl.points[i * 2 + 1]);
    aOut.push(A[i]); bOut.push(B[i]); tOut.push(T[i]);
    if (wOut) wOut.push(W![i]);
    if (oOut) oOut.push(O![i]);
    if (vOut) vOut.push(V![i]);
  }
  if (!tailOnVertex) push(tail);

  const polyline: Polyline = {
    points,
    ...(pl.origin ? { origin: pl.origin } : {}),
    closed: false,
    anchorA: new Uint32Array(aOut),
    anchorB: new Uint32Array(bOut),
    anchorT: new Float32Array(tOut),
    ...(wOut ? { widths: new Float32Array(wOut) } : {}),
    ...(oOut ? { offsets: new Float32Array(oOut) } : {}),
    ...(vOut ? { bevels: new Uint8Array(vOut) } : {}),
  };
  return { polyline, start: headOnVertex ? cum[head.next] : from };
}
