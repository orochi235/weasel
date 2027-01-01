import { hasOwnKey } from '@weasel-js/registry';
import { endpointOwners } from '../endpointClaims';
import { checkParam } from '../param';
import { checkAttach, endpointNodes, endpointsOf, nodeInUse } from './claims';
import { closesCycle, defInUse, duplicateNode, noNode, noParam, noPort } from './errors';
import { reaches } from './edges';
import type { GraphNodeDef, GraphPatch, GraphTarget } from './types';

/** Validates a graph parameter write and returns the resolved ramp. */
export function checkedRamp(
  def: GraphNodeDef, param: string, value: number, rampMs: number | undefined, fade: number,
): number {
  const ramp = rampMs ?? fade;
  checkParam(value, ramp);
  def.checkParam?.(param, value, ramp);
  return ramp;
}

/** What a caller can see of a live node: its port names and its params, and the defs it holds. */
export interface ViewNode {
  readonly ports: ReadonlySet<string>;
  readonly params: object;
  /** The def it plays. */
  readonly def: GraphNodeDef;
  /** Defs a replace is still fading out of it. */
  readonly outgoing: readonly GraphNodeDef[];
}

/** A connection the caller can see, open or deferred, by id. `to` null is the output. */
export interface ViewEdge {
  readonly from: string;
  readonly to: string | null;
  readonly port: string;
}

export interface GraphView {
  /** The graph's context, which every def's nodes must belong to. */
  readonly context: BaseAudioContext;
  readonly nodes: ReadonlyMap<string, ViewNode>;
  /** Whether some graph holds `def`: live, leaving or fading out from a replace, in this graph or another. */
  held(def: GraphNodeDef): boolean;
  readonly inHook?: ReadonlySet<GraphNodeDef>;
  readonly edges: readonly ViewEdge[];
  /** The fade an edit made now takes, ms, and a `set`'s ramp when it gives none. At 0 edits land at once: an edge
   *  closes and a replaced def leaves synchronously. */
  readonly fade: number;
  /** The live nodes an edge already closing on a timer still touches, which keeps one removed from leaving at once. */
  readonly closing: ReadonlySet<string>;
}

export const viewNode = (
  def: GraphNodeDef, outgoing: readonly GraphNodeDef[], ports: Iterable<string>,
): ViewNode => ({
  ports: new Set(ports),
  params: def.params,
  def,
  outgoing,
});

const toId = (to: GraphTarget): string | null => ('output' in to ? null : to.node);
const toPort = (to: GraphTarget): string => ('output' in to ? '' : to.port);

/**
 * Throw the error the first structurally wrong patch would, applying each to a
 * copy of `view` in order, so a list that would fail partway changes nothing.
 */
export function validatePatches(view: GraphView, patches: readonly GraphPatch[]): void {
  const nodes = new Map(view.nodes);
  let edges = [...view.edges];
  const closing = new Set(view.closing);
  const instant = view.fade === 0;
  // Defs this batch takes, and held defs it releases synchronously, as the methods called one by one would.
  const taken = new Map<GraphNodeDef, ReturnType<typeof endpointsOf>>();
  const takenNodes = new Map<AudioNode, GraphNodeDef>();
  const freed = new Set<GraphNodeDef>();
  const take = (id: string, def: GraphNodeDef): ReturnType<typeof endpointsOf> => {
    if (taken.has(def) || (view.held(def) && !freed.has(def))) throw defInUse(id);
    const endpoints = endpointsOf(def);
    checkAttach(view.context, id, endpoints);
    const nodes = endpointNodes(endpoints);
    for (const node of nodes) {
      const owner = endpointOwners.get(node);
      if (takenNodes.has(node) || (owner && !freed.has(owner as GraphNodeDef))) throw nodeInUse(id);
    }
    for (const node of nodes) takenNodes.set(node, def);
    taken.set(def, endpoints);
    return endpoints;
  };
  const free = (def: GraphNodeDef): void => {
    if (view.inHook?.has(def)) return;
    const endpoints = taken.get(def);
    if (endpoints) for (const node of endpointNodes(endpoints)) takenNodes.delete(node);
    taken.delete(def);
    freed.add(def);
  };
  /** Edges `drop` takes out close: at once when instant, else on a timer that keeps each end touched. */
  const close = (drop: (e: ViewEdge) => boolean): void => {
    const gone = edges.filter(drop);
    edges = edges.filter((e) => !drop(e));
    if (instant) return;
    for (const e of gone) {
      closing.add(e.from);
      if (e.to !== null) closing.add(e.to);
    }
  };
  const live = (id: string): ViewNode => {
    const n = nodes.get(id);
    if (!n) throw noNode(id);
    return n;
  };
  const same = (e: ViewEdge, from: string, to: GraphTarget): boolean =>
    e.from === from && e.to === toId(to) && e.port === toPort(to);

  for (const p of patches) {
    switch (p.kind) {
      case 'add': {
        if (nodes.has(p.id)) throw duplicateNode(p.id);
        const endpoints = take(p.id, p.def);
        nodes.set(p.id, viewNode(p.def, [], endpoints.inputs.keys()));
        break;
      }
      case 'remove': {
        const n = nodes.get(p.id);
        if (!n) break;
        nodes.delete(p.id);
        const touched = (e: ViewEdge): boolean => e.from === p.id || e.to === p.id;
        // A removed node leaves at once when no edge closing on a timer touches it, and none of its own will.
        const leavesNow = !closing.has(p.id) && (instant || !edges.some(touched));
        close(touched);
        closing.delete(p.id);
        if (leavesNow) for (const def of [n.def, ...n.outgoing]) free(def);
        break;
      }
      case 'replace': {
        const was = live(p.id);
        const endpoints = take(p.id, p.def);
        if (instant) free(was.def);
        const n = viewNode(p.def, instant ? was.outgoing : [...was.outgoing, was.def], endpoints.inputs.keys());
        nodes.set(p.id, n);
        close((e) => e.to === p.id && !n.ports.has(e.port));
        break;
      }
      case 'connect': {
        live(p.from);
        const to = toId(p.to);
        if (to !== null && !live(to).ports.has(toPort(p.to))) throw noPort(to, toPort(p.to));
        if (edges.some((e) => same(e, p.from, p.to))) break;
        if (to !== null && reaches(edges, to, p.from)) throw closesCycle(p.from, to);
        edges.push({ from: p.from, to, port: toPort(p.to) });
        break;
      }
      case 'disconnect':
        close((e) => same(e, p.from, p.to));
        break;
      case 'set': {
        const n = live(p.id);
        if (!hasOwnKey(n.params, p.param)) throw noParam(p.id, p.param);
        checkedRamp(n.def, p.param, p.value, p.rampMs, view.fade);
        break;
      }
    }
  }
}
