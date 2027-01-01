import type { Box } from '../box';
import { boxPairs } from '../paths/boxPairs';
import type { Point } from '../paths/cubicMath';
import { clamp01, lerp } from '../scalar';
import { evalSeg, type Seg } from './contourSegments';
import { sharedStretch, weldOf, type Outlined } from './curveOverlap';
import { samePoint } from './rounding';

interface Curve extends Outlined {
  seg: Seg;
  count: number;
}

interface Frame {
  start: number;
  span: number;
}

interface Link extends Frame {
  id: number;
}

interface Stop {
  t: number;
  point: Point;
}

const PARAMETER_ROUNDING = 64 * Number.EPSILON;

function boxOf({ seg }: Curve): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { x, y } of seg) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

function linksOf(curves: readonly Curve[]): Link[][] {
  const links: Link[][] = curves.map(() => []);
  const ids = curves.flatMap(({ seg }, i) => seg.length > 2 ? [i] : []);
  const pad = ids.reduce((max, i) => {
    const { x, y } = curves[i].rounding.stored;
    return Math.max(max, x, y);
  }, 0);
  for (const [p, q] of boxPairs(ids.map((i) => boxOf(curves[i])), pad)) {
    const i = ids[p], j = ids[q];
    const a = curves[i], b = curves[j], weld = weldOf(a, b);
    const overlap = sharedStretch(a.seg, b.seg, weld);
    if (!overlap) continue;
    const [lo, hi] = overlap;
    const da = hi.ta - lo.ta, db = hi.tb - lo.tb;
    if (da === 0 || db === 0) continue;
    const aligned = [0.25, 0.5, 0.75].every((t) => {
      const u = evalSeg(a.seg, lerp(lo.ta, hi.ta, t)), v = evalSeg(b.seg, lerp(lo.tb, hi.tb, t));
      return samePoint(u.x - v.x, u.y - v.y, weld);
    });
    if (!aligned) continue;
    links[i].push({ id: j, start: lo.ta - (da / db) * lo.tb, span: da / db });
    links[j].push({ id: i, start: lo.tb - (db / da) * lo.ta, span: db / da });
  }
  return links;
}

/** Shared curves use the union of their original chord stops, in a common parameter frame. */
export function sharedChordStops(curves: readonly Curve[]): Map<number, Stop[]> {
  const links = linksOf(curves);
  const frames = new Map<number, Frame>();
  const out = new Map<number, Stop[]>();
  for (let i = 0; i < curves.length; i++) {
    if (links[i].length === 0 || frames.has(i)) continue;
    const group = [i];
    frames.set(i, { start: 0, span: 1 });
    for (const id of group) {
      const { start, span } = frames.get(id)!;
      for (const link of links[id]) {
        if (frames.has(link.id)) continue;
        frames.set(link.id, { start: start + span * link.start, span: span * link.span });
        group.push(link.id);
      }
    }
    const samples = samplesOf(curves, group, frames);
    for (const id of group) out.set(id, stopsOf(samples, frames.get(id)!));
  }
  return out;
}

interface Sample {
  at: number;
  point: Point;
  endpoint: boolean;
}

function samplesOf(curves: readonly Curve[], group: readonly number[], frames: ReadonlyMap<number, Frame>): Sample[] {
  const raw: Sample[] = [];
  for (const id of group) {
    const { start, span } = frames.get(id)!;
    const { seg, count } = curves[id];
    for (let k = 0; k <= count; k++) {
      const t = k / count;
      raw.push({ at: start + span * t, point: t === 0 ? seg[0] : t === 1 ? seg[seg.length - 1] : evalSeg(seg, t), endpoint: t === 0 || t === 1 });
    }
  }
  raw.sort((a, b) => a.at - b.at);
  const samples: Sample[] = [];
  for (const sample of raw) {
    const last = samples.at(-1);
    if (!last || sample.at - last.at > PARAMETER_ROUNDING * Math.max(1, Math.abs(sample.at))) samples.push(sample);
    else if (sample.endpoint && !last.endpoint) samples[samples.length - 1] = sample;
  }
  return samples;
}

function stopsOf(samples: readonly Sample[], { start, span }: Frame): Stop[] {
  const end = start + span;
  const low = Math.min(start, end), high = Math.max(start, end);
  const slack = PARAMETER_ROUNDING * Math.max(1, Math.abs(low), Math.abs(high));
  let lo = 0, hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (samples[mid].at < low - slack) lo = mid + 1; else hi = mid;
  }
  const stops: Stop[] = [];
  for (let i = lo; i < samples.length && samples[i].at <= high + slack; i++) {
    const { at, point } = samples[i];
    const t = Math.abs(at - start) <= slack ? 0 : Math.abs(at - end) <= slack ? 1 : clamp01((at - start) / span);
    stops.push({ t, point });
  }
  return span < 0 ? stops.reverse() : stops;
}
