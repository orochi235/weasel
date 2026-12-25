import { followerHome, type FeaturePreset, type RectPose, type Scene, type Stroke } from '@weasel-js/core';
import {
  commitEdgeToScene, createDiagramEdgeEndsContribution, createDiagramPortsContribution, createEditEdgeLabelAction,
  defaultCanConnect, diagramEdgeOf, editEdgeLabelBinding, sceneParticipants, useAvoidRouting, type CanConnect,
} from '@weasel-js/diagram';
import { LINK_CURSOR } from './cursors';
import type { StoatData, StoatLayer } from './model';
import { STOAT_FONT } from '../26-text/fonts';

/** The scene as the diagram package reads it: any data, any layer, and Stoat's rect poses. */
type DiagramScene = Scene<unknown, string, RectPose>;

/** How a connector is routed: around the boxes between its ends, and again whenever an edit moves one. */
export const ROUTER = 'avoid';
/** A connector's line: gray, two world units wide, with an arrowhead at the box it runs to. */
export const EDGE_STROKE: Stroke = { paint: { color: '#525252' }, width: 2, markerEnd: 'arrow' };
/** A connector label's face and color: Stoat's font, smaller than a box's label. */
const EDGE_LABEL = { style: { fontFamily: STOAT_FONT, fontSize: 12 }, fill: '#1f2933' };

// --8<-- [start:can-connect-in]
/** Whether a connector may join two ends, or why not: the package's rule first, which turns away a port joined to
 *  itself, then Stoat's, which allows one connector between two boxes, and one loop on a box. A refusal is drawn at
 *  the pointer with its reason, and a release there adds nothing. */
export function canConnectIn(scene: DiagramScene): CanConnect {
  return (from, to, moving) => {
    const verdict = defaultCanConnect(from, to, moving);
    if (verdict !== true) return verdict;
    // A connector is kept where its two boxes' page is, so its siblings there are the ones to look through.
    const ends = [from.nodeId, to.nodeId];
    const home = followerHome(scene, { dependsOn: ends });
    // A connector joins these two boxes when its ends are this pair, in either order. A loop is the pair of one box
    // with itself, so a connector from that box to another does not count as one.
    const joins = (deps: readonly unknown[]) => deps.length === 2 && (
      (deps[0] === from.nodeId && deps[1] === to.nodeId) || (deps[0] === to.nodeId && deps[1] === from.nodeId)
    );
    const joined = (home === null ? scene.roots : scene.childrenOf(home)).some((id) => {
      const node = scene.get(id);
      const deps = node?.dependsOn;
      return node !== undefined && id !== moving?.edge && diagramEdgeOf(node) !== null
        && Array.isArray(deps) && joins(deps);
    });
    return joined ? { refuse: 'These boxes are already connected' } : true;
  };
}
// --8<-- [end:can-connect-in]

// --8<-- [start:diagram-preset]
/** Connecting boxes with the diagram package's connectors, as a preset. Its entries are made in `build`, from the
 *  canvas's scene: the ports, a drag from one of which draws a connector; the ends of a selected connector, which
 *  drag onto another box; and a double-click on a connector, which gives it a label to type. */
export const diagramPreset: FeaturePreset = {
  id: 'stoat.diagram',
  label: 'Diagram',
  build: (canvas) => {
    const scene = canvas.scene() as DiagramScene;
    // Every participant, at the pose it is drawn at. The ports, the connect, and the reconnect read this one source.
    const participants = sceneParticipants(scene);
    const canConnect = canConnectIn(scene);
    const selected = () => canvas.selection().get();
    return {
      contributions: [
        createDiagramPortsContribution<RectPose>({
          participants, canConnect, router: ROUTER, edgeStroke: EDGE_STROKE, bodies: true, cursor: LINK_CURSOR,
          // A selected box shows the kit's resize handles where its ports would be, and a press there resizes it.
          shows: (node, state) => !state.selection.some((id) => id === node.id),
          // The package's commit, as one entry of Stoat's history named for what it did.
          commit: (edge, ctx) => ctx.deps.scene?.batch('Connect', () => (
            commitEdgeToScene(edge, ctx, { stroke: EDGE_STROKE })
          )),
        }),
        createDiagramEdgeEndsContribution<RectPose>({ participants, selected, canConnect, router: ROUTER }),
        {
          id: 'stoat.edge-label',
          eligibility: { always: true },
          actions: [createEditEdgeLabelAction(EDGE_LABEL)],
          bindings: [editEdgeLabelBinding()],
        },
      ],
    };
  },
};
// --8<-- [end:diagram-preset]

// --8<-- [start:avoid-routing]
/** Routes the scene's connectors around its boxes from now on: an edit pass that reroutes what each edit disturbed,
 *  in that edit's entry, and a follower that previews the reroute while a drag runs. It is a child of the main
 *  canvas, so the overview, on the same scene, adds no second pass. */
export function AvoidRouting({ scene }: { scene: Scene<StoatData, StoatLayer> }): null {
  useAvoidRouting(scene as unknown as DiagramScene);
  return null;
}
// --8<-- [end:avoid-routing]
