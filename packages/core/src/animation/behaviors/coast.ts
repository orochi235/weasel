import type { GestureContext, MovedNode } from 'interactions/gestures/types';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Animator } from '@weasel-js/animator';
import { lerp, type Rect } from '@weasel-js/geom';

/** One flick still traveling: the nodes it carries, and how a new drag of one stops it. */
export interface Coast {
  /** Whether the coast still carries node `id`: one that dropped out of it does not. */
  carries(id: string): boolean;
  stop(): void;
}

/** What a coast is started with. */
export interface CoastArgs<TPose> {
  animator: Animator;
  ctx: GestureContext<TPose>;
  /** Release velocity in world units a second. */
  vx: number;
  vy: number;
  friction: number;
  bounds: Rect | undefined;
  boundary: 'stop' | 'continue';
  d: PoseDescriptor<TPose>;
  /** The behavior's running coasts. A coast adds itself and takes itself out as it ends. */
  coasts: Set<Coast>;
  /** Every node the flick carries, the dragged root each follows, and its pose for a further world travel. */
  moved: ReadonlyMap<string, MovedNode<TPose>>;
}

let nextCoast = 0;

/** A cancel key no other coast holds. */
export const coastKey = (): string => `momentum:${nextCoast++}`;

/** Where a straight travel first meets an edge of the bounds going out. */
export interface Contact {
  /** The fraction of the travel covered when it does, 0 to 1. */
  t: number;
  /** Which axes meet an edge there; both at a corner. */
  hitX: boolean;
  hitY: boolean;
}

/** The fraction of a travel `d` from `at` along one axis at which it crosses `lo..hi` going out. */
function crossing(at: number, d: number, lo: number, hi: number): number {
  if (d > 0) return at >= hi ? 0 : at + d > hi ? (hi - at) / d : Infinity;
  if (d < 0) return at <= lo ? 0 : at + d < lo ? (lo - at) / d : Infinity;
  return Infinity;
}

/**
 * Where a top-left corner traveling in a straight line by `(dx, dy)` from `(x, y)` first crosses an
 * edge of `bounds` going out: a corner on an edge and heading out meets it at once, and one sliding
 * along an edge or heading in meets nothing. Null with no bounds or no such crossing. A coast's two
 * axes share one friction, so its path is a straight line and this point is exact whatever the frame
 * rate: both coasts ask it of each frame's travel.
 */
export function firstContact(
  bounds: CoastArgs<unknown>['bounds'],
  x: number,
  y: number,
  dx: number,
  dy: number,
): Contact | null {
  if (!bounds) return null;
  const tx = crossing(x, dx, bounds.x, bounds.x + bounds.width);
  const ty = crossing(y, dy, bounds.y, bounds.y + bounds.height);
  const t = Math.min(tx, ty);
  if (t === Infinity) return null;
  return { t, hitX: tx === t, hitY: ty === t };
}

/**
 * A coast released at corner `(x, y)` moving at `(vx, vy)`, brought inside `bounds` before it
 * travels: the corner is put on the nearest edge, as every frame of a coast keeps it, and a velocity
 * component heading back in is kept to coast in from there, while one heading out has met that edge.
 */
export function enterBounds(
  bounds: CoastArgs<unknown>['bounds'],
  x: number,
  y: number,
  vx: number,
  vy: number,
): { x: number; y: number; hitX: boolean; hitY: boolean } {
  if (!bounds) return { x, y, hitX: false, hitY: false };
  const nx = Math.min(Math.max(x, bounds.x), bounds.x + bounds.width);
  const ny = Math.min(Math.max(y, bounds.y), bounds.y + bounds.height);
  // Outside by an axis, the velocity along it heads out where it points the way the corner was put back from.
  const hitX = nx !== x && Math.sign(x - nx) * vx > 0;
  const hitY = ny !== y && Math.sign(y - ny) * vy > 0;
  return { x: nx, y: ny, hitX, hitY };
}

/**
 * One frame of a corner's travel from `(bx, by)` to `(ax, ay)`, held inside `bounds`: where the
 * frame leaves it, and which axes met an edge on the way. Under 'stop' meeting an edge ends the
 * travel at the first contact, on both axes; under 'continue' only the axis that met the edge stops
 * on it, and the other goes on to where the frame takes it.
 */
export function stepCorner(
  bounds: CoastArgs<unknown>['bounds'],
  boundary: CoastArgs<unknown>['boundary'],
  bx: number,
  by: number,
  ax: number,
  ay: number,
): { x: number; y: number; hitX: boolean; hitY: boolean } {
  let hitX = false;
  let hitY = false;
  // Two axes can each meet an edge, at most once a frame.
  for (let i = 0; i < 2 && bounds; i++) {
    const c = firstContact(bounds, bx, by, ax - bx, ay - by);
    if (!c) break;
    // On the edge exactly, rather than wherever rounding puts the fraction.
    const cx = c.hitX ? (ax > bx ? bounds.x + bounds.width : bounds.x) : lerp(bx, ax, c.t);
    const cy = c.hitY ? (ay > by ? bounds.y + bounds.height : bounds.y) : lerp(by, ay, c.t);
    hitX ||= c.hitX;
    hitY ||= c.hitY;
    if (boundary === 'stop') return { x: cx, y: cy, hitX, hitY };
    if (c.hitX) ax = cx;
    if (c.hitY) ay = cy;
    bx = cx;
    by = cy;
  }
  return { x: ax, y: ay, hitX, hitY };
}
