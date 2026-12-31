import { asNodeId, sceneMagnification, type SnapCollect, type SnapMark, type SnapSource } from '@weasel-js/core';
import {
  equalGaps, measureGapSpans, runsIntoAt, spacingOffers, type MeasuredGap,
} from '../guides/alignment/spacing';
import { coveredBox, coveredBoxes } from '../guides/alignment/finite';
import type { SpacingEdge } from '../guides/alignment/types';
import type { SpacingGap } from '../guides/types';
import { landedBox, sideLine } from './lines';
import { cachedPerScene, type TargetFilter } from './targets';
import type { Point, FramedRect as Bounds } from '@weasel-js/geom';

/** A side of the box the gesture moves on `axis`, at `rate` per unit of the move. */
interface Moving { axis: 'x' | 'y'; edge: SpacingEdge; rate: Point }

const TRANSLATE: readonly Moving[] = [
  { axis: 'x', edge: 'both', rate: { x: 1, y: 0 } },
  { axis: 'y', edge: 'both', rate: { x: 0, y: 1 } },
];

/** A move's whole box on each axis, else the sides a resize moves. */
function movingSides(q: SnapCollect): readonly Moving[] {
  return q.sides ? q.sides.map((s) => ({ axis: s.axis, edge: s.side, rate: s.rate })) : TRANSLATE;
}

/** Options for `spacingSnapSource`. */
export interface SpacingSnapSourceOptions {
  /** The boxes to measure gaps between, in place of the subject's siblings. */
  getTargets?: () => readonly Bounds[];
  /** Which nodes offer gaps. Narrows the default siblings; not `getTargets`. */
  filter?: TargetFilter;
  /** The color of the gaps it marks. Default: the readout layer's. */
  color?: string;
  /** The source's id, so two of them can snap on one canvas. Default `'spacing'`. */
  id?: string;
  /** Overrides the canvas's reach for these targets, in screen px. */
  reachPx?: number;
}

interface Measured { boxes: readonly Bounds[]; x: readonly MeasuredGap[]; y: readonly MeasuredGap[] }

/** The boxes as they cover the canvas (`coveredBoxes`), and their gaps. */
function measureAll(all: readonly Bounds[]): Measured {
  const boxes = coveredBoxes(all);
  return { boxes, x: measureGapSpans(boxes, 'x'), y: measureGapSpans(boxes, 'y') };
}

function gapMark(g: SpacingGap, color: string | undefined, magnification: number): SnapMark {
  const ends = g.axis === 'x'
    ? { from: { x: g.min, y: g.at }, to: { x: g.max, y: g.at } }
    : { from: { x: g.at, y: g.min }, to: { x: g.at, y: g.max } };
  return { kind: 'gap', ...ends, value: (g.max - g.min) / magnification, ...(color === undefined ? {} : { color }) };
}

/**
 * Equal spacing as snap targets: on each axis, the positions of the
 * subject's box that make its gap to a neighbor equal one already between
 * two siblings, or center it between its two neighbors. A resize moves only
 * the sides it drags; on a turned or skewed box, the sides of its
 * axis-aligned extent the drag moves. When the result meets one, it marks
 * every gap of that size, the box's own included, where the box lands; a
 * placement whose gap the box does not have where it lands, or that lands it
 * on a target it stood clear of, does not hold. The moving box and every
 * target count as the box they cover: a turned or transformed one as its
 * axis-aligned extent, a flipped one made positive.
 */
export function spacingSnapSource(opts: SpacingSnapSourceOptions = {}): SnapSource {
  const fromScene = cachedPerScene(measureAll, opts.filter);
  return {
    id: opts.id ?? 'spacing',
    ...(opts.reachPx === undefined ? {} : { reachPx: opts.reachPx }),
    roles: ['box'],
    gestures: ['move', 'resize'],
    *collect(q) {
      // The moving box is read as the targets are: the box it covers, a flipped one made positive.
      const box = q.box ? coveredBox(q.box) : null;
      const probe = q.probes.find((p) => p.role === 'box');
      const measured = opts.getTargets ? measureAll(opts.getTargets()) : fromScene(q);
      if (!box || !probe || !measured) return;
      const start = box;
      const landedAt = (delta: Point): Bounds => {
        const landed = landedBox(q, delta);
        return (landed && coveredBox(landed)) ?? start;
      };
      const { min, max } = q.reachBounds(probe);
      const half = { x: (max.x - min.x) / 2, y: (max.y - min.y) / 2 };
      const seen = new Set<string>();
      const magnification = q.scene && q.ids?.length ? sceneMagnification(q.scene, q.ids.map(asNodeId)) : 1;
      for (const { axis, edge, rate } of movingSides(q)) {
        // A move in reach lies in an ellipse `half` wide on each axis; this is its extent along `rate`.
        // An axis the side does not move adds nothing, even where reach has no end (0 × ∞ is NaN).
        const reach = Math.hypot(rate.x === 0 ? 0 : rate.x * half.x, rate.y === 0 ? 0 : rate.y * half.y);
        for (const o of spacingOffers(box, axis, edge, measured.boxes, measured[axis], reach)) {
          const key = `${axis}:${edge}:${o.delta.toFixed(6)}:${o.size.toFixed(6)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          yield {
            probe: probe.id,
            locus: sideLine(probe.at, rate, o.delta),
            mark: (delta: Point) => {
              const landed = landedAt(delta);
              return equalGaps(landed, axis, edge, o.size, measured.boxes, measured[axis]).map((g) => gapMark(g, opts.color, magnification));
            },
            // Another axis's snap can carry the box to where its neighbors leave it no such gap, or into a target
            // diagonal to it that this axis's offer, checked with the other unmoved, did not meet.
            holds: (delta: Point) => {
              const landed = landedAt(delta);
              return equalGaps(landed, axis, edge, o.size, measured.boxes, measured[axis]).length > 0 && !runsIntoAt(box, landed, measured.boxes);
            },
          };
        }
      }
    },
  };
}
