/** A connector's end as the router takes it, read off the node it is on. */
import { frameFor } from '../layoutFrame';
import { portSitesOf, portsOf, type PortsOptions } from '../ports';
import type { DiagramNodeLike } from '../trait';
import type { AvoidEnd } from './types';

/** The end on `node`, standing at `pose`, of a connector naming `port` there, or none: each place it may meet the node
 *  that faces a direction, and the box it aims at the node by. */
export function avoidEndOf<TPose>(node: DiagramNodeLike, pose: TPose, port: string | undefined, opts: PortsOptions<TPose> = {}): AvoidEnd {
  const places = port === undefined ? portsOf(node, pose, opts) : portSitesOf(node, pose, port, opts);
  return {
    node: node.id,
    ports: places.flatMap((p) => (p.normal === null ? [] : [{ point: p.point, normal: p.normal }])),
    box: frameFor(opts).box(pose),
    ...(port === undefined ? {} : { sites: true }),
  };
}
