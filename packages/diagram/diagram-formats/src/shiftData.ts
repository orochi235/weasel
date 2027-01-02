/** A page's `DiagramData` moved as a whole: what puts page coordinates into the world. */
import type { Point as Vec2 } from '@weasel-js/geom';
import type { DataContainer, DataEdge, DiagramData, DiagramLabel } from '@weasel-js/diagram';

const shift = (p: Vec2, by: Vec2): Vec2 => ({ x: p.x + by.x, y: p.y + by.y });

function shiftPlacement(label: DiagramLabel, by: Vec2): DiagramLabel {
  const moved = typeof label.at === 'object' ? { ...label, at: { ...label.at, near: shift(label.at.near, by) } } : label;
  return label.draggedFrom === undefined ? moved : { ...moved, draggedFrom: shiftPlacement(label.draggedFrom, by) };
}

/** `e` with its waypoints, laid-out route, and label points moved by `by`. */
export function shiftEdge(e: DataEdge, by: Vec2): DataEdge {
  if (by.x === 0 && by.y === 0) return e;
  const ends = e.endLabelPlacements;
  return {
    ...e,
    ...(e.waypoints !== undefined ? { waypoints: e.waypoints.map((p) => shift(p, by)) } : {}),
    ...(e.routed !== undefined ? { routed: e.routed.map((p) => shift(p, by)) } : {}),
    ...(e.labelPlacement !== undefined ? { labelPlacement: shiftPlacement(e.labelPlacement, by) } : {}),
    ...(ends !== undefined ? { endLabelPlacements: {
      ...(ends.from !== undefined ? { from: shiftPlacement(ends.from, by) } : {}),
      ...(ends.to !== undefined ? { to: shiftPlacement(ends.to, by) } : {}),
    } } : {}),
  };
}

const shiftContainer = (c: DataContainer, by: Vec2): DataContainer =>
  (c.box === undefined ? c : { ...c, box: { ...c.box, ...shift(c.box, by) } });

/** `data` with every node place, region box, waypoint, laid-out route, and label point moved by `by`. */
export function shiftData(data: DiagramData, by: Vec2): DiagramData {
  if (by.x === 0 && by.y === 0) return data;
  return {
    ...data,
    nodes: data.nodes.map((n) => (n.at === undefined ? n : { ...n, at: shift(n.at, by) })),
    edges: data.edges.map((e) => shiftEdge(e, by)),
    ...(data.containers !== undefined ? { containers: data.containers.map((c) => shiftContainer(c, by)) } : {}),
  };
}

/** The ids an edge can end at on a page of `data`: its nodes, clusters, containers, and lanes. */
export function itemIdsOf(data: DiagramData): string[] {
  const containers = data.containers ?? [];
  return [
    ...data.nodes.map((n) => n.id), ...(data.clusters ?? []).map((c) => c.id), ...containers.map((c) => c.id),
    ...containers.flatMap((c) => (c.lanes ?? []).map((l) => l.id)),
  ];
}
