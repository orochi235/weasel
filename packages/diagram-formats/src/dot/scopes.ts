/** Graphviz DOT's scoping: which attributes each node, edge, and cluster ends up with, and which subgraphs are clusters. */
import { Membership, Warnings } from '../graphRead';
import type { DotGraph, DotNodeRef, DotStmt, DotSubgraph, DotValue } from './parse';
import { str, type Attrs } from './positions';
import { OUTLINE_ATTR } from './values';

/** What a named subgraph's statements set itself, which Graphviz keeps on the subgraph for when it is opened again. */
interface Own { graph: Attrs; node: Attrs; edge: Attrs }
interface Scope { kind: 'root' | 'cluster' | 'plain'; graph: Attrs; node: Attrs; edge: Attrs; cluster: string | null; own?: Own }
/** An edge as a statement made it: `own` the attributes the statement names, `attrs` those over its scope's defaults. */
export interface RawEdge { tail: DotNodeRef; head: DotNodeRef; attrs: Attrs; own: Attrs }

const READ: Readonly<Record<'root' | 'cluster' | 'plain' | 'node' | 'edge', ReadonlySet<string>>> = {
  root: new Set(['rankdir', 'label', 'bb', 'cluster']),
  cluster: new Set(['cluster', 'label', 'style', 'color', 'fillcolor', 'bgcolor', 'pencolor', 'fontcolor', 'penwidth']),
  plain: new Set(['cluster']),
  node: new Set([OUTLINE_ATTR, 'label', 'shape', 'style', 'color', 'fillcolor', 'fontcolor', 'penwidth', 'width', 'height', 'pos', 'regular', 'peripheries']),
  edge: new Set(['label', 'taillabel', 'headlabel', 'color', 'fontcolor', 'penwidth', 'style', 'dir', 'arrowhead', 'arrowtail', 'tailport', 'headport']),
};

/** A cluster's key starts with this when it has no name, followed by a count, and twice over when its name does. */
const ANONYMOUS = '\u0000';
const clusterKey = (id: string) => (id.startsWith(ANONYMOUS) ? `${ANONYMOUS}${id}` : id);
/** A cluster's name from its key; `''` for one with none. */
export const clusterName = (key: string) =>
  key.startsWith(`${ANONYMOUS}${ANONYMOUS}`) ? key.slice(1) : key.startsWith(ANONYMOUS) ? '' : key;

/** A DOT boolean as Graphviz reads one: `true` or `yes` in any case, or a nonzero integer. */
const truthy = (v: string | undefined) => v !== undefined && (/^(?:true|yes)$/i.test(v.trim()) || (parseInt(v, 10) || 0) !== 0);

/** The `cluster` attribute a subgraph ends with: its own last statement setting it, else what it inherits. */
function clusterFlag(stmts: readonly DotStmt[], inherited: Attrs): boolean {
  let flag = str(inherited, 'cluster');
  for (const s of stmts) {
    if (s.kind === 'set' && s.key === 'cluster') flag = s.value.value;
    else if (s.kind === 'attr' && s.target === 'graph') for (const a of s.attrs) if (a.key === 'cluster') flag = a.value.value;
  }
  return truthy(flag);
}

/** A DOT graph walked the way Graphviz scopes it: each node's and edge's attributes, and each cluster's. */
export class DotReader {
  readonly warnings = new Warnings();
  readonly membership = new Membership(this.warnings, 'DOT');
  readonly nodes = new Map<string, Attrs>();
  readonly edges: RawEdge[] = [];
  readonly clusters = new Map<string, Attrs>();
  private readonly named = new Map<string, Own>();
  /** Every node a named subgraph holds, from each of its openings: an edge to the subgraph joins them all. */
  private readonly held = new Map<string, Set<string>>();
  private anonymous = 0;

  readonly root: Scope = { kind: 'root', graph: new Map(), node: new Map(), edge: new Map(), cluster: null };

  constructor(readonly graph: DotGraph) {}

  /** Graph attributes a root or plain scope set and does not read, which count as dropped unless a cluster inherits them. */
  private readonly unheld: { key: string; value: DotValue }[] = [];

  dropUnread(kind: keyof typeof READ, keys: Iterable<string>): void {
    for (const key of keys) if (!READ[kind].has(key)) this.warnings.list('DOT attributes a diagram does not hold were dropped', key);
  }

  /** Warns for graph attributes `scope` sets that it does not read; a cluster's ones a root or plain scope holds back, as a
   *  cluster below may read them. */
  setGraph(scope: Scope, pairs: readonly { key: string; value: DotValue }[]): void {
    for (const a of pairs) {
      if (scope.kind !== 'cluster' && !READ[scope.kind].has(a.key) && READ.cluster.has(a.key)) this.unheld.push(a);
      else this.dropUnread(scope.kind, [a.key]);
      scope.graph.set(a.key, a.value);
      scope.own?.graph.set(a.key, a.value);
    }
  }

  /** Warns for the held-back graph attributes no cluster inherited. */
  dropUninherited(): void {
    const clusters = [...this.clusters.values()];
    for (const { key, value } of this.unheld) {
      if (!clusters.some((g) => g.get(key) === value)) this.warnings.list('DOT attributes a diagram does not hold were dropped', key);
    }
  }

  touch(ref: DotNodeRef, scope: Scope, named: Set<string>): void {
    if (!this.nodes.has(ref.id)) this.nodes.set(ref.id, new Map(scope.node));
    this.membership.place(ref.id, scope.cluster);
    named.add(ref.id);
  }

  walk(stmts: readonly DotStmt[], scope: Scope): Set<string> {
    const named = new Set<string>();
    for (const s of stmts) {
      if (s.kind === 'set' || (s.kind === 'attr' && s.target === 'graph')) {
        this.setGraph(scope, s.kind === 'set' ? [{ key: s.key, value: s.value }] : s.attrs);
      } else if (s.kind === 'attr') {
        this.dropUnread(s.target as 'node' | 'edge', s.attrs.map((a) => a.key));
        for (const a of s.attrs) {
          scope[s.target].set(a.key, a.value);
          scope.own?.[s.target].set(a.key, a.value);
        }
      } else if (s.kind === 'node') {
        this.touch(s.node, scope, named);
        this.dropUnread('node', s.attrs.map((a) => a.key));
        for (const a of s.attrs) this.nodes.get(s.node.id)!.set(a.key, a.value);
      } else if (s.kind === 'subgraph') {
        for (const id of this.subgraph(s, scope)) named.add(id);
      } else {
        this.dropUnread('edge', s.attrs.map((a) => a.key));
        const ends = s.ends.map((end) => this.end(end, scope));
        for (const id of ends.flat()) named.add(id.id);
        const own: Attrs = new Map(s.attrs.map((a) => [a.key, a.value]));
        const attrs = new Map([...scope.edge, ...own]);
        for (let k = 1; k < ends.length; k++) {
          for (const tail of ends[k - 1]!) for (const head of ends[k]!) this.edges.push({ tail, head, attrs, own });
        }
      }
    }
    return named;
  }

  end(end: DotNodeRef | DotSubgraph, scope: Scope): DotNodeRef[] {
    if (!('stmts' in end)) {
      this.touch(end, scope, new Set());
      return [end];
    }
    return [...this.subgraph(end, scope)].map((id) => ({ id, line: end.line }));
  }

  /** A new cluster's attributes, less the root's `bgcolor`: a page draws none, so the cluster has no canvas to blend into. */
  clusterGraph(parent: Attrs): Attrs {
    const graph = new Map(parent);
    if (graph.get('bgcolor') === this.root.graph.get('bgcolor')) graph.delete('bgcolor');
    return graph;
  }

  subgraph(sub: DotSubgraph, parent: Scope): Set<string> {
    // Graphviz matches the prefix in any case, and since version 7 takes `cluster=true` too.
    const isCluster = sub.id !== undefined
      ? /^cluster/i.test(sub.id) || this.clusters.has(clusterKey(sub.id)) || clusterFlag(sub.stmts, parent.graph)
      : clusterFlag(sub.stmts, parent.graph);
    const key = !isCluster ? null : sub.id !== undefined ? clusterKey(sub.id) : `${ANONYMOUS}${this.anonymous++}`;
    if (key !== null) this.membership.openCluster(key, parent.cluster);
    let own: Own | undefined;
    if (sub.id !== undefined) {
      own = this.named.get(sub.id) ?? { graph: new Map(), node: new Map(), edge: new Map() };
      this.named.set(sub.id, own);
    }
    const over = (inherited: Attrs, mine: Attrs | undefined) => new Map([...inherited, ...(mine ?? [])]);
    const graph = key !== null ? (this.clusters.get(key) ?? this.clusterGraph(parent.graph)) : over(parent.graph, own?.graph);
    if (key !== null) this.clusters.set(key, graph);
    const named = this.walk(sub.stmts, {
      kind: key !== null ? 'cluster' : 'plain', graph, node: over(parent.node, own?.node), edge: over(parent.edge, own?.edge),
      cluster: key ?? parent.cluster, ...(own !== undefined ? { own } : {}),
    });
    if (sub.id === undefined) return named;
    const held = this.held.get(sub.id) ?? new Set();
    for (const id of named) held.add(id);
    this.held.set(sub.id, held);
    return held;
  }
}
