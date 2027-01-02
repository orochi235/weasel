import type { Vec2 } from '@weasel-js/core/math';
import type { Rect } from '@weasel-js/geom';

/** World units a jog stands off from the port it keeps square. */
export const JOG = 16;

export const samePoint = (a: Vec2, b: Vec2): boolean => a.x === b.x && a.y === b.y;

export type Facing = { axis: 'x' | 'y'; sign: number };

export function facingAxis(normal: Vec2 | null): Facing | null {
  if (normal === null) return null;
  const axis = Math.abs(normal.x) >= Math.abs(normal.y) ? 'x' : 'y';
  const sign = Math.sign(normal[axis]);
  return sign === 0 ? null : { axis, sign };
}

export function followsFacing(port: Vec2, away: Vec2, facing: Facing | null): boolean {
  if (facing === null) return true;
  const cross = facing.axis === 'x' ? 'y' : 'x';
  return port[cross] === away[cross] && (away[facing.axis] - port[facing.axis]) * facing.sign > 0;
}

interface LegEnd {
  point: Vec2;
  facing: Facing | null;
  box?: Rect | undefined;
}

function finiteOffset(at: number, offset: number): number {
  const shifted = at + offset;
  return Number.isFinite(shifted) ? shifted : at;
}

function stubOf({ point, facing, box }: LegEnd): Vec2 {
  if (facing === null) return point;
  const { axis, sign } = facing;
  const size = axis === 'x' ? 'width' : 'height';
  const edge = box === undefined ? point[axis] : box[axis] + (sign > 0 ? box[size] : 0);
  const limit = Number.isFinite(edge) && (edge - point[axis]) * sign > 0 ? edge : point[axis];
  return { ...point, [axis]: finiteOffset(limit, JOG * sign) };
}

function cutsBox(a: Vec2, b: Vec2, box: Rect): boolean {
  return a.y === b.y
    ? a.y > box.y && a.y < box.y + box.height && Math.max(a.x, b.x) > box.x && Math.min(a.x, b.x) < box.x + box.width
    : a.x > box.x && a.x < box.x + box.width && Math.max(a.y, b.y) > box.y && Math.min(a.y, b.y) < box.y + box.height;
}

function lanes(a: Vec2, b: Vec2, boxes: readonly Rect[], axis: 'x' | 'y'): [number, number] {
  const size = axis === 'x' ? 'width' : 'height';
  const min = Math.min(a[axis], b[axis], ...boxes.map((box) => box[axis]));
  const max = Math.max(a[axis], b[axis], ...boxes.map((box) => finiteOffset(box[axis], box[size])));
  return [finiteOffset(min, -JOG), finiteOffset(max, JOG)];
}

/** Join the outward stubs without doubling back through either port. */
export function jogBetween(from: LegEnd, to: LegEnd): Vec2[] {
  const a = stubOf(from), b = stubOf(to);
  const boxes = [from.box, to.box].filter((box): box is Rect => box !== undefined);
  const candidates = [
    [a, { x: b.x, y: a.y }, b],
    [a, { x: a.x, y: b.y }, b],
    ...lanes(a, b, boxes, 'y').map((y) => [a, { x: a.x, y }, { x: b.x, y }, b]),
    ...lanes(a, b, boxes, 'x').map((x) => [a, { x, y: a.y }, { x, y: b.y }, b]),
  ].map((run) => run.filter((point, i) => i === 0 || !samePoint(point, run[i - 1]!)));
  const forward = (run: Vec2[]) => {
    if (run.length < 2) return false;
    return (from.facing === null || !followsFacing(run[1]!, a, from.facing))
      && (to.facing === null || !followsFacing(run[run.length - 2]!, b, to.facing));
  };
  const clear = (run: Vec2[]) => run.slice(1).every((point, i) => !boxes.some((box) => cutsBox(run[i]!, point, box)));
  const join = candidates.find((run) => forward(run) && clear(run)) ?? candidates.find(forward) ?? candidates[0]!;
  const begin = samePoint(join[0]!, from.point) ? 1 : 0;
  const end = samePoint(join[join.length - 1]!, to.point) ? -1 : undefined;
  return [...join.slice(begin, end), to.point];
}
