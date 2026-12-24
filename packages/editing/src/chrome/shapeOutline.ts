/**
 * Selection outlines that follow a node's shape rather than its box.
 *
 * The outline is a world-space path stroked outward at a fixed screen width,
 * so the view transform carries it through pan and zoom without rebuilding
 * it. It starts at the edge of the node's ink, inside a stroke with no fill
 * as well as outside it.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { viewToMat3 } from '@weasel-js/renderer';
import { transformPath, type Path, type Scale2 } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import type { DrawnBoundsScene } from '@weasel-js/core';
import { edgeCarryFor, sameOutline } from './edgeCarry';
import { inkReachOf, inkRegionOf, type InkReach } from './inkReach';

/** How a shape outline reads one node each frame. */
export interface ShapeOutlineReads {
  scene: DrawnBoundsScene;
  /** Where the node is drawn this frame, in-flight preview included. */
  poseOf: (id: string) => unknown;
  /** True while a gesture previews `id` somewhere other than its committed pose. */
  inFlight: (id: string) => boolean;
  /** True when `poseOf` can answer a pose the scene's version does not cover. */
  unversioned?: boolean;
}

interface Edge {
  /** The ink the edge was built from. */
  reach: InkReach;
  edge: Path;
  /** The edge last carried to where the node is now, and the outline it was carried to. */
  carried?: { reach: InkReach; edge: Path };
}

/** Each node's drawn edge, kept between frames by the builder that traced it. */
export type EdgeCache = Map<string, Edge>;

/**
 * A per-layer builder of shape outlines. It keeps each outlined node's drawn
 * edge between frames: growing a curved silhouette past its stroke costs
 * milliseconds, so it is rebuilt only when the shape or the stroke changes.
 * A moved node's edge is carried by the move, and a node in flight reuses its
 * committed edge, carried onto the previewed outline (`edgeCarryFor`).
 */
export function createShapeOutliner(): {
  /** World-space paths to stroke, the id each traces, and the ids that have no shape to follow. */
  outline(ids: readonly string[], reads: ShapeOutlineReads, scale: Scale2): { paths: Path[]; traced: string[]; boxed: string[] };
} {
  const edges: EdgeCache = new Map();
  return {
    outline(ids, reads, scale) {
      const paths: Path[] = [];
      const traced: string[] = [];
      const boxed: string[] = [];
      for (const id of ids) {
        const edge = traceEdge(id, reads, scale, edges);
        if (edge) {
          paths.push(edge);
          traced.push(id);
        } else boxed.push(id);
      }
      if (edges.size > ids.length) {
        const live = new Set(ids);
        for (const id of edges.keys()) if (!live.has(id)) edges.delete(id);
      }
      return { paths, traced, boxed };
    },
  };
}

function traceEdge(id: string, reads: ShapeOutlineReads, scale: Scale2, edges: EdgeCache): Path | null {
  const reach = traceableReach(id, reads, scale);
  return reach && edgeOfReach(id, reach, 'unbroken', reads, edges);
}

/** `id`'s ink reach when it has a shape an outline follows, `null` for a
 *  group, a node holding members, or one with no shape. */
export function traceableReach(id: string, reads: ShapeOutlineReads, scale: Scale2): InkReach | null {
  const { scene } = reads;
  const node = scene.get(id as NodeId);
  if (!node || node.kind === 'group' || holdsMembers(scene, id as NodeId)) return null;
  return inkReachOf(id, node, reads, scale);
}

const sameScale = (a: Scale2 | null, b: Scale2 | null): boolean => a?.x === b?.x && a?.y === b?.y;

/** Whether `a` and `b` ink one outline the same way. `inheritedPaintIn` hands back the same paint while
 *  it holds, so a container's stroke edit shows here without touching the node or its silhouette. */
function sameInk(a: InkReach, b: InkReach): boolean {
  return a.stroke === b.stroke && a.inherited === b.inherited && a.filled === b.filled && a.open === b.open
    && a.outset === b.outset && a.inset === b.inset && sameScale(a.pxScale, b.pxScale);
}

/** The region `reach`'s ink covers ({@link inkRegionOf}), `null` when that is nothing: held in
 *  `edges`, which serves one `dashes`, while the shape and its ink stay as they were. */
export function edgeOfReach(
  id: string, reach: InkReach, dashes: 'drawn' | 'unbroken', reads: ShapeOutlineReads, edges: EdgeCache,
): Path | null {
  const held = edges.get(id);
  if (held && sameInk(held.reach, reach)) {
    if (sameOutline(held.reach, reach)) return held.edge;
    if (held.carried && sameOutline(held.carried.reach, reach)) return held.carried.edge;
    const carry = edgeCarryFor(held.reach, reach, reads.inFlight(id));
    if (carry) {
      const edge = transformPath(held.edge, carry);
      held.carried = { reach, edge };
      return edge;
    }
  }
  const edge = inkRegionOf(reach, dashes);
  if (edge === reach.silhouette) {
    edges.delete(id);
    return edge;
  }
  if (edge.kind === 'polygon' && edge.commands.length === 0) return null;
  edges.set(id, { reach, edge });
  return edge;
}

/** Whether `id` holds a child that can be picked on its own: a member, which its box has to take
 *  in. An unpickable child — a shape's own label or text row — is part of it, as a pick treats it. */
function holdsMembers(scene: DrawnBoundsScene, id: NodeId): boolean {
  return (scene.childrenOf?.(id) ?? []).some((child) => scene.get(child)?.pickable !== false);
}

/** Screen-space commands stroking `paths` outward at `stroke`'s width in
 *  screen pixels, painted only inside `clip`, a world-space path, when given. */
export function shapeOutlineCommands(
  paths: readonly Path[], stroke: CommandStroke, view: View, clip?: Path,
): DrawCommand[] {
  if (paths.length === 0) return [];
  const w = stroke.width ?? 1;
  const ribbon: CommandStroke = {
    ...stroke,
    width: typeof w === 'number' ? { px: w } : w,
    align: stroke.align ?? 'outer',
  };
  return [{
    kind: 'group',
    transform: viewToMat3(view),
    ...(clip ? { clip } : {}),
    children: paths.map((path) => ({ kind: 'path', path, stroke: ribbon })),
  }];
}
