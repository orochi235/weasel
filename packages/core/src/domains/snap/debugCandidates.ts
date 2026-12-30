import { nearestInSpan, type SnapResolution, type Vec } from '@weasel-js/geom/nd';
import type { SnapDebugWriter } from '@weasel-js/routing';
import { fromPlane, type PlaneMap } from 'core/viewport/parallax';
import type { GatheredCandidate } from './gather';
import type { SnapProbeAt } from './types';
import type { Point } from '@weasel-js/geom';

/** Replaces the sink's snap records with one frame's candidates: where each
 *  would put its probe, accepted when the result meets it. Camera world. */
export function recordSnapCandidates(
  debug: SnapDebugWriter,
  candidates: readonly GatheredCandidate<Point>[],
  result: SnapResolution<unknown>,
  resolve: (candidates: readonly GatheredCandidate<Point>[]) => SnapResolution<unknown>,
  probes: readonly SnapProbeAt[],
  base: Vec,
  plane: PlaneMap | null,
): void {
  const records = [];
  const met = new Set(result.satisfied);
  const at = new Map(probes.map((q) => [q.id, q.at]));
  for (const c of candidates) {
    const p = at.get(c.probe);
    if (!p) continue;
    const accepted = met.has(c);
    const delta = accepted ? result.delta : soloLanding(c, resolve);
    const [x, y] = delta ? [p.x + delta[0]!, p.y + delta[1]!]
      : nearestInSpan(c.locus, [p.x + base[0]!, p.y + base[1]!], c.span);
    records.push({ point: plane ? fromPlane(plane, { x, y }) : { x, y }, accepted });
  }
  debug.write(records);
}

function soloLanding(
  candidate: GatheredCandidate<Point>,
  resolve: (candidates: readonly GatheredCandidate<Point>[]) => SnapResolution<unknown>,
): Vec | undefined {
  const alone = resolve([{ ...candidate, reachPx: Infinity }]);
  return alone.satisfied.length ? alone.delta : undefined;
}
