import type { NodeId } from '@weasel-js/routing';
import { poseDescriptorForNode, toPlane, composeWorldPose, sceneViewPoseAdapter, isPaged, pageIdOf, pageNodeOf, refusalOf, isPageStructure } from '@weasel-js/core/engine';
import type { LayoutStrategy } from '@weasel-js/core/engine';
import { planeOf, pasteboardOn } from '@weasel-js/core';
import type { MoveDelta, MoveSession } from '../session';
import { draggedWorldPose, grabbedPoseAdapter } from '../delta';
import { landingPages, type PageBox } from '../commit/pageRule';
import { worldBoundsOf, type MoveRefusal } from '../refusal';
import { clipShows, poseHoldsPoint } from './view';

/** Where each dragged root that leaves its layout container on release lands.
 *  A root leaves when the drop center falls outside the body of the layout
 *  container holding it, and lands under the innermost plain container beneath
 *  the drop that answers `canDropInto` — a layout container there has
 *  already declined it — else, in a paged scene, by the page rule as a page drop
 *  applies it to the root's dragged box (`landingPages`), off every page in its own
 *  page with the pasteboard off, or at the top level of its layer. A container or
 *  page that refuses with a reason refuses the release (`{ refused }`); one that
 *  refuses silently is passed over. A root whose parent has no layout is not this
 *  pass's to move; `reparentOnDrop` decides for those. */
export function resolveLayoutExits(
  session: MoveSession, dropCenter: { x: number; y: number } | null, ids: Iterable<NodeId>,
  delta: MoveDelta,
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
  // The roots whose layout container no longer holds the drop: what the containers and pages here are asked to take.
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
    const asked = leaving.filter((id) => scene.get(id)!.layer === layer);
    let best: NodeId | null = null;
    let bestDepth = -1;
    let reason: string | null = null;
    // With no `canDropInto` to say otherwise only a group takes a child, so no mark is measured.
    const mayTake = (node: { kind: string }): boolean => session.mayRefuse || node.kind === 'group';
    const walk = (parentId: NodeId | null, depth: number): void => {
      for (const id of parentId === null ? scene.roots : scene.childrenOf(parentId)) {
        if (excluded.has(id)) continue;
        const node = scene.get(id);
        if (!node) continue;
        // A page is not a plain container: which page takes a root is the page rule's, applied below.
        if (mayTake(node) && node.layer === layer && depth >= bestDepth && !isPageStructure(node) && layoutDep.getLayout(id as string) === null && holds(id, null)) {
          const verdict = session.verdict(id, asked);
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
  const boxes = new Map<NodeId, PageBox>();
  const grabbed = grabbedPoseAdapter(session, poseAdapter);
  for (const id of leaving) {
    const to = landingOn(scene.get(id)!.layer);
    if (to !== null && typeof to === 'object') return to;
    out.set(id, to);
    if (to === null && isPaged(scene)) {
      boxes.set(id, { from: pageIdOf(scene, id), bounds: session.descriptorOf(id).getBounds(draggedWorldPose(session, grabbed, id, delta)) });
    }
  }
  const pages = landingPages(session, center, boxes, session.verdict);
  if ('refused' in pages) return pages;
  for (const [id, page] of pages) {
    const own = pasteboardOn(scene) ? null : boxes.get(id)!.from;
    const on = page?.id ?? own;
    out.set(id, on === null ? null : pageNodeOf(scene, on));
  }
  return out;
}
