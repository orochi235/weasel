/**
 * The snap targets a route-handle drag brings: the stops beside the dragged
 * point and each end's port axis, which exist only for that drag.
 */
import type { SnapSource, SourceCandidate } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import type { Port } from './types';

/** Options for {@link routeSnapSource}. */
export interface RouteSnapSourceOptions {
  /** Must not collide with a source the canvas asks. */
  id: string;
  /** Points a dragged handle lines up with on either axis. */
  stops: readonly Vec2[];
  /** Ports a dragged handle lines up with along their axis. */
  ports: readonly Port[];
  /** Screen px. */
  reachPx: number;
}

const BOTH: readonly Vec2[] = [{ x: 0, y: 1 }, { x: 1, y: 0 }];

function portDirections({ normal }: Port): readonly Vec2[] {
  if (normal === null) return BOTH;
  const length = Math.hypot(normal.x, normal.y);
  return length === 0 ? BOTH : [{ x: normal.x / length, y: normal.y / length }];
}

/** A pointer source for a route drag: a line through each stop on each axis,
 *  and through each port along its axis, marked from the target to where the
 *  handle lands. */
export function routeSnapSource(opts: RouteSnapSourceOptions): SnapSource {
  const targets = [
    ...opts.stops.map((at) => ({ at, dirs: BOTH })),
    ...opts.ports.map((p) => ({ at: p.point, dirs: portDirections(p) })),
  ];
  return {
    id: opts.id,
    tier: 'target',
    reachPx: opts.reachPx,
    roles: ['pointer'],
    gestures: ['point'],
    *collect(q): Iterable<SourceCandidate> {
      for (const p of q.probes) {
        const { max } = q.reachBounds(p);
        for (const t of targets) {
          for (const dir of t.dirs) {
            const along = (p.at.x - t.at.x) * dir.x + (p.at.y - t.at.y) * dir.y;
            const at = { x: t.at.x + along * dir.x, y: t.at.y + along * dir.y };
            if (dir.x === 0 || dir.y === 0) {
              if (!q.inReach(p, at)) continue;
            } else {
              // Compare in the line's perpendicular direction, accounting for non-uniform zoom.
              const across = (p.at.x - t.at.x) * dir.y - (p.at.y - t.at.y) * dir.x;
              const reach = Math.hypot((max.x - p.at.x) * dir.y, (max.y - p.at.y) * dir.x);
              if (Math.abs(across) > reach) continue;
            }
            yield {
              probe: p.id,
              locus: { at, dirs: [dir] },
              mark: (delta) => ({
                kind: 'line',
                from: t.at,
                to: { x: p.at.x - q.delta0.x + delta.x, y: p.at.y - q.delta0.y + delta.y },
              }),
            };
          }
        }
      }
    },
  };
}
