/**
 * `laneStackLayout` — a pool's lanes, stacked along one axis in the order they
 * sit and stretched across the body past the header. The pool's size along
 * the stack is the sum of its lanes, and its header where that is on the
 * stack's axis; its size across is the author's.
 *
 * The header is the pool trait's own where the layout is handed the pool's node,
 * and a child whose node is no lane stays where it is. Which nodes a pool admits
 * (lanes) is `diagramCanDropInto`'s call.
 */
import {
  type ContainerBounds,
  type LayoutArrival,
  type LayoutChild,
  type LayoutContainer,
  type LayoutDrop,
  type LayoutStrategy,
  type RectPose,
  dropOpsFor,
  sameValue,
} from '@weasel-js/core';
import { titlePose } from './titlePose';
import { bodyBox, diagramContainerOf, headedBy, layoutHeaderOf, findRegionTitle, type ContainerHeader } from './trait';

/** Options for {@link laneStackLayout}. */
export interface LaneStackOptions {
  /** The axis lanes stack along: `'y'` for a pool of rows, `'x'` for columns. */
  axis: 'x' | 'y';
  /** The header's depth, across the stack, for a pool whose node carries no header. Default {@link POOL_HEADER_SIZE}. */
  headerSize?: number;
}

/** A pool header's default depth. */
export const POOL_HEADER_SIZE = 32;
/** The least a lane is along the stack. */
export const MIN_LANE_SIZE = 40;

type Lane = LayoutChild<RectPose>;

/** Whether two poses draw the same box: a stored one may spell out a `rotation` of 0 that a laid-out one leaves off. */
const samePlace = (a: RectPose, b: RectPose): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height && (a.rotation ?? 0) === (b.rotation ?? 0)
  && sameValue(a.transform, b.transform);

/** Where a lane sits along its pool's stack: its middle along `axis`. Every reader of a pool's lane order sorts by it. */
export const laneMiddle = (axis: 'x' | 'y', p: { x?: number; y?: number; width?: number; height?: number }): number =>
  (p[axis] ?? 0) + (p[axis === 'y' ? 'height' : 'width'] ?? 0) / 2;

/** The header a pool stacking along `axis` has: across the stack, at its start. */
export const poolHeader = (axis: 'x' | 'y', size = POOL_HEADER_SIZE): ContainerHeader =>
  ({ side: axis === 'y' ? 'left' : 'top', size });

/** How much of a pool's length along its stack its header takes: 0 for one across the stack. Not cut to the pool, which
 *  may yet grow to hold it. */
const headerAlong = (axis: 'x' | 'y', header: ContainerHeader): number =>
  (header.side === 'top') === (axis === 'y') && header.size > 0 ? header.size : 0;

/** `bounds` made `length` long along `axis`. */
const withLength = (axis: 'x' | 'y', bounds: ContainerBounds, length: number): ContainerBounds =>
  (axis === 'y' ? { ...bounds, height: length } : { ...bounds, width: length });

/** Where lanes of the given sizes sit, in order, past the header of a pool at `bounds`. */
export function stackedLanes(
  axis: 'x' | 'y',
  bounds: ContainerBounds,
  header: ContainerHeader,
  lanes: readonly { id: string; size: number }[],
): Map<string, RectPose> {
  const body = bodyBox(bounds, header);
  const out = new Map<string, RectPose>();
  let at = bounds[axis] + headerAlong(axis, header);
  for (const { id, size } of lanes) {
    out.set(id, axis === 'y'
      ? { x: body.x, y: at, width: body.width, height: size }
      : { x: at, y: body.y, width: size, height: body.height });
    at += size;
  }
  return out;
}

const STACK_AXIS = new WeakMap<object, 'x' | 'y'>();

/** `layout`, marked as the layout of a pool or lane stacking along `axis`, which {@link regionAxisOf} reads first. */
export function stacksAlong<L extends object>(layout: L, axis: 'x' | 'y'): L {
  STACK_AXIS.set(layout, axis);
  return layout;
}

/** The axis a pool or lane stacks along: its layout's where that is marked by {@link stacksAlong}, else its header's
 *  (a top header is a column's); undefined with neither. */
export function regionAxisOf(node: { data: unknown; layout?: unknown }): 'x' | 'y' | undefined {
  const byLayout = typeof node.layout === 'object' && node.layout !== null ? STACK_AXIS.get(node.layout) : undefined;
  if (byLayout !== undefined) return byLayout;
  const side = diagramContainerOf(node)?.header?.side;
  return side === undefined ? undefined : side === 'top' ? 'x' : 'y';
}

/** A pool stacking its lanes along `axis`. */
export function laneStackLayout(opts: LaneStackOptions): LayoutStrategy<RectPose> {
  const { axis } = opts;
  const fallback = poolHeader(axis, opts.headerSize);
  const headerOf = (container: LayoutContainer) => layoutHeaderOf(container, fallback);
  // A child handed with no node is taken for a lane, as nothing says otherwise.
  const isLane = (c: Lane) => c.node === undefined || diagramContainerOf(c.node)?.role === 'lane';
  const along = (p: { width: number; height: number }) => (axis === 'y' ? p.height : p.width);
  const titleOf = (container: LayoutContainer, children: readonly Lane[]) =>
    findRegionTitle(container.id, children, (c) => c.id, (c) => c.node?.data);
  const lanesOf = (container: LayoutContainer, children: readonly Lane[]) => {
    const title = titleOf(container, children);
    return children.filter((c) => c !== title && isLane(c)).sort((a, b) => laneMiddle(axis, a.pose) - laneMiddle(axis, b.pose));
  };
  const sizeOf = (pose: RectPose) => Math.max(MIN_LANE_SIZE, along(pose));
  const sized = (lanes: readonly Lane[]) => lanes.map((l) => ({ id: l.id, size: sizeOf(l.pose) }));
  const withTitle = (container: LayoutContainer, children: readonly Lane[], poses: Map<string, RectPose>, bounds = container.bounds) => {
    const title = titleOf(container, children);
    if (title !== undefined) poses.set(title.id, titlePose(bounds, headerOf(container)));
    return poses;
  };
  /** The pool sized to hold `lanes`, and where they sit in it. A pool left with no lane keeps its size; one that
   *  `grows` never shrinks, its last lane taking up the room the others leave. */
  const resized = (container: LayoutContainer, children: readonly Lane[], lanes: readonly Lane[], grows = false): LayoutArrival<RectPose> => {
    if (lanes.length === 0) return { poses: withTitle(container, children, new Map()) };
    const sizes = sized(lanes);
    let total = headerAlong(axis, headerOf(container)) + sizes.reduce((s, l) => s + l.size, 0);
    const room = along(container.bounds) - total;
    if (grows && room > 0) {
      sizes[sizes.length - 1]!.size += room;
      total += room;
    }
    const bounds = withLength(axis, container.bounds, total);
    return { poses: withTitle(container, children, stackedLanes(axis, bounds, headerOf(container), sizes), bounds), bounds };
  };
  /** Where the lanes sit with the drop's members stacked in at `index`, in drag order: `children` stay put. */
  const insertAt = (container: LayoutContainer, children: readonly Lane[], drop: LayoutDrop<RectPose>, index: number) => {
    const sizes = sized(lanesOf(container, children));
    sizes.splice(index, 0, ...drop.members.map((m) => ({ id: m.id, size: sizeOf(m.pose) })));
    return stackedLanes(axis, container.bounds, headerOf(container), sizes);
  };
  const shifted: LayoutStrategy<RectPose>['reflowPoses'] = (container, children, drop, target) =>
    target === null ? new Map() : insertAt(container, children, drop, (target.meta as { index: number }).index);

  /** The lanes as they rest, each at least {@link MIN_LANE_SIZE}: the last takes up any change in the pool's size
   *  along the stack, down to its least, and a pool too small for that grows back to hold them. */
  const rest = (container: LayoutContainer, children: readonly Lane[]): LayoutArrival<RectPose> => {
    const sizes = sized(lanesOf(container, children));
    const last = sizes[sizes.length - 1];
    if (last === undefined) return { poses: withTitle(container, children, new Map()) };
    const header = headerOf(container);
    const before = headerAlong(axis, header) + sizes.slice(0, -1).reduce((s, l) => s + l.size, 0);
    const room = along(container.bounds) - before;
    // The pool grows only when the last lane would fall short of its least; a sum compared back against the pool
    // would read rounding as a resize.
    if (room >= MIN_LANE_SIZE) {
      last.size = room;
      return { poses: withTitle(container, children, stackedLanes(axis, container.bounds, header, sizes)) };
    }
    last.size = MIN_LANE_SIZE;
    const bounds = withLength(axis, container.bounds, before + MIN_LANE_SIZE);
    return { poses: withTitle(container, children, stackedLanes(axis, bounds, header, sizes), bounds), bounds };
  };

  return headedBy(stacksAlong({
    snap: {
      pickTarget(targets, pointer) {
        const p = axis === 'y' ? pointer.y : pointer.x;
        let best = null;
        for (const t of targets) {
          if (best === null || Math.abs(t.origin[axis] - p) < Math.abs(best.origin[axis] - p)) best = t;
        }
        return best;
      },
    },

    childPoses: (container, children) => rest(container, children).poses,
    fit: rest,

    getDropTargets(container, children, drop) {
      const lead = drop.members[0];
      if (lead === undefined) return [];
      const count = lanesOf(container, children).length;
      const targets = [];
      for (let index = 0; index <= count; index++) {
        const pose = insertAt(container, children, drop, index).get(lead.id)!;
        targets.push({ pose, origin: { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 }, meta: { index } });
      }
      return targets;
    },

    reflowPoses: shifted,

    commitDrop: (container, children, drop, target) =>
      dropOpsFor(children, drop, shifted(container, children, drop, target), { drop: 'Move lane', shift: 'Shift lane' },
        samePlace),

    arrive: (container, children) => resized(container, children, lanesOf(container, children), true),
    depart: (container, children) => resized(container, children, lanesOf(container, children)),

    dropRegion(container) {
      const b = container.bounds;
      const body = bodyBox(b, headerOf(container));
      return { kind: 'rect', x: body.x - b.x, y: body.y - b.y, width: body.width, height: body.height };
    },

    releaseDrop: () => [],
  }, axis), fallback);
}
