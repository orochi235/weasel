/**
 * The inflated obstacles one search routes around, and the two questions it
 * asks of them: is this point inside one, and does this axis-aligned step
 * cross one's interior. Boundaries are free, so a route may run along an
 * inflated edge.
 */
import { SpatialHash } from './hash';
import { blocks, obstacleKey, type AvoidObstacle, type BlockedEdge, type Box } from './types';
import { rectsIntersect, growRect } from '@weasel-js/geom';

/** An obstacle grown by the clearance. */
export interface Inflated {
  obstacle: AvoidObstacle;
  box: Box;
}

const EPS = 1e-7;

/** `obstacle`'s box grown by the clearance kept from it: `labelClearance`
 *  for a label, `clearance` for anything else. */
export const inflatedBox = (obstacle: AvoidObstacle, clearance: number, labelClearance = clearance): Box =>
  growRect(obstacle.box, obstacle.kind === 'label' ? labelClearance : clearance);

/** Every obstacle, inflated, filed in a spatial hash: a label by
 *  `labelClearance`, anything else by `clearance`. */
export class ObstacleIndex {
  private readonly byId = new Map<string, Inflated>();
  private readonly hash = new SpatialHash<Inflated>();

  constructor(obstacles: readonly AvoidObstacle[], private readonly clearance: number, private readonly labelClearance = clearance) {
    for (const obstacle of obstacles) this.file(obstacle);
  }

  private file(obstacle: AvoidObstacle): void {
    const item = { obstacle, box: inflatedBox(obstacle, this.clearance, this.labelClearance) };
    this.byId.set(obstacleKey(obstacle), item);
    this.hash.insert(item, item.box);
  }

  /** Obstacle `id` as filed, inflated. */
  get(id: string): Inflated | undefined {
    return this.byId.get(id);
  }

  /** File `obstacle` in place of the one with its id, which leaves the hash. */
  replace(obstacle: AvoidObstacle): void {
    const old = this.byId.get(obstacleKey(obstacle));
    if (old !== undefined) this.hash.remove(old, old.box);
    this.file(obstacle);
  }

  /** The inflated obstacles touching `box`. */
  near(box: Box, out: Inflated[] = []): Inflated[] {
    const start = out.length;
    this.hash.query(box, out);
    // The hash answers whole cells, which fall differently as a scene moves; a search must not see that.
    let k = start;
    for (let i = start; i < out.length; i++) if (rectsIntersect(out[i]!.box, box)) out[k++] = out[i]!;
    out.length = k;
    return out;
  }

  /** Remove obstacle `id`, if it is filed. */
  delete(id: string): void {
    const old = this.byId.get(id);
    if (old === undefined) return;
    this.hash.remove(old, old.box);
    this.byId.delete(id);
  }

  /** A view of the index for connector `edge`. */
  forEdge(edge: BlockedEdge): EdgeObstacles {
    return new EdgeObstacles(this, edge);
  }
}

/** The obstacles that block one connector. */
export class EdgeObstacles {
  private readonly scratch: Inflated[] = [];

  constructor(private readonly index: ObstacleIndex, private readonly edge: BlockedEdge) {}

  /** The inflated boxes blocking this connector that touch `box`. */
  near(box: Box): Box[] {
    this.scratch.length = 0;
    const out: Box[] = [];
    for (const o of this.index.near(box, this.scratch)) if (blocks(o.obstacle, this.edge)) out.push(o.box);
    return out;
  }

  /** Whether `(x, y)` lies strictly inside a blocking obstacle. */
  inside(x: number, y: number): boolean {
    this.scratch.length = 0;
    for (const o of this.index.near({ x, y, width: 0, height: 0 }, this.scratch)) {
      const b = o.box;
      if (x > b.x + EPS && x < b.x + b.width - EPS && y > b.y + EPS && y < b.y + b.height - EPS && blocks(o.obstacle, this.edge)) return true;
    }
    return false;
  }

  /** Whether the axis-aligned step from `(x0, y0)` to `(x1, y1)` crosses a
   *  blocking obstacle's interior. */
  crosses(x0: number, y0: number, x1: number, y1: number): boolean {
    const lx = Math.min(x0, x1);
    const hx = Math.max(x0, x1);
    const ly = Math.min(y0, y1);
    const hy = Math.max(y0, y1);
    this.scratch.length = 0;
    for (const o of this.index.near({ x: lx, y: ly, width: hx - lx, height: hy - ly }, this.scratch)) {
      const b = o.box;
      if (hx > b.x + EPS && lx < b.x + b.width - EPS && hy > b.y + EPS && ly < b.y + b.height - EPS
        && blocks(o.obstacle, this.edge)) return true;
    }
    return false;
  }
}
