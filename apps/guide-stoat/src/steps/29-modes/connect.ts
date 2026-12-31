import { type FeaturePreset } from '@weasel-js/core';
import { ActionDisabledReason, defineAction, defineTool } from '@weasel-js/routing';
import { icon } from '../../icons.gen';
import { connectorNode } from './document';
import { CONNECTOR_TOOL_ID, CONNECTS_PORTS } from './modeDefs';
import { portNear, type PortsScene } from './ports';

// --8<-- [start:connect-action]
/** Drags a line from one shape's port and, let go on a port of another shape, joins the two with a path. While the
 *  drag runs, the line is an overlay that takes the port under the pointer; nothing is written until the end. */
export const connectAction = defineAction({
  id: 'modes.connect',
  label: 'Connect ports',
  // Applies only while the active mode allows the tag, whichever binding reaches the action.
  eligible: { capability: CONNECTS_PORTS },
  requires: ['scene'],
  enabled: (deps) => (deps?.scene ? true : ActionDisabledReason.NotApplicable),
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const scene = ctx.deps.scene as PortsScene | undefined;
      const from = scene ? portNear(scene, ctx.drag?.start ?? ctx.world) : null;
      // An empty handle declines a drag that did not start on a port.
      if (!scene || !from) return {};
      let at = ctx.world;
      // A port of another shape lying on the source's would join them by a line of no length: declined here, so the
      // overlay and the commit agree.
      const portAt = (point: { x: number; y: number }) => portNear(scene, point, from);
      return {
        kind: 'connect',
        // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let
        // go, so the line keeps the point it last held.
        onMove(move) {
          if (move.drag && !move.unseenRelease) at = move.drag.current;
        },
        overlay: () => ({ kind: 'polyline', points: [from.at, portAt(at)?.at ?? at], role: 'connector' }),
        onEnd(end, reason) {
          const to = reason === 'commit' ? portAt(end.unseenRelease ? at : end.drag?.current ?? at) : null;
          if (!to) return;
          // One edit. In connect mode it lands in the mode's journal, never on the undo stack by itself.
          scene.batch('Connect ports', () => scene.add(connectorNode(
            scene.mintId(), `M${from.at.x} ${from.at.y} L${to.at.x} ${to.at.y}`,
          )));
        },
      };
    },
  },
});
// --8<-- [end:connect-action]

// --8<-- [start:connector-tool]
/** The connector tool: a shell of one binding over the action, tagged with what it does. The palette and the
 *  tool's activation read the tag, so the tool is barred in every mode that does not allow it. */
export const CONNECTOR_TOOL = defineTool({
  id: CONNECTOR_TOOL_ID,
  capabilities: [CONNECTS_PORTS],
  cursor: 'crosshair',
  // A glyph core draws, named in core's table: the example draws none of its own.
  presentation: { label: 'Connector', icon: icon('core:bridge'), group: 'connect' },
  bindings: [{ spec: { kind: 'drag' }, actionId: 'modes.connect', opts: { id: 'connector.drag' } }],
});
// --8<-- [end:connector-tool]

/** Connecting, as a preset: the action and the tool that binds it. */
export const connectPreset: FeaturePreset = {
  id: 'modes.connect',
  label: 'Connect ports',
  actions: [connectAction],
  tools: [CONNECTOR_TOOL],
};
