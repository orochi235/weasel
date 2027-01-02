/**
 * What the Mermaid and Graphviz DOT writers share: the page they write, its
 * regions and clusters as one tree of boxes, each item's drawn style, and
 * the warnings for what neither format holds.
 */
import {
  containerParents, dataEdgeStyle, dataNodeStyle, dataRegionStyle, diagramThemeFrom, type ClusterRow, type DataCluster, type DataContainer,
  type DataEdge, type DataLane, type DataNode, type DataRegionFields, type DiagramTheme, type EdgeStyle, type NodeStyle, type Row,
} from '@weasel-js/diagram';
import { normalizeHex, rgbaToHex, tryNormalizeHex, tryParseColor } from '@weasel-js/paint';
import { deepEqual, lossReporter, Warnings, type Coverage, type CoverageByKind } from '@weasel-js/registry';
import { requireGraphPage, writtenPage, type DiagramDocument, type GraphPage, type WriteOptions } from './document';
import { drawnRows, rowLines } from './rowLines';

/** A container's or a pool's fields side by side, as a coverage table sweeps them one at a time: either role, with
 *  the other role's fields allowed, since a writer is handed untyped data too. */
export type DataContainerFields = DataRegionFields & {
  role: DataContainer['role'];
  members?: readonly string[];
  reorder?: 'x' | 'y';
  lanes?: readonly DataLane[];
  axis?: 'x' | 'y';
};

/** A container, pool, lane, or cluster, as the one kind of box a graph format has. */
export interface Cluster {
  id: string;
  label?: string;
  /** A diagram cluster's heading rows under its label. */
  rows?: readonly ClusterRow[];
  /** Its drawn colors; `fill` unset for one that draws none. Unset for a diagram cluster. */
  style?: Partial<NodeStyle>;
  /** The colors its data gives it, through a theme role or one by one; unset for none. */
  own?: Partial<NodeStyle>;
  nodes: string[];
  clusters: Cluster[];
}

/** An edge's drawn style, with its label color filled in. */
export type DrawnEdgeStyle = Required<Pick<EdgeStyle, 'stroke' | 'label'>> & EdgeStyle;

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
  /** The styles a node and an edge get when nothing says otherwise. */
  nodeBase: NodeStyle;
  edgeBase: DrawnEdgeStyle;
  /** What each item's data says of its style, over what the theme gives every one. */
  own: OwnStyles;
  warnings: Warnings;
}

/** What a graph format does with each field of a page, its items, and their drawn styles. */
export interface GraphCoverage {
  page: Coverage<Omit<GraphPage, 'kind'>>;
  node: Coverage<DataNode>;
  /** Run on the colors a node's data gives it, through its role or one by one. */
  nodeColors: Coverage<Partial<NodeStyle>>;
  /** The role the format's own drawing of a node stands for, whose colors it need not write. */
  plainRole?: (node: DataNode) => string | undefined;
  rows: CoverageByKind<Row>;
  edge: Coverage<DataEdge>;
  /** Run on the style an edge's data gives it, through its role or field by field, and on the trim it is drawn with. */
  edgeStyle: Coverage<Partial<EdgeStyle>>;
  container: Coverage<DataContainerFields>;
  lane: Coverage<DataLane>;
  cluster: Coverage<DataCluster>;
  /** Run on the colors a container's, a pool's, or a lane's data gives it. */
  regionColors: Coverage<Partial<NodeStyle>>;
}

/** A node's text, a line per text row. The rows that hold none are its format's `rows` tables' to report. */
export function nodeLines(node: DataNode, warnings: Warnings, format: string): string[] {
  return rowLines(
    node,
    () => warnings.add(`${format} has no collapsed shapes; collapsed shapes were written as their header, and the rows they hide were dropped.`),
  );
}

/** What each item's data says of its style: what its theme role changes from the style every item gets, and its own
 *  fields over that. */
export class OwnStyles {
  private readonly nodeRoles = new Map<string, Partial<NodeStyle>>();
  private readonly edgeRoles = new Map<string, Partial<EdgeStyle>>();

  constructor(private readonly theme: DiagramTheme) {}

  /** A node's colors, `plain` a role whose colors go without saying. A role's header colors are left out: every shape with a
   *  header row draws its band in some color. */
  node({ style, colors }: Pick<DataNode, 'style' | 'colors'>, plain?: string): Partial<NodeStyle> | undefined {
    if (style === undefined || style === plain) return colors === undefined ? undefined : own(NONE, colors);
    let role = this.nodeRoles.get(style);
    if (role === undefined) {
      const { header: _h, headerText: _t, ...rest } = changed(dataNodeStyle({ style }, this.theme), dataNodeStyle({}, this.theme));
      this.nodeRoles.set(style, role = rest);
    }
    return own(role, colors);
  }

  edge({ style, colors }: Pick<DataEdge, 'style' | 'colors'>): Partial<EdgeStyle> | undefined {
    if (style === undefined) return colors === undefined ? undefined : own(NONE, colors);
    let role = this.edgeRoles.get(style);
    if (role === undefined) this.edgeRoles.set(style, role = changed(dataEdgeStyle({ style }, this.theme), dataEdgeStyle({}, this.theme)));
    return own(role, colors);
  }

  region({ role, style, colors }: Pick<DataContainer, 'role' | 'style' | 'colors'>): Partial<NodeStyle> | undefined {
    return own(style === undefined ? {} : changed(dataRegionStyle({ role, style }, this.theme), dataRegionStyle({ role }, this.theme)), colors);
  }
}

const NONE = {};

/** `colors` over `role`, less an empty dash over none, which is the solid line it would be anyway; `undefined` for nothing. */
function own<T extends { dash?: number[] }>(role: Partial<T>, colors: Partial<T> | undefined): Partial<T> | undefined {
  let out: Partial<T> = colors === undefined ? role : role === NONE ? colors : { ...role, ...colors };
  if (out.dash?.length === 0 && role.dash === undefined) {
    out = { ...out };
    delete out.dash;
  }
  for (const key in out) if (out[key] !== undefined) return out;
  return undefined;
}

/** A lane's own colors, less a fill, which no lane draws. */
function laneColors({ colors }: DataLane): Partial<NodeStyle> | undefined {
  const { fill: _none, ...drawn } = colors ?? {};
  return own({}, drawn);
}

const ownOf = (colors: Partial<NodeStyle> | undefined): Pick<Cluster, 'own'> => (colors === undefined ? {} : { own: colors });

/** `style` less what a region's outline is not drawn with (`outlineOf` in `@weasel-js/diagram`): a dash, and on a lane
 *  a width, unless the region's own `colors` give it, so that a dash or width read from a file still round-trips. */
function drawnOutline<T extends Partial<NodeStyle>>(style: T, colors: Partial<NodeStyle> | undefined, lane: boolean): T {
  const out = { ...style };
  if (colors?.dash === undefined) delete out.dash;
  if (lane && colors?.strokeWidth === undefined) delete out.strokeWidth;
  return out;
}

/** {@link drawnOutline} of `colors` itself, `undefined` for nothing left. */
const drawnOwn = (own: Partial<NodeStyle> | undefined, colors: Partial<NodeStyle> | undefined, lane: boolean) => {
  const out = own === undefined ? undefined : drawnOutline(own, colors, lane);
  return out !== undefined && Object.values(out).some((v) => v !== undefined) ? out : undefined;
};

function clusterTree(page: GraphPage, theme: DiagramTheme, styles: OwnStyles, warnings: Warnings, format: string, boxes: boolean) {
  const twice = `${format} puts a shape or box in one box only; these were left out of the others`;
  const loop = `${format} nests a box only inside another; boxes that held each other in a loop were written apart.`;
  // Regions hold what the diagram draws them holding; a pool or lane it leaves at its own place needs no warning.
  const parent = containerParents(page.data.containers ?? [], new Set(page.data.nodes.map((n) => n.id)), (id, _holder, why) => {
    if (why === 'taken') warnings.list(twice, id);
    else warnings.add(loop);
  });
  const claim = (member: string, owner: string) => {
    if (member === owner) return;
    if (parent.has(member)) {
      if (parent.get(member) !== owner) warnings.list(twice, member);
      return;
    }
    for (let at: string | undefined = owner; at !== undefined; at = parent.get(at)) {
      if (at === member) {
        warnings.add(loop);
        return;
      }
    }
    parent.set(member, owner);
  };
  const all: Cluster[] = [];
  for (const c of page.data.containers ?? []) {
    all.push({
      id: c.id, ...(c.label !== undefined ? { label: c.label } : {}), style: drawnOutline(dataRegionStyle(c, theme), c.colors, false),
      ...ownOf(drawnOwn(styles.region(c), c.colors, false)), nodes: [], clusters: [],
    });
    if (c.role !== 'pool') continue;
    (c.lanes ?? []).forEach((lane, i) => {
      const { fill: _fill, ...style } = dataRegionStyle({ role: 'lane', ...(lane.colors ? { colors: lane.colors } : {}) }, theme, i);
      const colors = laneColors(lane);
      all.push({ id: lane.id, ...(lane.label !== undefined ? { label: lane.label } : {}), style: drawnOutline(style, lane.colors, true), ...ownOf(colors), nodes: [], clusters: [] });
    });
  }
  for (const g of page.data.clusters ?? []) {
    if (boxes) warnings.add(`${format} has no groups; they were written as ${format === 'DOT' ? 'clusters' : 'subgraphs'}, which read back as containers.`);
    all.push({ id: g.id, ...(g.label !== undefined ? { label: g.label } : {}), ...(g.rows !== undefined ? { rows: g.rows } : {}), nodes: [], clusters: [] });
    for (const m of g.members) claim(m, g.id);
  }
  const byId = new Map(all.map((c) => [c.id, c]));
  // No sentinel for "no parent": `''` is an id a box may have.
  const ownerOf = (id: string): Cluster | undefined => {
    const p = parent.get(id);
    return p === undefined ? undefined : byId.get(p);
  };
  const roots: Cluster[] = [];
  for (const c of all) {
    const owner = ownerOf(c.id);
    (owner !== undefined ? owner.clusters : roots).push(c);
  }
  const nodes: DataNode[] = [];
  for (const n of page.data.nodes) {
    const owner = ownerOf(n.id);
    if (owner !== undefined) owner.nodes.push(n.id);
    else nodes.push(n);
  }
  return { nodes, clusters: roots, clusterIds: new Set(byId.keys()) };
}

type Report = <T extends object>(table: Coverage<T>, item: T) => void;

/** A {@link Report} of each table's losses to `warn`. */
function reporterTo(warn: (message: string) => void): Report {
  const byTable = new Map<object, (item: never) => void>();
  return (table, item) => {
    let report = byTable.get(table);
    if (report === undefined) byTable.set(table, report = lossReporter(table, warn) as (item: never) => void);
    report(item as never);
  };
}

/** Warns of each field of `page` and its items that `coverage` says is lost, for a writer that takes nothing else from here. */
export function pageLosses(page: GraphPage, theme: DiagramTheme, coverage: GraphCoverage, warn: (message: string) => void): void {
  const report = reporterTo(warn);
  report(coverage.page, page);
  reportLosses(page, theme, new OwnStyles(theme), coverage, report);
}

/** Warns of each field of `page`'s items that `coverage` says is lost. */
function reportLosses(page: GraphPage, theme: DiagramTheme, styles: OwnStyles, coverage: GraphCoverage, report: Report): void {
  for (const c of page.data.containers ?? []) {
    report(coverage.container, c);
    const colors = styles.region(c);
    if (colors !== undefined) report(coverage.regionColors, colors);
    for (const lane of c.lanes ?? []) {
      report(coverage.lane, lane);
      const drawn = laneColors(lane);
      if (drawn !== undefined) report(coverage.regionColors, drawn);
    }
  }
  for (const g of page.data.clusters ?? []) {
    report(coverage.cluster, g);
    for (const row of g.rows ?? []) report<object>(coverage.rows[row.kind], row);
  }
  for (const n of page.data.nodes) {
    report(coverage.node, n);
    const colors = styles.node(n, coverage.plainRole?.(n));
    // Header colors draw nothing on a shape with no header row.
    if (colors !== undefined) {
      const bare = n.rows?.[0]?.kind !== 'header' && (colors.header !== undefined || colors.headerText !== undefined);
      report(coverage.nodeColors, bare ? { ...colors, header: undefined, headerText: undefined } : colors);
    }
    for (const row of drawnRows(n)) report<object>(coverage.rows[row.kind], row);
  }
  // A role changes a connector's stroke alone, so the trim every one is drawn with is its own or the theme's.
  const { trim: themed } = dataEdgeStyle({}, theme);
  for (const e of page.data.edges) {
    report(coverage.edge, e);
    const style = styles.edge(e);
    const trim = e.colors?.trim ?? themed;
    if (trim !== undefined) report(coverage.edgeStyle, { ...style, trim });
    else if (style !== undefined) report(coverage.edgeStyle, style);
  }
}

/** The page `opts` names, ready to write, with a warning for each thing on it `coverage` says `format` drops. `boxes: false`
 *  says it writes no container or group at all, which its writer warns of. `null` for a document with no pages. */
export function graphOut(
  doc: DiagramDocument, opts: WriteOptions | undefined, format: string, coverage: GraphCoverage, { boxes = true } = {},
): GraphOut | null {
  const written = writtenPage(doc, opts);
  if (written === null) return null;
  const page = requireGraphPage(written, format);
  const warnings = new Warnings();
  const theme = diagramThemeFrom(doc.theme);
  const byId = new Map(page.data.nodes.map((n) => [n.id, n]));
  const own = new OwnStyles(theme);
  const report = reporterTo((m) => warnings.add(m));
  report(coverage.page, page);
  const tree = clusterTree(page, theme, own, warnings, format, boxes);
  const onPage = (id: string) => byId.has(id) || tree.clusterIds.has(id);
  if ((doc.crossPageEdges ?? []).some((e) => onPage(e.from) || onPage(e.to))) {
    warnings.add(`${format} holds one page; connectors to other pages were dropped.`);
  }
  reportLosses(page, theme, own, coverage, report);
  if (page.data.nodes.some((n) => n.outline !== undefined && typeof n.outline !== 'string')) {
    warnings.add(`${format} has no drawn outlines; those shapes were written as rectangles.`);
  }
  const edges = page.data.edges.filter((e) => onPage(e.from) && onPage(e.to));
  if (edges.length < page.data.edges.length) warnings.add(`${format} connectors whose ends are not on their page were left out.`);
  return { page, theme, ...tree, byId, edges, nodeBase: dataNodeStyle({}, theme), edgeBase: drawnEdgeStyle({}, theme), own, warnings };
}

/**
 * A CSS color in a spelling every graph format reads: any color function (`rgb()`, `hsl()`, `oklch()`, `color()`) as
 * hex, short hex long. A name passes through, unless `names` is `'hex'`: Graphviz reads a bare name as X11, where
 * `green`, `gray`, `maroon` and `purple` are other colors than CSS's, so DOT writes every name but `transparent` as hex.
 */
export function hexColor(written: string, names: 'keep' | 'hex' = 'keep'): string {
  // Paint reads a color with space around it as the color itself, so every branch reads it trimmed.
  const css = written.trim();
  if (css.startsWith('#')) return tryNormalizeHex(css) ?? css;
  const rgba = tryParseColor(css);
  if (!rgba) return css;
  if (/^[a-z]+$/i.test(css) && (names === 'keep' || css.toLowerCase() === 'transparent')) return css;
  // An alpha written out is kept, `ff` included: a fourth comma-separated value or one after `/`.
  return normalizeHex(rgbaToHex(rgba), /\/|(?:,[^,]*){3}/.test(css) || rgba[3] < 1 ? 'rgba' : 'rgb');
}

/** A style field's value, `undefined` for an empty dash, which draws the solid line none does. */
const meant = (value: unknown): unknown => (Array.isArray(value) && value.length === 0 ? undefined : value);

/** `style`'s fields that differ from `base`. */
export function changed<T extends object>(style: T, base: T): Partial<T> {
  const out: Partial<T> = {};
  if (style === base) return out;
  for (const key of Object.keys(style) as (keyof T)[]) {
    if (!deepEqual(meant(style[key]), meant(base[key]), { undefinedAsAbsent: true })) out[key] = style[key];
  }
  return out;
}

/** Whether `item` says nothing of its style, so that it is drawn in the one every item gets. */
const unstyled = (item: { style?: string; colors?: object } | undefined): item is undefined =>
  item === undefined || (item.style === undefined && item.colors === undefined);

/** A node's drawn style, and the one every node gets when nothing says otherwise. */
export const nodeStyleIn = (out: GraphOut, node?: DataNode): NodeStyle => (unstyled(node) ? out.nodeBase : dataNodeStyle(node, out.theme));

/** An edge's drawn style, its arrowhead filled in, and its label color; with no edge, the one every edge gets. */
export const edgeStyleIn = (out: GraphOut, edge?: DataEdge): DrawnEdgeStyle => (unstyled(edge) ? out.edgeBase : drawnEdgeStyle(edge, out.theme));

function drawnEdgeStyle(edge: Pick<DataEdge, 'style' | 'colors'>, theme: DiagramTheme): DrawnEdgeStyle {
  const style = dataEdgeStyle(edge, theme);
  return { ...style, label: style.label ?? style.stroke, markerEnd: style.markerEnd === undefined ? 'arrow' : style.markerEnd };
}
