import type { Point as Vec2 } from '@weasel-js/geom';
import { edgeRouter } from '@weasel-js/diagram';
import type { Bounds, Graph, GraphNode, PortSpec } from '@weasel-js/diagram/layout';
import type { ElkPlan } from './elkPlan';

/** A participant as the scene holds it, for `edgeRouter`. */
function participant(id: string, box: Bounds, ports: readonly PortSpec[] | undefined, drawn: Pick<GraphNode, 'outline' | 'labeled'> = {}) {
  return { node: { id, kind: 'mark', data: { diagram: { ...(ports !== undefined ? { ports } : {}), ...(drawn.outline !== undefined ? { outline: drawn.outline } : {}), ...(drawn.labeled !== undefined ? { labeled: drawn.labeled } : {}) } } }, pose: box };
}

/** `edge` as the diagram draws it once `plan` is applied, by `edgeRouter` itself: each end at the port the plan names,
 *  the plan's waypoints between. A node end stands at its box after `moves`; `boxOf` answers any other end, a
 *  cluster's, with its box and ports. */
export function drawnByDiagram(
  graph: Graph,
  plan: ElkPlan,
  edge: { id: string; from: string; to: string },
  boxOf: (id: string) => { box: Bounds; ports?: readonly PortSpec[] } | undefined = () => undefined,
): readonly Vec2[] | undefined {
  const dep = (id: string) => {
    const node = graph.node(id);
    if (node === undefined) {
      const other = boxOf(id);
      return other === undefined ? undefined : participant(id, other.box, other.ports);
    }
    const at = plan.moves.get(id) ?? node.bounds;
    return participant(id, { x: at.x, y: at.y, width: node.bounds.width, height: node.bounds.height }, node.ports, node);
  };
  const ports = plan.ports?.get(edge.id);
  const waypoints = plan.waypoints?.get(edge.id);
  const trait = {
    from: ports?.from !== undefined ? { port: ports.from } : {},
    to: ports?.to !== undefined ? { port: ports.to } : {},
    ...(waypoints !== undefined ? { waypoints } : {}),
  };
  const routed = edgeRouter()({ data: { diagram: trait } }, [dep(edge.from), dep(edge.to)] as never);
  return routed?.points;
}
