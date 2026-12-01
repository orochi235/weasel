/**
 * What the Mermaid and Graphviz DOT readers share: a graph's text, its
 * clusters' membership, its edges' ids, and the one page it reads into.
 */
import type { DataContainer, DataEdge, DataNode, LayoutDirection } from '@weasel-js/diagram';
import { freshId } from '@weasel-js/registry';
import type { GraphPage } from './document';
import { HTML_ENTITIES } from './htmlEntities';
import { PAGE_MARGIN } from './pageLayout';

/** Collects warnings, each once, in the order first met. */
export class Warnings {
  private readonly seen = new Set<string>();
  private readonly listed = new Map<string, Set<string>>();

  add(message: string): void {
    this.seen.add(message);
  }

  /** Adds `item` to a list warning: one sentence, `lead` then every item named. */
  list(lead: string, item: string): void {
    if (!this.listed.has(lead)) {
      this.listed.set(lead, new Set());
      this.seen.add(lead);
    }
    this.listed.get(lead)!.add(item);
  }

  all(): string[] {
    return [...this.seen].map((m) => (this.listed.has(m) ? `${m}: ${[...this.listed.get(m)!].join(', ')}.` : m));
  }
}

/** Names read in any case (`&AMP;`); every other name matches only in its own case. */
const CASELESS = new Set(['amp', 'lt', 'gt', 'quot', 'apos', 'nbsp']);

/** `text` with its `&name;`, `&#n;` and `&#xh;` references read; Mermaid's `#name;` and `#n;` too when `hash` is set.
 *  A number past the last code point is left as written. */
export function decodeEntities(text: string, hash = false): string {
  const re = hash ? /&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);|#(\d+|[a-z][a-z\d]*);/gi : /&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi;
  const char = (code: number, whole: string) => (code <= 0x10ffff ? String.fromCodePoint(code) : whole);
  return text.replace(re, (whole, amp: string | undefined, mermaid: string | undefined) => {
    const ref = amp ?? mermaid!;
    const code = /^#x([\da-f]+)$/i.exec(ref)?.[1];
    if (code !== undefined) return char(parseInt(code, 16), whole);
    const num = /^#?(\d+)$/.exec(ref)?.[1];
    if (num !== undefined) return char(parseInt(num, 10), whole);
    const lower = ref.toLowerCase();
    return HTML_ENTITIES.get(ref) ?? (CASELESS.has(lower) ? HTML_ENTITIES.get(lower)! : whole);
  });
}

/** Markup's text, one entry per line: `<br>` breaks a line, other tags are dropped. Each line loses the whitespace at
 *  its ends but a no-break space, which an author writes (`&nbsp;`) to keep. */
export function markupLines(markup: string, hash = false): string[] {
  const text = markup.replace(/<br(?:\s[^>]*)?\/?>/gi, '\n').replace(/<[^>]*>/g, '');
  return decodeEntities(text, hash).split('\n').map((l) => l.replace(/^[^\S\u00a0]+|[^\S\u00a0]+$/g, ''));
}

/**
 * Which cluster each node and cluster sits in directly. A node is placed by
 * the first cluster that names it, moved only into a cluster nested in that
 * one; a second cluster elsewhere is reported and ignored.
 */
export class Membership {
  private readonly parent = new Map<string, string | null>();
  readonly clusterParent = new Map<string, string | null>();

  constructor(private readonly warnings: Warnings, private readonly format: string) {}

  /** Opens `cluster` inside `parent`; a cluster opened again keeps its first place. */
  openCluster(cluster: string, parent: string | null): void {
    if (!this.clusterParent.has(cluster)) this.clusterParent.set(cluster, parent);
  }

  private within(inner: string | null, outer: string): boolean {
    for (let at = inner; at !== null && at !== undefined; at = this.clusterParent.get(at) ?? null) if (at === outer) return true;
    return false;
  }

  /** Records that `cluster` (`null` for the top level) names `node`. */
  place(node: string, cluster: string | null): void {
    const was = this.parent.get(node);
    if (was === undefined || was === null) {
      if (was === undefined || cluster !== null) this.parent.set(node, cluster);
      return;
    }
    if (cluster === null || this.within(was, cluster)) return;
    if (this.within(cluster, was)) this.parent.set(node, cluster);
    else this.warnings.list(`${this.format} nodes in two clusters, kept in the first`, node);
  }

  /** Each cluster's direct members, nodes in the order first placed and nested clusters after, each nested cluster
   *  under the id `clusterIds` gives it where it gives one. */
  members(cluster: string, clusterIds?: ReadonlyMap<string, string>): string[] {
    const nodes = [...this.parent].filter(([, p]) => p === cluster).map(([id]) => id);
    const clusters = [...this.clusterParent].filter(([, p]) => p === cluster).map(([id]) => clusterIds?.get(id) ?? id);
    return [...nodes, ...clusters];
  }
}

/** Ids a reader gives what its file names none for: each the first free `base-n`, counting from `from` (1 unset), free
 *  of every id in `taken` and of each it gave before. */
export class IdMint {
  private readonly taken: Set<string>;

  constructor(taken: Iterable<string>) {
    this.taken = new Set(taken);
  }

  next(base: string, from = 1): string {
    const id = freshId(base, this.taken, { from });
    this.taken.add(id);
    return id;
  }
}

/** `edges` each given an id unique among themselves and `taken`: its own where that is free, else `from-to`, then
 *  `from-to-2` and on. */
export function withEdgeIds(edges: readonly DataEdge[], taken: Iterable<string>): DataEdge[] {
  const used = new Set(taken);
  const own = new Set<DataEdge>();
  for (const e of edges) {
    if (e.id === undefined || used.has(e.id)) continue;
    used.add(e.id);
    own.add(e);
  }
  return edges.map((e) => {
    if (own.has(e)) return e;
    const id = freshId(`${e.from}-${e.to}`, used, { from: 2, bare: true });
    used.add(id);
    return { ...e, id };
  });
}

/** What a graph format read, as the one page it becomes. */
export interface GraphRead {
  name?: string;
  direction?: LayoutDirection;
  nodes: DataNode[];
  edges: DataEdge[];
  containers: DataContainer[];
  /** A size the file gave. Unset, the page starts small and grows to hold what layout places. */
  size?: { width: number; height: number };
}

/** The page a graph format reads into. */
export function graphPage(g: GraphRead): GraphPage {
  const ids = [...g.nodes.map((n) => n.id), ...g.containers.map((c) => c.id)];
  return {
    kind: 'graph',
    id: 'page-1',
    ...(g.name !== undefined && g.name !== '' ? { name: g.name } : {}),
    width: g.size?.width ?? 2 * PAGE_MARGIN,
    height: g.size?.height ?? 2 * PAGE_MARGIN,
    ...(g.direction !== undefined ? { direction: g.direction } : {}),
    data: {
      nodes: g.nodes,
      edges: withEdgeIds(g.edges, ids),
      ...(g.containers.length > 0 ? { containers: g.containers } : {}),
    },
  };
}
