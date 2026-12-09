import { trimNumber } from '@weasel-js/geom';
import type { BaseSampler } from '../bases/types';

const BEZEL_SAMPLES = 240;

type Pt = { x: number; y: number };

/** Bisection steps that find where a run of upward samples ends between two samples. */
const EDGE_STEPS = 16;

/**
 * The arc length, between `up` (whose normal points up) and `down` (whose normal does not), where the
 * normal stops pointing up: a run's true end, which a corner can put anywhere between two samples.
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
 * normal-aware rather than bbox-aligned, so a bezel drawn on it works on any silhouette. Each run
 * reaches to where its normal stops pointing up, between samples, and a run crossing s=0 comes back
 * as one path.
 */
export function upwardRunPaths(sampler: BaseSampler): string[] {
  const total = sampler.totalCss;
  const step = total / BEZEL_SAMPLES;
  const up: boolean[] = [];
  for (let i = 0; i < BEZEL_SAMPLES; i++) up.push(sampler.perimeterAt(i * step).ny < 0);
  // Start the scan just after a sample that does not point up, so no run crosses the scan's end.
  const first = up.indexOf(false);
  if (first < 0) return [];
  const runs: number[][] = [];
  let cur: number[] | null = null;
  for (let k = 1; k <= BEZEL_SAMPLES; k++) {
    const i = first + k;
    if (up[i % BEZEL_SAMPLES]) {
      if (!cur) {
        cur = [];
        runs.push(cur);
      }
      cur.push(i);
    } else {
      cur = null;
    }
  }
  const paths: string[] = [];
  for (const run of runs) {
    const head = run[0];
    const tail = run[run.length - 1];
    const ss = [
      upwardEdge(sampler, head * step, (head - 1) * step),
      ...run.map((i) => i * step),
      upwardEdge(sampler, tail * step, (tail + 1) * step),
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
