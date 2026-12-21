import { pathContainsPoint, type Rect } from '@weasel-js/geom';
import type { NodeId, Scene, StrategyView } from '@weasel-js/core';
import { poseDescriptorForNode, toPlane, rectFromPlane, type PlaneMap, type PoseDescriptor, composeWorldPose, sceneViewPoseAdapter, refusalOf, isPageStructure, sceneKeyOf } from '@weasel-js/core/engine';
import type { DropRegion, LayoutContainer, LayoutDropTargetMode, LayoutStrategy } from '@weasel-js/core/engine';
import { paintsLayer, planeOf, renderOrderCompare } from '@weasel-js/core';
import type { MoveSession } from '../session';
import { dropIn, type DraggedChild } from './dragged';
import { clipShows, containerView, contentBoxOf, poseHoldsPoint } from './view';

type Layout = LayoutStrategy<unknown>;
export interface Candidate {
  id: NodeId;
  /** The container's body in the edited plane, where a refusal of it is drawn. */
  bounds: Rect;
  /** Its content's frame, `bounds` moved by its scroll offset, in `view`'s
   *  space: the `LayoutContainer.bounds` its strategy is handed, so the slots
   *  it places agree with its children as they are shown. */
  content: Rect;
  /** The container as its strategy sees it: upright, in its own frame. */
  view: StrategyView<unknown>;
  layout: LayoutStrategy<unknown>;
  depth: number;
  /** The edited plane into this container's. */
  plane: PlaneMap | null;
  /** The reason it refuses the drop, when it does: it still blocks the containers around it. */
  refused?: string;
}

/** Whether a world point falls in a drop region, which is authored relative to
 *  the top-left of the container's world bounds. */
function regionContains(
  region: DropRegion,
  bounds: { x: number; y: number },
  point: { x: number; y: number },
): boolean {
  const local = { x: point.x - bounds.x, y: point.y - bounds.y };
  return typeof region === 'function'
    ? region(local)
    : pathContainsPoint(region, local.x, local.y);
}

function chooseContainer(
  scene: Scene<unknown, string, unknown>,
  mode: LayoutDropTargetMode,
  candidates: readonly Candidate[],
): Candidate | null {
  // Painted last wins ties, in the scene's own render order — which crosses
  // subtrees and layers, where a sibling-index path cannot.
  const z = renderOrderCompare(scene);
  const above = (c: Candidate, d: Candidate) => z(c.id, d.id) > 0;
  let dest: Candidate | null = null;
  for (const c of candidates) {
    if (dest === null) { dest = c; continue; }
    // Innermost: deepest wins, then the one painted over the other.
    if (mode !== 'topmost' && c.depth !== dest.depth) { if (c.depth > dest.depth) dest = c; continue; }
    if (above(c, dest)) dest = c;
  }
  return dest;
}

/** The layout container that takes the drop at `center`, or null. */
export function pickContainer(
  session: MoveSession,
  dragged: readonly DraggedChild[],
  center: { x: number; y: number },
  probeOffset: { x: number; y: number },
): Candidate | null {
  const layoutDep = session.layout;
  if (!layoutDep) return null;
  const scene = session.scene;
  const pc = session.pc;
  const poseAdapter = sceneViewPoseAdapter(scene);
  const d = session.projection;
  const draggedIds = new Set<NodeId>(dragged.map((c) => c.id));
  const candidates: Candidate[] = [];
  const mode = session.layoutDropTarget();
  const testInside = (
    id: NodeId, cPose: unknown, g: PoseDescriptor<unknown>, layout: Layout, at: { x: number; y: number },
  ): boolean => {
    const aabb = g.getBounds(cPose);
    const region = layout.dropRegion?.({ id: id as string, bounds: aabb, node: scene.get(id), sceneKey: sceneKeyOf(scene) }) ?? null;
    if (region) return regionContains(region, aabb, at);
    if (mode === 'region') return false;
    if (layout.contains) return layout.contains(cPose, at);
    return poseHoldsPoint(pc, g, cPose, at);
  };
  const consider = (id: NodeId, zPath: number[]): void => {
    const layout = layoutDep.getLayout(id as string);
    if (!layout) return;
    const node = scene.get(id);
    // Which page takes a drop is the pages' own rule, not a layout drop.
    if (!node || isPageStructure(node)) return;
    // A container the dragging view does not paint cannot take what is dropped there.
    if (!paintsLayer(session.view as Parameters<typeof paintsLayer>[0], node.layer)) return;
    const worldPose = composeWorldPose(poseAdapter, id as string, pc.compose);
    const g = poseDescriptorForNode(d, node);
    const plane = planeOf(session.view, node.layer);
    const at = plane ? toPlane(plane, center) : center;
    if (!testInside(id, worldPose, g, layout, at)) return;
    const verdict = session.verdict(id);
    if (verdict === false) return;
    const refused = refusalOf(verdict);
    const view = containerView(pc, g, worldPose);
    if (view === null) return;
    const content = contentBoxOf(g, view, poseAdapter, id as string, worldPose);
    if (refused === null && layout.acceptsDrop) {
      const arg: LayoutContainer = { id: id as string, bounds: content, node, sceneKey: sceneKeyOf(session.scene) };
      if (!layout.acceptsDrop(arg, dropIn(session, view, plane, dragged, probeOffset))) return;
    }
    candidates.push({
      id,
      bounds: plane ? rectFromPlane(plane, g.getBounds(worldPose)) : g.getBounds(worldPose),
      content,
      view,
      layout,
      depth: zPath.length,
      plane,
      ...(refused !== null ? { refused } : {}),
    });
  };
  const walk = (parentId: NodeId | null, parentPath: number[]): void => {
    const childIds = parentId === null ? scene.roots : scene.childrenOf(parentId);
    for (let i = 0; i < childIds.length; i++) {
      // A dragged root's subtree goes with it: dropping into one of its own
      // descendants would reparent it under itself.
      if (draggedIds.has(childIds[i])) continue;
      const childPath = [...parentPath, i];
      consider(childIds[i], childPath);
      // What a clip hides at the drop is not there to take it.
      const node = scene.get(childIds[i]);
      const plane = node ? planeOf(session.view, node.layer) : null;
      if (clipShows(scene, poseAdapter, childIds[i], plane ? toPlane(plane, center) : center)) walk(childIds[i], childPath);
    }
  };
  walk(null, []);

  return chooseContainer(scene, mode, candidates);
}
