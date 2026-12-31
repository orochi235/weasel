/**
 * The bands text along a path carries — decoration rules cut into clusters — joined across neighboring items and drawn
 * as ribbons that bend with the path.
 */
import { polygonFromPoints, runPlaceAt, type Point, type TrackRun, type TrackStation, wrapPositive } from '@weasel-js/geom';
import { deepEqual } from '@weasel-js/registry';
import type { DerivedPart } from '../derived/derivedParts';
import type { EffectBand, EffectItem } from './source';

/** One kept item as the band walk reads it: where its leading edge falls along the run, and its anchor line's lift. */
export interface LaidItem {
  item: EffectItem;
  /** Its leading edge, along the run in reading order, unwrapped. */
  start: number;
  lift: number;
}

interface Ribbon {
  band: EffectBand;
  /** Its edges against the path's anchor line, y down. */
  y0: number;
  y1: number;
  from: number;
  to: number;
  /** Whether it reaches the end of the item it was last carried through. */
  open: boolean;
}

// Samples per path length, so a ribbon's chords stay as close to the path as the path's own flattening.
const PER_PATH = 512;
const MAX_SAMPLES = 2048;

/** Every ribbon `laid` carries, `shift` off the run. A `null` in `laid` is a dropped item, which no ribbon crosses. */
export function bandParts(laid: readonly (LaidItem | null)[], run: TrackRun, shift: number): DerivedPart[] {
  const out: DerivedPart[] = [];
  let live: Ribbon[] = [];
  const hair = 1e-9 * Math.max(1, run.length);
  for (const at of laid) {
    const next: Ribbon[] = [];
    for (const band of at?.item.bands ?? []) {
      if (!(band.x1 > band.x0)) continue;
      const y0 = band.y0 + at!.lift;
      const y1 = band.y1 + at!.lift;
      const k = band.x0 <= hair ? live.findIndex((r) => r.open && alike(r, band, y0, y1)) : -1;
      const from = at!.start + band.x0;
      const to = at!.start + band.x1;
      // Fit spacing keeps items' centers in order but not their ends, so a join can reach either way.
      const ribbon = k < 0 ? { band, y0, y1, from, to, open: false } : live.splice(k, 1)[0]!;
      ribbon.from = Math.min(ribbon.from, from);
      ribbon.to = Math.max(ribbon.to, to);
      ribbon.open = band.x1 >= at!.item.length - hair;
      next.push(ribbon);
    }
    for (const r of live) out.push(...ribbonParts(r, run, shift));
    live = next;
  }
  for (const r of live) out.push(...ribbonParts(r, run, shift));
  return out;
}

const alike = (r: Ribbon, band: EffectBand, y0: number, y1: number): boolean =>
  r.y0 === y0 && r.y1 === y1
  && (r.band.fill === band.fill || deepEqual(r.band.fill, band.fill))
  && (r.band.stroke === band.stroke || deepEqual(r.band.stroke, band.stroke));

interface RibbonBreak {
  d: number;
  before: TrackStation;
  after: TrackStation;
  lift: boolean;
}

function breaksWithin(run: TrackRun, from: number, to: number, hair: number): RibbonBreak[] {
  const L = run.length;
  if (!(L > 0)) return [];
  const breaks = [
    ...(run.lifts ?? []).map((entry) => ({ ...entry, lift: true })),
    ...(run.corners ?? []).map((entry) => ({ ...entry, lift: false })),
  ];
  if (breaks.length === 0) return [];
  const first = run.closed ? Math.floor((from - hair) / L) - 1 : 0;
  const last = run.closed ? Math.floor((to + hair) / L) : 0;
  const out: RibbonBreak[] = [];
  for (let lap = first; lap <= last; lap++) {
    for (const { f, before, after, lift } of breaks) {
      const d = (lap + f) * L;
      if (from - hair <= d && d <= to + hair) out.push({ d, before, after, lift });
    }
  }
  return out.sort((a, b) => a.d - b.d);
}

function ribbonParts(r: Ribbon, run: TrackRun, shift: number): DerivedPart[] {
  const L = run.length;
  const hair = 1e-9 * Math.max(1, L);
  const n = Math.min(MAX_SAMPLES, Math.max(1, Math.ceil(((r.to - r.from) * PER_PATH) / L)));
  const out: DerivedPart[] = [];
  let stations: TrackStation[] = [];
  let sample = 0;
  const sampleAt = (i: number): number => i === n ? r.to : r.from + ((r.to - r.from) * i) / n;
  const appendSamplesBefore = (limit: number): void => {
    while (sample <= n && sampleAt(sample) < limit) {
      const d = sampleAt(sample++);
      stations.push(runPlaceAt(run, run.closed ? wrapPositive(d, L) : d));
    }
  };
  for (const point of breaksWithin(run, r.from, r.to, hair)) {
    const { d, before, after, lift } = point;
    appendSamplesBefore(d - hair);
    while (sample <= n && sampleAt(sample) <= d + hair) sample++;
    if (d > r.from + hair) stations.push(before);
    if (lift && stations.length > 1) {
      out.push(ribbonPart(r, stations, shift));
      stations = [];
    }
    if (d < r.to - hair) stations.push(after);
  }
  appendSamplesBefore(Infinity);
  if (stations.length > 1) out.push(ribbonPart(r, stations, shift));
  return out;
}

function ribbonPart(r: Ribbon, stations: readonly TrackStation[], shift: number): DerivedPart {
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (const { point, normal } of stations) {
    const up = (y: number): Point => ({ x: point.x + (shift - y) * normal.x, y: point.y + (shift - y) * normal.y });
    top.push(up(r.y0));
    bottom.push(up(r.y1));
  }
  return { path: polygonFromPoints([...top, ...bottom.reverse()]), fill: r.band.fill, stroke: r.band.stroke };
}
