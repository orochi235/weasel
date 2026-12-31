import { pointSegmentDistance, type Scale2, scaleDelta } from '@weasel-js/geom';
import { nodeGates, nodesAsShown, type Scene, shownLookup, type SnapSource } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { measureEndsOf, type MeasureEnd, type MeasurePoint } from './measurement';
import { shownMeasureIds, type Measurements } from './measurements';

/** Which part of which measurement lies under a point. */
export interface MeasureHit {
  id: NodeId;
  part: MeasureEnd | 'line';
}


/**
 * The measurement under `p`, topmost first: an end within `reachPx` screen
 * pixels of it, else a line within the same distance, measured on screen
 * through the view's per-axis `scale`, as the handles are drawn. Where both
 * ends of one measurement are in reach, the nearer one on screen. The ends of
 * `prefer` (the picked measurement) come before every other's, so a handle
 * drawn on it stays grabbable under a higher measurement's coinciding end. A
 * hidden or locked measurement (`nodeGates`) is passed over.
 */
export function measureHitAt(
  scene: Pick<Scene<unknown, string, unknown>, 'nodesOnLayer' | 'get' | 'layers' | 'overrides'>,
  ms: Pick<Measurements, 'layer'>,
  p: MeasurePoint,
  reachPx: number,
  scale: Scale2,
  prefer: NodeId | null = null,
): MeasureHit | null {
  const gates = nodeGates(scene);
  // Hit where the ends are shown: a gesture moving one publishes it as a data override.
  const shown = shownLookup(scene);
  const ids = shownMeasureIds(scene, ms, gates).reverse().filter((id) => !gates.locked(id));
  const endOrder = prefer !== null && ids.includes(prefer) ? [prefer, ...ids.filter((id) => id !== prefer)] : ids;
  const onScreen = (q: MeasurePoint): number => {
    const d = scaleDelta(p.x - q.x, p.y - q.y, scale);
    return Math.hypot(d.x, d.y);
  };
  for (const id of endOrder) {
    const ends = measureEndsOf(shown.get(id));
    if (!ends) continue;
    const toEnd = onScreen(ends.end);
    const toStart = onScreen(ends.start);
    const part = toStart < toEnd ? 'start' : 'end';
    if (Math.min(toStart, toEnd) <= reachPx) return { id, part };
  }
  for (const id of ids) {
    const ends = measureEndsOf(shown.get(id));
    if (!ends) continue;
    const { start: a, end: b } = ends;
    const d = pointSegmentDistance(p.x * scale.x, p.y * scale.y, a.x * scale.x, a.y * scale.y, b.x * scale.x, b.y * scale.y);
    if (d <= reachPx) return { id, part: 'line' };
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
      for (const node of nodesAsShown(q.scene.overrides, q.scene.renderOrderNodes())) {
        const ends = measureEndsOf(node);
        if (!ends || skip.has(node.id) || gates.hidden(node.id) || q.drawnAs?.(node.id) === null) continue;
        for (const end of [ends.start, ends.end]) {
          const at = { x: end.x, y: end.y };
          for (const p of q.probes) {
            if (!q.inReach(p, at)) continue;
            yield { probe: p.id, locus: { at, dirs: [] }, mark: { kind: 'point', at, glyph: 'center' } };
          }
        }
      }
    },
  };
}
