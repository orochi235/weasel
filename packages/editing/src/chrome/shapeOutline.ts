/**
 * Selection outlines that follow a node's shape rather than its box.
 *
 * The outline is a world-space path stroked outward at a fixed screen width,
 * so the view transform carries it through pan and zoom without rebuilding
 * it. It starts at the node's drawn edge: the silhouette, grown past the
 * node's own stroke when it has one.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { viewToMat3 } from '@weasel-js/renderer';
import { meanScale, pathToAnchors, poseFrameOf, transformPath, type Path } from '@weasel-js/geom';
import { offsetPath, strokeToPath } from '@weasel-js/stroke';
import type { CommandStroke, Stroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import { inheritedPaintIn, type SceneNode } from '@weasel-js/core/engine';
import { findShapeInk } from '@weasel-js/core';
import { nodeOutline } from '@weasel-js/core';
import { strokeRegion } from '@weasel-js/core';
import type { DrawnBoundsScene } from '@weasel-js/core';
import { edgeCarryFor } from './edgeCarry';

/** How a shape outline reads one node each frame. */
export interface ShapeOutlineReads {
  scene: DrawnBoundsScene;
  /** Where the node is drawn this frame, in-flight preview included. */
  poseOf: (id: string) => unknown;
  /** True while a gesture previews `id` somewhere other than its committed pose. */
  inFlight: (id: string) => boolean;
}

interface Edge {
  /** What the edge was built from: the silhouette, or the derived path that stands in for the pose. */
  key: Path;
  pose: unknown;
  /** The stroke the band was built along, which an edit to the node's own stroke replaces. */
  stroke: Stroke | undefined;
  /** The paint the node inherits from its containers, which `inheritedPaintIn` hands back as the
   *  same object while it holds: a container's stroke edit changes an inheriting band's caps
   *  and heads without touching the node or its silhouette. */
  inherited: unknown;
  distance: number;
  /** Whether the edge is the band the ink covers rather than the silhouette grown. */
  open: boolean;
  edge: Path;
  /** The edge last carried to where the node is now, and the outline it was carried to. */
  carried?: { key: Path; edge: Path };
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
  outline(ids: readonly string[], reads: ShapeOutlineReads, scale: number): { paths: Path[]; traced: string[]; boxed: string[] };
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

function traceEdge(id: string, reads: ShapeOutlineReads, scale: number, edges: EdgeCache): Path | null {
  const reach = traceableReach(id, reads, scale);
  return reach && edgeOfReach(id, reach, reads, scale, edges);
}

/** `id`'s ink reach when it has a shape an outline follows, `null` for a
 *  group, a node holding members, or one with no shape. */
export function traceableReach(id: string, reads: ShapeOutlineReads, scale: number): InkReach | null {
  const { scene } = reads;
  const node = scene.get(id as NodeId);
  if (!node || node.kind === 'group' || holdsMembers(scene, id as NodeId)) return null;
  return inkReachOf(id, node, reads, scale);
}

/** How far a node's ink reaches past its silhouette, read for one frame. */
export interface InkReach {
  silhouette: Path;
  /** What an edge built from it is keyed on: the derived path, or the silhouette. */
  key: Path;
  pose: unknown;
  inherited: unknown;
  stroke: Stroke | undefined;
  /** World units past the silhouette. */
  distance: number;
  open: boolean;
  /** Whether the silhouette's interior is painted. */
  filled: boolean;
}

/** `node`'s silhouette and its ink's reach past it, or `null` when it has no
 *  silhouette or is an open run with no ink. */
export function inkReachOf(
  id: string, node: SceneNode<unknown, string, unknown>, reads: ShapeOutlineReads, scale: number,
): InkReach | null {
  const { scene } = reads;
  const pose = reads.poseOf(id);
  const derivedPath = scene.derivedPathOf?.(id as NodeId) ?? null;
  const shapes = scene.shapes;
  const silhouette = nodeOutline(node, pose, derivedPath || shapes ? { derivedPath, shapes } : undefined);
  if (!silhouette) return null;
  const inherited = inheritedPaintIn(scene, node);
  const ink = findShapeInk(node, pose, { scale, shapes, ...(inherited === undefined ? {} : { inherited }) });
  const distance = (ink?.outset ?? 0) + (ink?.outsetPx ?? 0) / scale;
  const open = isOpen(silhouette);
  if (open && distance <= 0) return null;
  return {
    silhouette, key: derivedPath ?? silhouette, pose, inherited, stroke: ink?.stroke, distance, open, filled: ink?.filled ?? true,
  };
}

/** The region a node's ink covers, its silhouette grown by `reach`: held in
 *  `edges` while the shape and the reach stay as they were. */
export function edgeOfReach(
  id: string, reach: InkReach, reads: ShapeOutlineReads, scale: number, edges: EdgeCache,
): Path | null {
  const { silhouette, key, pose, inherited, distance, open } = reach;
  if (distance <= 0) {
    edges.delete(id);
    return silhouette;
  }
  const held = edges.get(id);
  if (held && held.inherited === inherited && held.distance === distance && held.stroke === reach.stroke && held.open === open) {
    if (held.key === key) return held.edge;
    if (held.carried?.key === key) return held.carried.edge;
    const carry = edgeCarryFor(held.key, held.pose, key, pose, reads.inFlight(id));
    if (carry) {
      const edge = transformPath(held.edge, carry);
      held.carried = { key, edge };
      return edge;
    }
  }
  const edge = open ? inkBand(silhouette, reach.stroke, pose, distance, scale) : offsetPath(silhouette, distance);
  if (edge.kind === 'polygon' && edge.commands.length === 0) return null;
  edges.set(id, { key, pose, stroke: reach.stroke, inherited, distance, open, edge });
  return edge;
}

/**
 * The region an open path's ink covers: its stroke's ribbon, caps and heads
 * and all, unbroken by any dash; a band reaching `distance` either side when
 * the painter does not say what stroke it draws.
 */
function inkBand(path: Path, stroke: Stroke | undefined, pose: unknown, distance: number, scale: number): Path {
  if (stroke === undefined) return strokeToPath(path, { width: distance * 2, join: 'round', cap: 'round' });
  const { dash: _dash, ...unbroken } = stroke;
  return strokeRegion(path, unbroken, poseFrameOf(pose), { scale });
}

/** Whether `id` holds a child that can be picked on its own: a member, which its box has to take
 *  in. An unpickable child — a shape's own label or text row — is part of it, as a pick treats it. */
function holdsMembers(scene: DrawnBoundsScene, id: NodeId): boolean {
  return (scene.childrenOf?.(id) ?? []).some((child) => scene.get(child)?.pickable !== false);
}

/** An open run encloses nothing, so its edge is the band its ink covers. */
function isOpen(path: Path): boolean {
  return path.kind !== 'rect' && !pathToAnchors(path).closed.every(Boolean);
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

/** The view's mean scale, which a `{ px }` stroke reach is resolved at. */
export function viewScaleOf(view: View): number {
  return meanScale(view.scale);
}
