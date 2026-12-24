import { trimNumber } from '@weasel-js/geom';
import type { BaseSampler } from '../bases/types';
import { stationsOf } from '../outlineStations';

const BEZEL_SAMPLES = 240;

type Pt = { x: number; y: number };

/** Bisection steps that find where a run of upward stretches ends inside a stretch. */
const EDGE_STEPS = 16;

/**
 * The arc length, between `up` (whose normal points up) and `down` (whose normal does not), where the
 * normal stops pointing up: where a smooth curve turns over inside a stretch.
 */
function upwardEdge(sampler: BaseSampler, up: number, down: number): number {
  let lo = up;
  let hi = down;
  for (let i = 0; i < EDGE_STEPS; i++) {
    const mid = (lo + hi) / 2;
    if (sampler.perimeterAt(mid).ny < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Path data for each contiguous run of the perimeter whose outward normal points up (`ny < 0`):
 * normal-aware rather than bbox-aligned, so a bezel drawn on it works on any silhouette. The outline
 * is walked through its breaks (`stationsOf`), each stretch between two stations judged by the normal
 * inside it, so a run follows every corner and spike flank it covers. A run that ends on a smooth
 * curve reaches to where the normal turns over, and a run crossing s=0 comes back as one path.
 */
export function upwardRunPaths(sampler: BaseSampler): string[] {
  const total = sampler.totalCss;
  const st = stationsOf(sampler, BEZEL_SAMPLES);
  const n = st.length;
  const at = (k: number) => st[((k % n) + n) % n] + Math.floor(k / n) * total;
  const mid = (k: number) => (at(k) + at(k + 1)) / 2;
  const breaks = new Set(sampler.breaks);
  const up: boolean[] = [];
  for (let k = 0; k < n; k++) up.push(sampler.perimeterAt(mid(k)).ny < 0);
  // Start the scan at a stretch that does not point up, so no run crosses the scan's end.
  const first = up.indexOf(false);
  if (first < 0) return [];
  const runs: number[][] = [];
  let cur: number[] | null = null;
  for (let k = 1; k <= n; k++) {
    const i = first + k;
    if (up[i % n]) {
      if (!cur) {
        cur = [];
        runs.push(cur);
      }
      cur.push(i);
    } else {
      cur = null;
    }
  }
  /** Where a run whose end station is `k` really ends, toward the stretch beyond it (`dir`). */
  const end = (k: number, inside: number, beyond: number) => {
    const s = at(k);
    if (breaks.has(st[((k % n) + n) % n])) return s;
    return sampler.perimeterAt(s).ny < 0 ? upwardEdge(sampler, s, beyond) : upwardEdge(sampler, inside, s);
  };
  const paths: string[] = [];
  for (const run of runs) {
    const head = run[0];
    const tail = run[run.length - 1] + 1;
    const ss = [
      end(head, mid(head), mid(head - 1)),
      ...run.slice(1).map((k) => at(k)),
      end(tail, mid(tail - 1), mid(tail)),
    ];
    const pts: Pt[] = ss.map((s) => sampler.perimeterAt(s));
    let d = `M ${trimNumber(pts[0].x, 3)} ${trimNumber(pts[0].y, 3)}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${trimNumber(pts[i].x, 3)} ${trimNumber(pts[i].y, 3)}`;
    paths.push(d);
  }
  return paths;
}

interface GlassStrokesProps {
  sampler: BaseSampler;
  bezelAlpha: number;
  /** CSS px. */
  bezelWidth: number;
  rimAlpha: number;
  /** CSS px. */
  rimWidth: number;
}

/** The glassy effects' top two passes: a white bezel along the upward-facing perimeter, then a dark rim all round. */
export function GlassStrokes({ sampler, bezelAlpha, bezelWidth, rimAlpha, rimWidth }: GlassStrokesProps) {
  return (
    <>
      {upwardRunPaths(sampler).map((d, i) => (
        <path
          key={`bz-${i}`}
          d={d}
          fill="none"
          stroke="white"
          strokeOpacity={bezelAlpha}
          strokeWidth={bezelWidth}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ pointerEvents: 'none' }}
        />
      ))}
      <path
        d={sampler.bodyPath}
        fill="none"
        stroke="black"
        strokeOpacity={rimAlpha}
        strokeWidth={rimWidth}
        vectorEffect="non-scaling-stroke"
        style={{ pointerEvents: 'none' }}
      />
    </>
  );
}
