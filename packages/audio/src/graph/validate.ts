import { hasOwnKey } from '@weasel-js/registry';
import { checkParam } from '../param';
import { checkAttach } from './claims';
import { closesCycle, defInUse, duplicateNode, noNode, noParam, noPort } from './errors';
import { reaches } from './edges';
import type { GraphNodeDef, GraphPatch, GraphTarget } from './types';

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
  readonly edges: readonly ViewEdge[];
  /** Edits made now land at once: the fade is 0, so an edge closes and a replaced def leaves synchronously. */
  readonly instant: boolean;
  /** The live nodes an edge already closing on a timer still touches, which keeps one removed from leaving at once. */
  readonly closing: ReadonlySet<string>;
}

export const viewNode = (def: GraphNodeDef, outgoing: readonly GraphNodeDef[] = []): ViewNode => ({
  ports: new Set(Object.keys(def.inputs)),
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
  // Defs this batch takes, and held defs it releases synchronously, as the methods called one by one would.
  const taken = new Set<GraphNodeDef>();
  const freed = new Set<GraphNodeDef>();
  const take = (id: string, def: GraphNodeDef): void => {
    if (taken.has(def) || (view.held(def) && !freed.has(def))) throw defInUse(id);
    checkAttach(view.context, id, def);
    taken.add(def);
  };
  const free = (def: GraphNodeDef): void => {
    taken.delete(def);
    freed.add(def);
  };
  /** Edges `drop` takes out close: at once when instant, else on a timer that keeps each end touched. */
  const close = (drop: (e: ViewEdge) => boolean): void => {
    const gone = edges.filter(drop);
    edges = edges.filter((e) => !drop(e));
    if (view.instant) return;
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
      case 'add':
        if (nodes.has(p.id)) throw duplicateNode(p.id);
        take(p.id, p.def);
        nodes.set(p.id, viewNode(p.def));
        break;
      case 'remove': {
        const n = nodes.get(p.id);
        if (!n) break;
        nodes.delete(p.id);
        const touched = (e: ViewEdge): boolean => e.from === p.id || e.to === p.id;
        // A removed node leaves at once when no edge closing on a timer touches it, and none of its own will.
        const leavesNow = !closing.has(p.id) && (view.instant || !edges.some(touched));
        close(touched);
        closing.delete(p.id);
        if (leavesNow) for (const def of [n.def, ...n.outgoing]) free(def);
        break;
      }
      case 'replace': {
        const was = live(p.id);
        take(p.id, p.def);
        if (view.instant) free(was.def);
        const n = viewNode(p.def, view.instant ? was.outgoing : [...was.outgoing, was.def]);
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
      case 'set':
        if (!hasOwnKey(live(p.id).params, p.param)) throw noParam(p.id, p.param);
        checkParam(p.value, p.rampMs);
        break;
    }
  }
}
