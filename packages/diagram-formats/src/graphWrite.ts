/**
 * What the Mermaid and Graphviz DOT writers share: the page they write, its
 * regions and clusters as one tree of boxes, each item's drawn style, and
 * the warnings for what neither format holds.
 */
import {
  DEFAULT_DATA_ROUTER, DEFAULT_PORTS, dataEdgeStyle, dataNodeStyle, dataRegionStyle, diagramThemeFrom, type DataEdge, type DataNode, type DiagramTheme,
  type EdgeStyle, type NodeStyle,
} from '@weasel-js/diagram';
import { normalizeHex, rgbaToHex, tryNormalizeHex, tryParseColor } from '@weasel-js/paint';
import { deepEqual } from '@weasel-js/registry';
import { requireGraphPage, writtenPage, type DiagramDocument, type GraphPage, type PageLayout, type WriteOptions } from './document';
import { Warnings } from './graphRead';
import { rowLines } from './rowLines';

/** A container, pool, lane, or cluster, as the one kind of box a graph format has. */
export interface Cluster {
  id: string;
  label?: string;
  /** Its drawn colors; `fill` unset for one that draws none. Unset for a diagram cluster. */
  style?: Partial<NodeStyle>;
  nodes: string[];
  clusters: Cluster[];
}

/** One page as a graph format writes it. */
export interface GraphOut {
  page: GraphPage;
  theme: DiagramTheme;
  /** Nodes and clusters at the top level, in order. */
  nodes: DataNode[];
  clusters: Cluster[];
  /** Every node by id, and every cluster's id. */
  byId: ReadonlyMap<string, DataNode>;
  clusterIds: ReadonlySet<string>;
  edges: DataEdge[];
  warnings: Warnings;
}

/** Whether `node` has ports or port labels of its own, which no graph format holds. A scene carries a port's label on
 *  the port, so `documentFromScene` writes `ports` and never `portLabels`. */
export function ownPorts(node: DataNode): boolean {
  return node.portLabels !== undefined || (node.ports !== undefined && !deepEqual(node.ports, DEFAULT_PORTS, { undefinedAsAbsent: true }));
}

/** A node's text, a line per text row. */
export function nodeLines(node: DataNode, warnings: Warnings, format: string): string[] {
  return rowLines(
    node,
    () => warnings.add(`${format} holds only text in a shape; its port rows and slots were dropped.`),
    () => warnings.add(`${format} has no collapsed shapes; collapsed shapes were written as their header, and the rows they hide were dropped.`),
  );
}

function clusterTree(page: GraphPage, theme: DiagramTheme, warnings: Warnings, format: string, holdsPools: boolean) {
  const parent = new Map<string, string>();
  const claim = (member: string, owner: string) => {
    if (member === owner) return;
    if (parent.has(member)) {
      if (parent.get(member) !== owner) warnings.list(`${format} puts a shape or box in one box only; these were left out of the others`, member);
      return;
    }
    for (let at: string | undefined = owner; at !== undefined; at = parent.get(at)) {
      if (at === member) {
        warnings.add(`${format} nests a box only inside another; boxes that held each other in a loop were written apart.`);
        return;
      }
    }
    parent.set(member, owner);
  };
  const all: Cluster[] = [];
  for (const c of page.data.containers ?? []) {
    all.push({ id: c.id, ...(c.label !== undefined ? { label: c.label } : {}), style: dataRegionStyle(c, theme), nodes: [], clusters: [] });
    for (const m of c.members ?? []) claim(m, c.id);
    if (c.role === 'pool' && !holdsPools) warnings.add(`${format} has no pools or lanes; they were written as nested ${format === 'DOT' ? 'clusters' : 'subgraphs'}.`);
    (c.lanes ?? []).forEach((lane, i) => {
      const { fill: _fill, ...style } = dataRegionStyle({ role: 'lane', ...(lane.colors ? { colors: lane.colors } : {}) }, theme, i);
      all.push({ id: lane.id, ...(lane.label !== undefined ? { label: lane.label } : {}), style, nodes: [], clusters: [] });
      claim(lane.id, c.id);
      for (const m of lane.members ?? []) claim(m, lane.id);
    });
  }
  for (const g of page.data.clusters ?? []) {
    warnings.add(`${format} has no groups; they were written as ${format === 'DOT' ? 'clusters' : 'subgraphs'}, which read back as containers.`);
    all.push({ id: g.id, ...(g.label !== undefined ? { label: g.label } : {}), nodes: [], clusters: [] });
    for (const m of g.members) claim(m, g.id);
  }
  const byId = new Map(all.map((c) => [c.id, c]));
  const roots: Cluster[] = [];
  for (const c of all) {
    const owner = byId.get(parent.get(c.id) ?? '');
    (owner !== undefined ? owner.clusters : roots).push(c);
  }
  const nodes: DataNode[] = [];
  for (const n of page.data.nodes) {
    const owner = byId.get(parent.get(n.id) ?? '');
    if (owner !== undefined) owner.nodes.push(n.id);
    else nodes.push(n);
  }
  return { nodes, clusters: roots, clusterIds: new Set(byId.keys()) };
}

/** The page `opts` names, ready to write, with the warnings every graph format shares. `null` for a document with no pages.
 *  `holdsPools` says the writer has a form of its own for a pool and its lanes, which are then written without a warning,
 *  and `holdsLayout` which layouts it writes, which are then written without one too. */
export function graphOut(
  doc: DiagramDocument, opts: WriteOptions | undefined, format: string, holdsPools = false, holdsLayout?: (layout: PageLayout) => boolean,
): GraphOut | null {
  const written = writtenPage(doc, opts);
  if (written === null) return null;
  const page = requireGraphPage(written, format);
  const warnings = new Warnings();
  const theme = diagramThemeFrom(doc.theme);
  const byId = new Map(page.data.nodes.map((n) => [n.id, n]));
  const tree = clusterTree(page, theme, warnings, format, holdsPools);
  const onPage = (id: string) => byId.has(id) || tree.clusterIds.has(id);
  if ((doc.crossPageEdges ?? []).some((e) => onPage(e.from) || onPage(e.to))) {
    warnings.add(`${format} holds one page; connectors to other pages were dropped.`);
  }
  if ((page.embeds ?? []).length > 0) warnings.add(`${format} holds no charts or sequences among shapes; those on the page were left out.`);
  for (const n of page.data.nodes) {
    if (n.outline !== undefined && typeof n.outline !== 'string') warnings.add(`${format} has no drawn outlines; those shapes were written as rectangles.`);
    if (n.marks !== undefined && n.marks.length > 0) warnings.add(`${format} has no marks; the marks drawn over shapes were dropped.`);
    if (ownPorts(n)) warnings.add(`${format} has no ports of a shape's own; shapes' ports and port labels were dropped.`);
  }
  if (page.data.edges.some((e) => (e.waypoints?.length ?? 0) > 0 || (e.routed?.length ?? 0) > 0)) {
    warnings.add(`${format} holds no routes; connectors' bends were dropped.`);
  }
  const { layout } = page;
  if (layout !== undefined && !holdsLayout?.(layout) && (layout.name !== 'layered' || Object.keys(layout.options ?? {}).length > 0)) {
    warnings.add(`${format} holds no layout settings; the page's layout and its options were dropped.`);
  }
  if (page.data.edges.some((e) => (e.router ?? DEFAULT_DATA_ROUTER) !== DEFAULT_DATA_ROUTER)) {
    warnings.add(`${format} holds no connector routers; connectors read back curved.`);
  }
  if (page.data.edges.some((e) => dataEdgeStyle(e, theme).trim !== undefined)) {
    warnings.add(`${format} draws a connector whole; trims were dropped.`);
  }
  const edges = page.data.edges.filter((e) => onPage(e.from) && onPage(e.to));
  if (edges.length < page.data.edges.length) warnings.add(`${format} connectors whose ends are not on their page were left out.`);
  return { page, theme, ...tree, byId, edges, warnings };
}

/**
 * A CSS color in a spelling every graph format reads: any color function (`rgb()`, `hsl()`, `oklch()`, `color()`) as
 * hex, short hex long. A name passes through, unless `names` is `'hex'`: Graphviz reads a bare name as X11, where
 * `green`, `gray`, `maroon` and `purple` are other colors than CSS's, so DOT writes every name but `transparent` as hex.
 */
export function hexColor(css: string, names: 'keep' | 'hex' = 'keep'): string {
  if (css.startsWith('#')) return tryNormalizeHex(css) ?? css;
  const rgba = tryParseColor(css);
  if (!rgba) return css;
  if (/^[a-z]+$/i.test(css.trim()) && (names === 'keep' || css.trim().toLowerCase() === 'transparent')) return css;
  // An alpha written out is kept, `ff` included: a fourth comma-separated value or one after `/`.
  return normalizeHex(rgbaToHex(rgba), /\/|(?:,[^,]*){3}/.test(css) || rgba[3] < 1 ? 'rgba' : 'rgb');
}

/** `style`'s fields that differ from `base`. */
export function changed<T extends object>(style: T, base: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(style) as (keyof T)[]) {
    if (!deepEqual(style[key], base[key], { undefinedAsAbsent: true })) out[key] = style[key];
  }
  return out;
}

/** A node's drawn style, and the one every node gets when nothing says otherwise. */
export const nodeStyleIn = (out: GraphOut, node?: DataNode): NodeStyle => dataNodeStyle(node ?? {}, out.theme);

/** An edge's drawn style, its arrowhead filled in, and its label color. */
export function edgeStyleIn(out: GraphOut, edge?: DataEdge): Required<Pick<EdgeStyle, 'stroke' | 'label'>> & EdgeStyle {
  const style = dataEdgeStyle(edge ?? {}, out.theme);
  return { ...style, label: style.label ?? style.stroke, markerEnd: style.markerEnd === undefined ? 'arrow' : style.markerEnd };
}
