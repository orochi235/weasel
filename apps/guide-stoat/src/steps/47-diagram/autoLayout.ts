import {
  asNodeId, isPageStructure, pageIdOf, rectCorners, rotatedRectCorners, worldPoseOf,
  type PlacedPage, type RectPose, type Scene,
} from '@weasel-js/core';
import {
  applyLayout, buildGraph, layered, planOf, routesOf, sceneParticipants, type Graph, type GraphSource,
} from '@weasel-js/diagram';
import { rectContainsPoint, rectsOverlap, type Rect } from '@weasel-js/geom';
import type { StoatData, StoatLayer } from './model';

// --8<-- [start:auto-layout]
/** How Auto layout arranges a page: ranks running right, each connector pointing from one column to the next, 60
 *  units apart, the gap the opening boxes stand at. */
const OPTIONS = { direction: 'right', rankGap: 60 } as const;

/** Whether a box lies wholly on a page: both its corners inside. */
const liesIn = (page: Rect) => (box: Rect) => (
  rectContainsPoint(page, box.x, box.y) && rectContainsPoint(page, box.x + box.width, box.y + box.height)
);

/** Whether two convex outlines share interior, by separating axes: outlines that only touch do not. */
type Point = { x: number; y: number };
function outlinesOverlap(a: readonly Point[], b: readonly Point[]): boolean {
  const separated = (edges: readonly Point[]) => edges.some((p, i) => {
    const q = edges[(i + 1) % edges.length]!;
    const nx = q.y - p.y;
    const ny = p.x - q.x;
    const span = (pts: readonly Point[]) => {
      const dots = pts.map((pt) => pt.x * nx + pt.y * ny);
      return [Math.min(...dots), Math.max(...dots)] as const;
    };
    const [a0, a1] = span(a);
    const [b0, b1] = span(b);
    return Math.max(a0, b0) >= Math.min(a1, b1);
  });
  return !separated(a) && !separated(b);
}

/** Whether `box` covers part of `lane` as it is drawn, turned and transformed as its world pose says. */
function coversLane(box: Rect, lane: RectPose): boolean {
  if (!lane.rotation && lane.transform === undefined) return rectsOverlap(box, lane);
  return outlinesOverlap(rectCorners(box), rotatedRectCorners({ ...lane, rotation: lane.rotation ?? 0 }));
}

/** `graph` with the boxes in `locked` free to move, unless their own trait pins them. */
function unlockedIn(scene: Scene<unknown, string, RectPose>, graph: Graph, locked: ReadonlySet<string>): Graph {
  const pinnedByTrait = (id: string) => (
    (scene.get(asNodeId(id))?.data as { diagram?: { pinned?: boolean } } | undefined)?.diagram?.pinned === true
  );
  const nodes = graph.nodes.map((node) => (
    locked.has(node.id) && !pinnedByTrait(node.id) ? { ...node, pinned: false } : node
  ));
  return { ...graph, nodes };
}

/** What Auto layout did: how many boxes it moved and whether it wrote anything at all (a connector's ports, say, with
 *  no box moved), or why it wrote nothing. */
export type LaidOut = { moved: number; wrote: boolean } | { refused: string };

/** Lays out the participants on `page`, and the connectors between them, as one undo entry named Auto layout, when
 *  the answer stays on the page and off every lane and locked box. A box in a lane is left out, since the lane's
 *  layout places it, and a locked box is planned around, since nothing may move it. */
export function autoLayout(scene: Scene<StoatData, StoatLayer>, page: PlacedPage): LaidOut {
  const diagram = scene as unknown as Scene<unknown, string, RectPose>;
  const onPage = (id: string) => pageIdOf(diagram, asNodeId(id)) === page.id;
  const placesChildren = (id: string | null | undefined) => (
    typeof id === 'string' && diagram.get(asNodeId(id))?.layout !== undefined
  );
  const everything = sceneParticipants(diagram);
  const source: GraphSource<RectPose> = () => [...everything()].filter(({ node }) => (
    onPage(node.id) && !placesChildren(diagram.get(asNodeId(node.id))?.parent)
  ));
  // The graph pins every box a lock holds, its own or a group's, page's, or layer's above it, so the plan places the
  // rest around them and holds only moves that will be written.
  const graph = buildGraph(source);
  const locked = new Set(graph.nodes.filter((node) => diagram.isLocked(asNodeId(node.id))).map((node) => node.id));
  // The plan first, written nowhere: each moved box's new corner, anchored on the first pinned box, or else where
  // the boxes' bounds start now.
  const plan = planOf(layered, graph, OPTIONS);
  // Nothing to move: the page is laid out, unless the locks are what keep the boxes where they are, which a plan
  // with the locked boxes free says.
  const blocked = () => planOf(layered, unlockedIn(diagram, graph, locked), OPTIONS).moves.size > 0;
  if (plan.moves.size === 0 && locked.size > 0 && blocked()) {
    return { refused: 'Auto layout would move locked boxes' };
  }
  const moved = graph.nodes.flatMap((node): Rect[] => {
    const to = plan.moves.get(node.id);
    return to ? [{ ...node.bounds, ...to }] : [];
  });
  const held = graph.nodes.filter((node) => locked.has(node.id)).map((node) => node.bounds);
  // The page's own laid-out containers, the lane among them, in the world, as the boxes are, turned as they are drawn.
  const lanes = diagram.renderOrderNodes().flatMap((node) => {
    const lane = node.layout !== undefined && !isPageStructure(node) && onPage(node.id);
    const at = lane ? worldPoseOf(diagram, node.id) : undefined;
    return at ? [at] : [];
  });
  // Only a box that moves is checked: one that stays put is not Auto layout's to refuse.
  if (!moved.every(liesIn(page))) return { refused: 'Auto layout would not fit on the page' };
  if (moved.some((box) => lanes.some((lane) => coversLane(box, lane)))) {
    return { refused: 'Auto layout would cover a lane' };
  }
  // Only the first lock anchors the plan, so a moved box can still land on another.
  if (moved.some((box) => held.some((lock) => rectsOverlap(box, lock)))) {
    return { refused: 'Auto layout would cover a locked box' };
  }
  // The routes are written with the moves, so a run can change the document with no box moved.
  const before = scene.getVersion();
  const count = applyLayout(diagram, plan.moves, { label: 'Auto layout', routes: routesOf(graph, plan) });
  return { moved: count, wrote: scene.getVersion() !== before };
}
// --8<-- [end:auto-layout]
