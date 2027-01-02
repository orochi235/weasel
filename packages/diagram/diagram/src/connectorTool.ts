/**
 * The connector tool: drag from one shape to another to join them.
 *
 * The ambient connect starts only on a port. This tool starts from a shape's
 * body too, and lands on one, so an edge drawn with it glues to the shapes
 * rather than to a port on each and picks its sides as they move.
 */
import { useMemo } from 'react';
import { type Tool } from '@weasel-js/core';
import { defineTool } from '@weasel-js/routing';
import { createConnectAction, type ConnectActionOptions } from './connect';
import { icon } from './icons.gen';

/** The connector tool's id. */
export const CONNECTOR_TOOL_ID = 'diagram.connector';
/** The action the connector tool binds a drag to. */
export const DRAW_CONNECTOR_ACTION_ID = 'diagram.drawConnector';

/** The connector tool's definition, outside React. `id`, `startFrom` and
 *  `bodies` are the tool's own. */
export function createConnectorTool<TPose>(opts: ConnectActionOptions<TPose>): Tool {
  return defineTool({
    id: CONNECTOR_TOOL_ID,
    hookName: 'useConnectorTool',
    cursor: 'crosshair',
    presentation: { label: 'Connector', icon: icon('core:arrow'), group: 'draw' },
    actions: [createConnectAction({ ...opts, id: DRAW_CONNECTOR_ACTION_ID, startFrom: 'body', bodies: true })],
    bindings: [{ spec: { kind: 'drag' }, actionId: DRAW_CONNECTOR_ACTION_ID, opts: { id: `${CONNECTOR_TOOL_ID}.drag` } }],
  });
}

/** {@link createConnectorTool}, rebuilt when one of its options changes rather than
 *  when the bag holding them does. */
export function useConnectorTool<TPose>(opts: ConnectActionOptions<TPose>): Tool {
  const { participants, read, poseDescriptor, frame, canConnect, showsPort, snapRadius, router, routers, commit, edgeStroke, ownLine, edgeDerivePath, defaultsFrom } = opts;
  return useMemo(
    () => createConnectorTool(opts),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `opts` is the fields listed
    [participants, read, poseDescriptor, frame, canConnect, showsPort, snapRadius, router, routers, commit, edgeStroke, ownLine, edgeDerivePath, defaultsFrom],
  );
}
