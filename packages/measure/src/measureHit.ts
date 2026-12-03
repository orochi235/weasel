import { pointSegmentDistance } from '@weasel-js/geom';
import { nodeGates, type NodeId, nodesAsShown, type Scene, shownLookup, type SnapSource } from '@weasel-js/core';
import { measureEndsOf, type MeasureEnd, type MeasurePoint } from './measurement';
import { measureIds, type Measurements } from './measurements';

/** Which part of which measurement lies under a point. */
export interface MeasureHit {
  id: NodeId;
  part: MeasureEnd | 'line';
}


/**
 * The measurement under `p`, newest first: an end within `tolerance` world
 * units of it, else a line within the same distance. The ends of `prefer`
 * (the picked measurement) come before every other's, so a handle drawn on
 * it stays grabbable under a newer measurement's coinciding end. A hidden or
 * locked measurement (`nodeGates`) is passed over.
 */
export function measureHitAt(
  scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer' | 'get' | 'layers' | 'overrides'>,
  ms: Pick<Measurements, 'layer'>,
  p: MeasurePoint,
  tolerance: number,
  prefer: NodeId | null = null,
): MeasureHit | null {
  const gates = nodeGates(scene);
  // Hit where the ends are shown: a gesture moving one publishes it as a data override.
  const shown = shownLookup(scene);
  const ids = measureIds(scene, ms).reverse().filter((id) => !gates.hidden(id) && !gates.locked(id));
  const endOrder = prefer !== null && ids.includes(prefer) ? [prefer, ...ids.filter((id) => id !== prefer)] : ids;
  for (const id of endOrder) {
    const ends = measureEndsOf(shown.get(id));
    if (!ends) continue;
    for (const part of ['end', 'start'] as const) {
      if (Math.hypot(p.x - ends[part].x, p.y - ends[part].y) <= tolerance) return { id, part };
    }
  }
  for (const id of ids) {
    const ends = measureEndsOf(shown.get(id));
    if (ends && pointSegmentDistance(p.x, p.y, ends.start.x, ends.start.y, ends.end.x, ends.end.y) <= tolerance) return { id, part: 'line' };
  }
  return null;
}

/** Options for `measureEndSource`. */
export interface MeasureEndSourceOptions {
  /** Overrides the canvas's reach for measurement ends, in screen px. */
  reachPx?: number;
}

/** The ends of every shown measurement as snap targets for a pointer probe. */
export function measureEndSource(opts: MeasureEndSourceOptions = {}): SnapSource {
  return {
    id: 'measure-ends',
    roles: ['pointer'],
    ...(opts.reachPx !== undefined ? { reachPx: opts.reachPx } : {}),
    *collect(q) {
      if (!q.scene) return;
      const gates = nodeGates(q.scene);
      const skip = new Set(q.exclude);
      const reach = q.reachWorld(q.reachPx);
      for (const node of nodesAsShown(q.scene.overrides, q.scene.renderOrderNodes())) {
        const ends = measureEndsOf(node);
        if (!ends || skip.has(node.id) || gates.hidden(node.id)) continue;
        for (const end of [ends.start, ends.end]) {
          const at = { x: end.x, y: end.y };
          for (const p of q.probes) {
            if (Math.hypot(at.x - p.at.x, at.y - p.at.y) > reach) continue;
            yield { probe: p.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'center' } };
          }
        }
      }
    },
  };
}
