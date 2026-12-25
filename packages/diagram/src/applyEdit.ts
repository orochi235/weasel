/**
 * Writing what `DiagramView` reports back into the `DiagramData` it was built
 * from, the way each report's docs say to store it.
 */
import type { DiagramEdit } from './batchedEdits';
import type { DataContainer, DataEdge, DataLane, DataNode, DiagramData } from './dataTypes';
import { edgeIdOf } from './edgeId';
import type { NodeResize } from './diagramViewProps';

/** Options for {@link applyDiagramEdit} and {@link applyNodeResizes}. */
export interface ApplyEditOptions {
  /** Pin what moved, so the next `diagramScene` leaves it where it was left. False unpins it. Default true. */
  pin?: boolean;
}

/** `item` pinned, or with `pin` false, not pinned whatever it was. */
function pinnedAs<T extends { pinned?: boolean }>(item: T, pin: boolean): T {
  if (pin) return { ...item, pinned: true };
  const next = { ...item };
  delete next.pinned;
  return next;
}

/** `data` with `edit` stored in it: each moved node at its new place and
 *  pinned, moved into the region its move names as `parent` (`null` for the
 *  top level), each rerouted edge's `routed` and `routedPorts` (its `waypoints`
 *  and `routedPorts` where the route is `authored`, the other cleared), each region
 *  `box` pinned where it was left, each pool's `lanes` in their new order and
 *  sizes, and a released container, pool or lane gone with its members handed
 *  to the region that held it (a lane's, to the region holding its pool). A `title` edit changes nothing: the host edits the label.
 *  What the edit does not name is returned as it was.
 *
 *  `pin: false` leaves moved nodes and boxes unpinned, one pinned before included, for data `diagramScene`
 *  builds with `layout: 'none'`, where nothing lays them out again and a later
 *  `DiagramViewApi.layout` run should still move them. */
export function applyDiagramEdit(data: DiagramData, edit: DiagramEdit, opts: ApplyEditOptions = {}): DiagramData {
  const pin = opts.pin ?? true;
  let containers = data.containers;
  for (const m of edit.moves) {
    if (m.parent !== undefined && containers !== undefined) containers = reparent(containers, m.id, m.parent);
  }
  for (const e of edit.containers) {
    if (containers === undefined) break;
    if (e.kind === 'box') {
      containers = containers.map((c) => (c.id === e.id ? pinnedAs({ ...c, box: e.box }, pin) : c));
      if (e.parent !== undefined) containers = reparent(containers, e.id, e.parent);
    } else if (e.kind === 'lanes') {
      containers = containers.map((c) => (c.id === e.pool && c.role === 'pool' ? { ...c, lanes: relaned(c.lanes ?? [], e.lanes) } : c));
    } else if (e.kind === 'release') {
      containers = release(containers, e.id);
    }
  }
  const at = new Map(edit.moves.map((m) => [m.id, { x: m.x, y: m.y }]));
  const routes = new Map(edit.routes.map((r) => [r.id, r]));
  return {
    ...data,
    nodes: at.size === 0 ? data.nodes : data.nodes.map((n): DataNode => {
      const to = at.get(n.id);
      return to === undefined ? n : pinnedAs({ ...n, at: to }, pin);
    }),
    edges: routes.size === 0 ? data.edges : data.edges.map((e): DataEdge => {
      const r = routes.get(edgeIdOf(e));
      if (r === undefined) return e;
      const { routed: _r, waypoints: _w, ...rest } = e;
      return r.authored ? { ...rest, waypoints: r.waypoints, routedPorts: r.ports } : { ...rest, routed: r.waypoints, routedPorts: r.ports };
    }),
    ...(containers === undefined ? {} : { containers }),
  };
}

/** `data` with each resized node's box stored as its `at`, `width` and
 *  `height`, pinned unless `pin` is false, as `onResize` says to. */
export function applyNodeResizes(data: DiagramData, resizes: readonly NodeResize[], opts: ApplyEditOptions = {}): DiagramData {
  const pin = opts.pin ?? true;
  const by = new Map(resizes.map((r) => [r.id, r]));
  return {
    ...data,
    nodes: data.nodes.map((n): DataNode => {
      const r = by.get(n.id);
      return r === undefined ? n : pinnedAs({ ...n, at: { x: r.x, y: r.y }, width: r.width, height: r.height }, pin);
    }),
  };
}

const without = (ids: readonly string[] | undefined, id: string) => ids?.filter((x) => x !== id);

/** `id` out of every region's members and into `parent`'s, last. */
function reparent(containers: readonly DataContainer[], id: string, parent: string | null): DataContainer[] {
  return containers.map((c): DataContainer => {
    if (c.role === 'pool') {
      const lanes = c.lanes?.map((l): DataLane => ({
        ...l,
        members: l.id === parent ? [...(without(l.members, id) ?? []), id] : without(l.members, id),
      }));
      return lanes === undefined ? c : { ...c, lanes };
    }
    const members = c.id === parent ? [...(without(c.members, id) ?? []), id] : without(c.members, id);
    return members === undefined ? c : { ...c, members };
  });
}

function relaned(was: readonly DataLane[], order: readonly { id: string; size: number }[]): DataLane[] {
  const by = new Map(was.map((l) => [l.id, l]));
  return order.map(({ id, size }) => ({ ...(by.get(id) ?? { id }), size }));
}

/** The container, pool or lane gone, its members in its place in whichever region held it: a pool's are its
 *  lanes', and a lane's go just past its pool, which stays and would paint over them, as the scene's release
 *  puts them. */
function release(containers: readonly DataContainer[], id: string): DataContainer[] {
  const gone = containers.find((c) => c.id === id);
  const pool = gone === undefined ? containers.find((c) => c.lanes?.some((l) => l.id === id)) : undefined;
  const lane = pool?.lanes?.find((l) => l.id === id);
  if (gone === undefined && lane === undefined) return [...containers];
  const freed = lane !== undefined
    ? lane.members ?? []
    : gone!.role === 'pool' ? (gone!.lanes ?? []).flatMap((l) => l.members ?? []) : gone!.members ?? [];
  const lift = (ids: readonly string[] | undefined) => {
    if (lane !== undefined) return ids?.includes(pool!.id) ? ids.flatMap((m) => (m === pool!.id ? [m, ...freed] : [m])) : ids;
    return ids?.includes(id) ? ids.flatMap((m) => (m === id ? freed : [m])) : ids;
  };
  return containers.filter((c) => c.id !== id).map((c): DataContainer => {
    if (c.role === 'pool') {
      const lanes = c.lanes?.filter((l) => l.id !== id).map((l): DataLane => {
        const m = lift(l.members);
        return m === undefined ? l : { ...l, members: m };
      });
      return lanes === undefined ? c : { ...c, lanes };
    }
    const members = lift(c.members);
    return members === undefined ? c : { ...c, members };
  });
}
