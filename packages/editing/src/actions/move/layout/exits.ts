import type { NodeId } from '@weasel-js/core';
import { poseDescriptorForNode, toPlane, composeWorldPose, sceneViewPoseAdapter, pageIdOf, pageNodeOf, placedPagesOf, refusalOf, isPageStructure } from '@weasel-js/core/engine';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import { planeOf, pasteboardOn } from '@weasel-js/core';
import type { MoveSession } from '../session';
import { draggedWorldPose, grabbedPoseAdapter } from '../delta';
import { landingPage, pageUnder } from '../commit/pageDrop';
import { worldBoundsOf, type MoveRefusal } from '../refusal';
import { clipShows, poseHoldsPoint } from './view';

/** Where each dragged root that leaves its layout container on release lands.
 *  A root leaves when the drop center falls outside the body of the layout
 *  container holding it, and lands under the innermost plain container beneath
 *  the drop that answers `canDropInto` — a layout container there has
 *  already declined it — else, in a paged scene, by the page rule as a page drop
 *  applies it to the root's dragged box (`landingPage`), off every page in its own
 *  page with the pasteboard off, or at the top level of its layer. A container or
 *  page that refuses with a reason refuses the release (`{ refused }`); one that
 *  refuses silently is passed over. A root whose parent has no layout is not this
 *  pass's to move; `reparentOnDrop` decides for those. */
export function resolveLayoutExits(
  session: MoveSession, dropCenter: { x: number; y: number } | null, ids: Iterable<NodeId>,
  delta: { dx: number; dy: number },
): Map<NodeId, NodeId | null> | { refused: MoveRefusal } {
  const out = new Map<NodeId, NodeId | null>();
  const layoutDep = session.layout;
  const center = dropCenter;
  if (!layoutDep || !center) return out;
  const { scene, pc, projection: d } = session;
  const poseAdapter = sceneViewPoseAdapter(scene);
  const excluded = new Set<NodeId>([...session.ids, ...session.cascadeIds]);
  const inPlaneOf = (layer: string): { x: number; y: number } => {
    const plane = planeOf(session.view, layer);
    return plane ? toPlane(plane, center) : center;
  };
  const holds = (id: NodeId, layout: LayoutStrategy<unknown> | null): boolean => {
    const node = scene.get(id)!;
    const at = inPlaneOf(node.layer);
    const pose = composeWorldPose(poseAdapter, id as string, pc.compose);
    if (layout?.contains) return layout.contains(pose, at);
    return poseHoldsPoint(pc, poseDescriptorForNode(d, node), pose, at);
  };
  // The roots whose layout container no longer holds the drop: what every container and page here is asked to take.
  const leaving: NodeId[] = [];
  for (const id of ids) {
    const parent = scene.get(id)?.parent ?? null;
    if (parent === null) continue;
    const layout = layoutDep.getLayout(parent as string);
    if (layout && !holds(parent, layout)) leaving.push(id);
  }
  if (leaving.length === 0) return out;
  const landings = new Map<string, NodeId | null | { refused: MoveRefusal }>();
  const landingOn = (layer: string): NodeId | null | { refused: MoveRefusal } => {
    if (landings.has(layer)) return landings.get(layer)!;
    // Deepest wins; among equals, the later sibling (painted over the other).
    let best: NodeId | null = null;
    let bestDepth = -1;
    let reason: string | null = null;
    const walk = (parentId: NodeId | null, depth: number): void => {
      for (const id of parentId === null ? scene.roots : scene.childrenOf(parentId)) {
        if (excluded.has(id)) continue;
        const node = scene.get(id);
        if (!node) continue;
        // A page is not a plain container: which page takes a root is the page rule's, applied by `onPage`.
        if (node.layer === layer && depth >= bestDepth && !isPageStructure(node) && layoutDep.getLayout(id as string) === null && holds(id, null)) {
          const verdict = session.verdict(id, leaving);
          const refused = refusalOf(verdict);
          if (verdict === true || refused !== null) {
            best = id;
            bestDepth = depth;
            reason = refused;
          }
        }
        // What a clip hides at the drop is not there to land in.
        if (clipShows(scene, poseAdapter, id, inPlaneOf(node.layer))) walk(id, depth + 1);
      }
    };
    walk(null, 0);
    const found = best !== null && reason !== null
      ? { refused: { id: best, bounds: worldBoundsOf(session, best), reason } }
      : best;
    landings.set(layer, found);
    return found;
  };
  const placed = placedPagesOf(scene);
  const under = placed.length === 0 ? null : pageUnder(session, placed, center, leaving);
  const grabbed = grabbedPoseAdapter(session, poseAdapter);
  const onPage = (id: NodeId): NodeId | null | { refused: MoveRefusal } => {
    if (placed.length === 0) return null;
    if (under !== null && 'refused' in under) return under;
    const own = pageIdOf(scene, id);
    const bounds = session.descriptorOf(id).getBounds(draggedWorldPose(session, grabbed, id, delta));
    const page = landingPage(session, placed, under, own, bounds, leaving);
    if (page !== null) return pageNodeOf(scene, page.id) ?? null;
    if (pasteboardOn(scene) || own === null) return null;
    return pageNodeOf(scene, own) ?? null;
  };
  for (const id of leaving) {
    const to = landingOn(scene.get(id)!.layer) ?? onPage(id);
    if (to !== null && typeof to === 'object') return to;
    out.set(id, to);
  }
  return out;
}
