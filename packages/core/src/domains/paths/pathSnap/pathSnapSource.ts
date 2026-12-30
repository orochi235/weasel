import { findPathSnap, findPathSnaps, PATH_SNAP_KINDS, type PathSnapKind, type Point } from '@weasel-js/geom';
import type { WorldPoint } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import { DEFAULT_SNAP_PX } from 'domains/snap/session2d';
import type { SnapExtent } from 'domains/snap/reach';
import type { SnapDetail, SnapSource } from 'domains/snap/types';
import { PATH_SNAP_LABELS } from './glyphs';
import { sceneSnapIndex } from './sceneIndex';

/** Options for `pathSnapSource`. */
export interface PathSnapSourceOptions {
  /** The kinds offered. Default: every kind. */
  only?: readonly PathSnapKind[];
  /** Kinds to turn on or off. A kind not named is on. */
  kinds?: Partial<Record<PathSnapKind, boolean>>;
  /** Overrides the canvas's reach for path targets, in screen px. */
  reachPx?: number;
}

/**
 * The scene's paths as snap targets: a point for every enabled kind of
 * target in range of a pointer or geometry probe. `nearest` is offered only
 * when no other kind is in range of that probe. Tangent and perpendicular
 * targets need the query's `origin`.
 */
export function pathSnapSource(opts: PathSnapSourceOptions = {}): SnapSource {
  const kinds = (opts.only ?? PATH_SNAP_KINDS).filter((k) => opts.kinds?.[k] !== false);
  return {
    id: 'path-snap',
    roles: ['pointer', 'geometry'],
    ...(opts.reachPx !== undefined ? { reachPx: opts.reachPx } : {}),
    *collect(q) {
      if (!q.scene) return;
      const { ids, index, admits, dependents } = sceneSnapIndex(q.scene, q.also);
      const exclude = new Set(q.exclude);
      if (dependents) {
        for (const id of exclude) for (const dependent of dependents.get(id) ?? []) exclude.add(dependent);
      }
      const skip = (i: number) => {
        const id = ids[i];
        if (id === null) return false;
        return exclude.has(id) || drawsNoPath(q.drawnAs, id);
      };
      for (const p of q.probes) {
        const hits = findPathSnaps(index, p.at, { ...reachAbout(q.reachBounds(p)), kinds, skip, ...(admits ? { admits } : {}), ...(q.origin ? { origin: q.origin } : {}) });
        for (const h of hits) {
          const at = { x: h.x, y: h.y };
          yield {
            probe: p.id,
            locus: { at, dirs: [] },
            mark: { kind: 'point', at, glyph: h.kind, label: PATH_SNAP_LABELS[h.kind] },
          };
        }
      }
    },
  };
}

/** `reach` as a path query: its wider half as the radius, and the other axis stretched to match where the view scales
 *  the two apart. */
function reachAbout({ min, max }: SnapExtent): { radius: number; scale?: Point } {
  const x = (max.x - min.x) / 2;
  const y = (max.y - min.y) / 2;
  const radius = Math.max(x, y);
  // The two differ in rounding alone under a uniform view.
  return radius === Infinity || Math.min(x, y) >= radius * (1 - 1e-6) ? { radius } : { radius, scale: { x: radius / x, y: radius / y } };
}

/** Whether the view, as `drawnAs` reads it, shows none of `id`'s path: it draws the node as its box, or not at all. */
export function drawsNoPath(drawnAs: SnapDetail['drawnAs'], id: string): boolean {
  const rung = drawnAs?.(id);
  return rung === null || rung === 'box';
}

/** The nodes' own snap target nearest `press` within `reachPx` screen px, or the nearest
 *  point of their outline in reach if no target qualifies. Returns null if neither is in reach. A node
 *  `drawnAs` shows no path of (`drawsNoPath`) offers none, as path targets do. Leaves no mark. */
export function ownGeometryAt(
  scene: Scene<unknown, string, unknown>,
  press: WorldPoint,
  ids: readonly string[],
  scale: { x: number; y: number },
  reachPx = DEFAULT_SNAP_PX,
  drawnAs?: SnapDetail['drawnAs'],
): WorldPoint | null {
  const { ids: owners, index, admits } = sceneSnapIndex(scene);
  const own = new Set(ids);
  const hit = findPathSnap(index, press, {
    radius: reachPx,
    scale,
    ...(admits ? { admits } : {}),
    skip: (i) => {
      const id = owners[i];
      return id !== null && (!own.has(id) || drawsNoPath(drawnAs, id));
    },
  });
  return hit ? { x: hit.x, y: hit.y } : null;
}
