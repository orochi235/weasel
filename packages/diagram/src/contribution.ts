/**
 * The plugin's editing gestures, each as one `SurfaceContribution` a consumer
 * hands to `<SceneCanvas ambient={…}>`.
 *
 * **Ambient, not a tool.** A port is grabbable whatever tool is active:
 * `claimed`, naming the entry's layer, makes it live for input that hit that
 * layer, and dormant otherwise.
 *
 * **The affordance layer is in `layers`, not `overlay`.** An overlay is
 * painted and never hit-tested, so a port layer there would paint every port
 * and make none of them grabbable.
 */
import { SNAP_ROLES, type SurfaceContribution, type AnyScene } from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { ActionDisabledReason, defineAction, roleMods, type Action, type NodeId } from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import {
  CONNECT_ACTION_ID,
  connectBinding,
  createConnectAction,
  createClaimPressAction,
  claimPressBindings,
  type ConnectActionOptions,
} from './connect';
import { EDIT_EDGE_LABEL_ACTION_ID } from './edgeLabel';
import { createToggleHopsAction } from './hops/hopsAction';
import { createResetLabelAction } from './labelCommands';
import { MOVE_LABEL_ACTION_ID, createMoveLabelAction, type MoveLabelOptions } from './moveLabelAction';
import { LABEL_DRAG_AFFORDANCE_KIND, LABEL_DRAG_LAYER_ID, createLabelDragLayer, labelScratchOf } from './labelDragLayer';
import { createPortLayer } from './portLayer';
import { PORT_LAYER_ID, type PortAffordanceOptions } from './portAffordance';
import { REMOVE_WAYPOINT_ACTION_ID, createRemoveWaypointAction, createResetRouteAction } from './routeCommands';
import { createRouterActions } from './routerCommands';
import { EDIT_ROUTE_ACTION_ID, createRouteEditAction, type RouteEditOptions } from './waypointAction';
import {
  WAYPOINT_AFFORDANCE_KIND,
  WAYPOINT_LAYER_ID,
  createWaypointLayer,
  type WaypointAffordanceOptions,
} from './waypointLayer';
import type {} from './actionParamSchema';

export { CONNECT_ACTION_ID };

/** The connect action's options and the port affordance's, in one bag. No `startFrom`: the entry binds only a drag
 *  pressed on a port, ambient whatever tool is active, so a connect from a shape's body is the connector tool's
 *  (`createConnectorTool`, `useConnectorTool`). */
export interface DiagramContributionOptions<TPose>
  extends Omit<ConnectActionOptions<TPose>, 'startFrom'>, PortAffordanceOptions<TPose> {}

/**
 * Connecting by dragging one port onto another, as one entry to pass as
 * `ambient`: the port layer, the connect action, and the bindings that reach
 * it from a press on a port.
 */
export function createDiagramPortsContribution<TPose>(opts: DiagramContributionOptions<TPose>): SurfaceContribution {
  const actionId = opts.id ?? CONNECT_ACTION_ID;
  return {
    id: 'weasel-diagram',
    eligibility: { claimed: [PORT_LAYER_ID] },
    // `opts.id` names the connect action; the layer keeps its own id.
    layers: [createPortLayer(opts.participants, { ...opts, id: PORT_LAYER_ID })],
    actions: [createConnectAction({ ...opts, id: actionId, startFrom: 'port' }), createClaimPressAction()],
    bindings: [connectBinding(actionId), ...claimPressBindings()],
  };
}

/** The action id that absorbs the rest of a press on a route handle. */
export const GRAB_WAYPOINT_ACTION_ID = 'diagram.grabWaypoint';

/**
 * Route editing, as one entry to pass as `ambient` — after `createDiagramPortsContribution` and
 * before `createDiagramEdgeEndsContribution`, so an end handle wins over a route handle beside
 * it. It carries the handle layer, the drag, the double-click that removes, the
 * `diagram.resetRoute` command, the commands that set the selected
 * connectors' router (`SET_ROUTER_ACTION_IDS`), and the line jumps toggle
 * (`TOGGLE_HOPS_ACTION_ID`).
 */
export function createDiagramWaypointsContribution<TPose>(
  opts: RouteEditOptions<TPose> & Omit<WaypointAffordanceOptions<TPose>, 'id'>,
): SurfaceContribution {
  const actionId = opts.id ?? EDIT_ROUTE_ACTION_ID;
  const target = `affordance:${WAYPOINT_AFFORDANCE_KIND}` as const;
  return {
    id: 'weasel-diagram-waypoints',
    eligibility: { claimed: [WAYPOINT_LAYER_ID] },
    // `opts.id` names the drag action; the layer keeps its own id.
    layers: [createWaypointLayer(opts.participants, opts.selected, { ...opts, id: WAYPOINT_LAYER_ID })],
    actions: [
      createRouteEditAction({ ...opts, id: actionId }),
      createRemoveWaypointAction(opts),
      createResetRouteAction(opts),
      ...createRouterActions({ participants: opts.participants, selected: opts.selected, ...(opts.routers ? { routers: opts.routers } : {}) }),
      createToggleHopsAction(),
      createClaimPressAction(GRAB_WAYPOINT_ACTION_ID),
    ],
    bindings: [
      { spec: { kind: 'drag', target, mods: roleMods(SNAP_ROLES) }, actionId, opts: { id: 'weasel-diagram-waypoints.drag' } },
      { spec: { kind: 'doubleClick', target }, actionId: REMOVE_WAYPOINT_ACTION_ID, opts: { id: 'weasel-diagram-waypoints.doubleClick' } },
      ...claimPressBindings(GRAB_WAYPOINT_ACTION_ID, WAYPOINT_AFFORDANCE_KIND),
    ],
  };
}

/** The action id that absorbs a press on an edge label, so it reaches neither marquee nor pan. */
export const GRAB_LABEL_ACTION_ID = 'diagram.grabLabel';

/** The action id that selects a clicked label's edge. */
export const SELECT_LABEL_EDGE_ACTION_ID = 'diagram.selectLabelEdge';

const NO_MODIFIERS = { shift: false, meta: false, ctrl: false };

function selectLabelEdgeAction(): Action {
  return defineAction({
    id: SELECT_LABEL_EDGE_ACTION_ID,
    label: 'Select label edge',
    group: 'diagram',
    requires: ['selection', 'enteredGroup', 'selectRange'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const pressed = labelScratchOf(params?.affordance);
        if (pressed === null || !deps.selection) return;
        // A range runs the way the select tool's does, over the canvas's own rule.
        const between = deps.selectRange?.at(deps.enteredGroup?.get() ?? null, params?.viewId);
        const mods = params?.mods ?? NO_MODIFIERS;
        if (between) deps.selection.applyClick(pressed.edgeId as NodeId, mods, between);
        else deps.selection.applyClick(pressed.edgeId as NodeId, mods);
      },
    },
    enabled: (deps) => (deps?.selection !== undefined ? true : ActionDisabledReason.NotApplicable),
  });
}

/**
 * Label dragging, as one entry to pass as `ambient` — before `createDiagramPortsContribution`,
 * so a port or a route handle wins over a label beside it. It carries the
 * label layer, the drag (`diagram.moveLabel`), a click that selects the
 * label's edge, and a double-click that edits the label's text through
 * `EDIT_EDGE_LABEL_ACTION_ID`, which the host registers.
 */
export function createDiagramLabelsContribution(
  opts: MoveLabelOptions & { scene: AnyScene; selected: () => readonly string[]; cursor?: CursorSpec },
): SurfaceContribution {
  const actionId = opts.id ?? MOVE_LABEL_ACTION_ID;
  const target = `affordance:${LABEL_DRAG_AFFORDANCE_KIND}` as const;
  return {
    id: 'weasel-diagram-label-drag',
    eligibility: { claimed: [LABEL_DRAG_LAYER_ID] },
    layers: [createLabelDragLayer(opts.scene, opts.cursor !== undefined ? { cursor: opts.cursor } : {})],
    actions: [
      createMoveLabelAction({ ...opts, id: actionId }),
      createResetLabelAction({ selected: opts.selected, ...(opts.commit ? { commit: opts.commit } : {}) }),
      createClaimPressAction(GRAB_LABEL_ACTION_ID),
      selectLabelEdgeAction(),
    ],
    bindings: [
      { spec: { kind: 'drag', target }, actionId, opts: { id: 'weasel-diagram-label-drag.drag' } },
      { spec: { kind: 'pointerDown', target }, actionId: GRAB_LABEL_ACTION_ID, opts: { id: 'weasel-diagram-label-drag.pointerDown' } },
      { spec: { kind: 'click', target, mods: ANY_MODS }, actionId: SELECT_LABEL_EDGE_ACTION_ID, opts: { id: 'weasel-diagram-label-drag.click' } },
      { spec: { kind: 'doubleClick', target }, actionId: EDIT_EDGE_LABEL_ACTION_ID, opts: { id: 'weasel-diagram-label-drag.doubleClick' } },
    ],
  };
}
