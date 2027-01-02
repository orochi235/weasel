/**
 * What no Mermaid graph kind holds, over what no text graph format does, as tables each kind spreads into its own. None
 * says `'kept'`: a kind states what it keeps beside its writer.
 */
import type { DataContainerFields } from '../../graphWrite';
import type { DataCluster, DataEdge, DataLane, DataNode, EdgeStyle, NodeStyle } from '@weasel-js/diagram';
import { deepEqual, type Coverage, type SharedLosses, type Warnings } from '@weasel-js/registry';
import type { GraphPage, PageLayout } from '../../document';
import {
  POOL_AXIS, textGraphCluster, textGraphContainer, textGraphEdge, textGraphEdgeStyle, textGraphLane, textGraphNode, textGraphNodeColors, textGraphPage, textGraphRows,
} from '../../textGraphCoverage';

const FORMAT = 'Mermaid';
const NO_PORTS = { lost: 'Mermaid has no ports; connectors\' ports were dropped.' };

/** A field of a thing the kind leaves out whole, or a row it does, which its writer warns of once. */
export const GONE = { inert: 'left out with the whole of what it is on, which the writer says' } as const;

/** A page `kind` writes: `'class diagram'`. `layout` says which layouts its text makes anyway, and
 *  `carries` which it writes out. */
export const mermaidPage = (kind: string, layout?: (layout: PageLayout) => boolean, carries: (layout: PageLayout) => boolean = () => false) => {
  const page = textGraphPage(FORMAT, kind);
  return {
    ...page,
    layout: { lost: page.layout.lost, unless: (v: PageLayout) => page.layout.unless(v) || (layout?.(v) ?? false), carries },
    width: { inert: 'a page is as big as what is laid out on it when it is read' },
    height: { inert: 'a page is as big as what is laid out on it when it is read' },
    notation: { inert: 'names the kind of diagram the text is' },
  } satisfies SharedLosses<GraphPage>;
};

/** The least a shape is drawn at when it holds a line of text, so that a smaller least size changes nothing: half an inch,
 *  which the DOT reader gives a circle of no set size as Graphviz does. */
const TEXT_FILLS = 36;
const holdsText = (n: DataNode): boolean => (n.lines ?? []).some((l) => l !== '') || (n.rows ?? []).some((r) => r.kind !== 'divider' && r.kind !== 'slot' && r.kind !== 'ports');

/** A node. `sized` says which get their size from the kind's own drawing, as a fork's bar does. */
export const mermaidNode = (sized: (node: DataNode) => boolean = () => false) => {
  // A page whose shapes had places says it is laid out again, which is when they are sized to their text.
  const size = { lost: 'Mermaid sizes a shape to its text; shapes\' own sizes were dropped.', unless: (v: number, n: DataNode) => n.at !== undefined || sized(n) || (v <= TEXT_FILLS && holdsText(n)) };
  return {
    ...textGraphNode(FORMAT),
    at: { lost: 'Mermaid holds no positions; the page is laid out again when read.' },
    width: size, height: size,
  } satisfies SharedLosses<DataNode>;
};

/** A collapsed shape in a kind that writes its rows one by one. */
export const WRITTEN_OPEN = {
  lost: 'Mermaid has no collapsed shapes; collapsed shapes were written open.',
  unless: (v: boolean, n: DataNode) => !v || n.rows?.[0]?.kind !== 'header' || n.rows.length < 2,
};

/** A shape's outline in a kind that draws `what` (`'class'`) one way, `own` naming others it does draw. */
export const oneOutline = (what: string, ...own: readonly string[]) => ({
  lost: `Mermaid draws every ${what} alike; their outlines were dropped.`,
  unless: (v: NonNullable<DataNode['outline']>) => v === 'rect',
  carries: (v: NonNullable<DataNode['outline']>) => own.includes(v as string),
});

export const MERMAID_ROWS = textGraphRows(FORMAT);
export const MERMAID_NODE_COLORS = textGraphNodeColors(FORMAT);

/** A connector in `kinds` (`'ER diagrams'`), its id read back from its ends. */
export const mermaidEdge = (kinds: string) => ({
  ...textGraphEdge(FORMAT),
  id: { inert: 'a connector has no name here, and a reader names each from its ends' },
  fromPort: NO_PORTS, toPort: NO_PORTS,
  endLabels: {
    lost: `Mermaid ${kinds} have no labels at a connector's ends; they were dropped.`,
    unless: (v: NonNullable<DataEdge['endLabels']>) => !v.from && !v.to,
  },
  // `edgeStyle` says what becomes of the fields they set.
  style: 'warned', colors: 'warned',
}) satisfies SharedLosses<DataEdge>;

export const MERMAID_EDGE_STYLE = textGraphEdgeStyle(FORMAT);

const uncolored = (kind: string) => ({ lost: `Mermaid ${kind} connectors hold no line colors, label colors, or widths; they were dropped.` });
/** A connector's colors and width in a `kind` (`'ER diagram'`) that has none. */
export const plainEdges = (kind: string) => ({
  ...MERMAID_EDGE_STYLE, stroke: uncolored(kind), label: uncolored(kind), width: uncolored(kind),
}) satisfies SharedLosses<EdgeStyle>;

export const POOLS = 'Mermaid has no pools or lanes; they were written as nested subgraphs.';

/** Warns of {@link POOLS} where `page` has a pool. A writer does so itself, since a pool is more than its role: it holds
 *  its lanes and none of its own members, as the diagram draws it, so the role changes what the subgraphs hold. */
export function warnPools({ page, warnings }: { page: GraphPage; warnings: Pick<Warnings, 'add'> }): void {
  if (page.data.containers?.some((c) => c.role === 'pool')) warnings.add(POOLS);
}

export const MERMAID_CONTAINER = {
  ...textGraphContainer(FORMAT),
  role: 'warned',
  axis: POOL_AXIS,
  style: 'warned', colors: 'warned',
} satisfies SharedLosses<DataContainerFields>;
export const MERMAID_LANE = { ...textGraphLane(FORMAT), colors: 'warned' } satisfies SharedLosses<DataLane>;
export const MERMAID_CLUSTER = textGraphCluster(FORMAT);

/** A group's heading rows in `kinds` that title a box with one line. */
export const titleAlone = (kinds: string) =>
  ({ lost: `Mermaid ${kinds} title a box with one line; the rows under groups' titles were dropped.`, unless: (v: readonly unknown[]) => v.length === 0 });

/** A direction, where the kind always reads back running `way`. */
export const runsOneWay = (lost: string, way?: GraphPage['direction']) => ({ lost, unless: (v: NonNullable<GraphPage['direction']>) => v === way });

/** For a kind with no containers, lanes, or groups. */
export const NO_BOXES: { container: Coverage<DataContainerFields>; lane: Coverage<DataLane>; cluster: Coverage<DataCluster>; regionColors: Coverage<Partial<NodeStyle>> } = {
  container: {
    id: GONE, role: GONE, label: GONE, members: GONE, lanes: GONE, reorder: GONE, axis: GONE, box: GONE, laidOut: GONE, pinned: GONE, style: GONE, colors: GONE,
  },
  lane: { id: GONE, label: GONE, size: GONE, laidOut: GONE, members: GONE, colors: GONE },
  cluster: { id: GONE, members: GONE, label: GONE, rows: GONE, padding: GONE, reorder: GONE },
  regionColors: { fill: GONE, stroke: GONE, text: GONE, strokeWidth: GONE, dash: GONE, header: GONE, headerText: GONE },
};

/** Whether `layout` is `own`. */
export const sameLayout = (own: PageLayout) => (layout: PageLayout): boolean => deepEqual(layout, own, { undefinedAsAbsent: true });
