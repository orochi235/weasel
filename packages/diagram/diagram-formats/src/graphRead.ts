/**
 * What the Mermaid and Graphviz DOT readers share: a graph's text, its
 * clusters' membership, its edges' ids, and the one page it reads into.
 */
import type { DataContainer, DataEdge, DataNode, LayoutDirection } from '@weasel-js/diagram';
import { freshId, type Warnings } from '@weasel-js/registry';
import type { GraphPage } from './document';
import { HTML_ENTITIES } from './htmlEntities';
import { PAGE_MARGIN } from './pageLayout';
import { itemIdsOf } from './shiftData';

/** Names read in any case (`&AMP;`); every other name matches only in its own case. */
const CASELESS = new Set(['amp', 'lt', 'gt', 'quot', 'apos', 'nbsp']);

/** The names {@link decodeEntities} reads after an `&` and before a `;`: a hex or decimal number, or a word that may hold
 *  digits after its first letter (`frac12`). A writer that spells an `&` opening one of these reads this, so the two agree. */
export const ENTITY_NAME = '#x[\\da-f]+|#\\d+|[a-z][a-z\\d]*';

const AMP_REF = new RegExp(`&(${ENTITY_NAME});`, 'gi');
const AMP_OR_HASH_REF = new RegExp(`&(${ENTITY_NAME});|#(\\d+|[a-z][a-z\\d]*);`, 'gi');

/** `text` with its `&name;`, `&#n;` and `&#xh;` references read; Mermaid's `#name;` and `#n;` too when `hash` is set.
 *  A number past the last code point is left as written. */
export function decodeEntities(text: string, hash = false): string {
  const re = hash ? AMP_OR_HASH_REF : AMP_REF;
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

/** `line` less the whitespace at its ends but a no-break space, which an author writes (`&nbsp;`) to keep. */
export const trimmedLine = (line: string): string => line.replace(/^[^\S\u00a0]+|[^\S\u00a0]+$/g, '');

/** What a tag holds after its name: quoted strings, which may hold a `>`, and characters other than quotes and `>`. */
const TAG_REST = String.raw`(?:"[^"]*"|'[^']*'|[^"'>])*`;
/** A tag: `<`, an optional `/`, a letter right after, then {@link TAG_REST} and `>`. A `<` before a space or a digit,
 *  as in `x < 10`, opens none. */
const TAG = new RegExp(String.raw`<\/?[a-z]${TAG_REST}>`, 'gi');
const COMMENT = /<!--[\s\S]*?-->/g;
const BREAK = new RegExp(String.raw`<br(?=[\s/>])${TAG_REST}>`, 'gi');

/** Markup's text, one entry per line: `<br>` breaks a line, other tags and comments are dropped. Each line is a
 *  {@link trimmedLine}. */
export function markupLines(markup: string, hash = false): string[] {
  const text = markup.replace(COMMENT, '').replace(BREAK, '\n').replace(TAG, '');
  return decodeEntities(text, hash).split('\n').map(trimmedLine);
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

  /** Whether anything has placed `node`, at the top level or in a cluster. */
  has(node: string): boolean {
    return this.parent.has(node);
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
  // Kept by place, not by object: one edge object listed twice is two occurrences, and only the first keeps its id.
  const own = new Set<number>();
  edges.forEach((e, i) => {
    if (e.id === undefined || used.has(e.id)) return;
    used.add(e.id);
    own.add(i);
  });
  return edges.map((e, i) => {
    if (own.has(i)) return e;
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
  const ids = itemIdsOf({ nodes: g.nodes, edges: [], containers: g.containers });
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
