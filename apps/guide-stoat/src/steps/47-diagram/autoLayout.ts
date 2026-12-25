import {
  asNodeId, isPageStructure, pageIdOf, worldPoseOf, type PlacedPage, type RectPose, type Scene,
} from '@weasel-js/core';
import {
  applyLayout, buildGraph, layered, planOf, routesOf, sceneParticipants, type GraphSource,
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

/** What Auto layout did: how many boxes it moved, or why it moved none. */
export type LaidOut = { moved: number } | { refused: string };

/** Lays out the participants on `page`, and the connectors between them, as one undo entry named Auto layout, when
 *  the answer stays on the page and off every lane. A box in a lane is left out, since the lane's layout places it. */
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
  // The plan first, written nowhere: each box's new corner, anchored where the boxes' bounds start now.
  const graph = buildGraph(source);
  const plan = planOf(layered, graph, OPTIONS);
  const placed = graph.nodes.map((node): Rect => ({ ...node.bounds, ...plan.moves.get(node.id) }));
  // The page's own laid-out containers, the lane among them, in the world, as the boxes are.
  const lanes = diagram.renderOrderNodes().flatMap((node) => {
    const lane = node.layout !== undefined && !isPageStructure(node) && onPage(node.id);
    const at = lane ? worldPoseOf(diagram, node.id) : undefined;
    return at ? [at] : [];
  });
  if (!placed.every(liesIn(page))) return { refused: 'Auto layout would not fit on the page' };
  if (placed.some((box) => lanes.some((lane) => rectsOverlap(box, lane)))) {
    return { refused: 'Auto layout would cover a lane' };
  }
  return { moved: applyLayout(diagram, plan.moves, { label: 'Auto layout', routes: routesOf(graph, plan) }) };
}
// --8<-- [end:auto-layout]
