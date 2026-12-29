/**
 * What no text graph format holds: the losses Mermaid's graph notations and Graphviz DOT share, as tables each format
 * spreads into its own. None says `'kept'`, so a format states what it keeps beside the writer that keeps it.
 */
import {
  DEFAULT_BODY_ALIGN, DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, DEFAULT_CLUSTER_INSET, DEFAULT_DATA_ROUTER, DEFAULT_PORTS, HEADER_PAD, LABEL_PLACEMENT, authoredLabel,
  type DataCluster, type DataEdge, type DataLane, type DataNode, type EdgeStyle, type NodeStyle, type Row, type RowTextStyle,
} from '@weasel-js/diagram';
import type { DataContainerFields } from './graphWrite';
import { deepEqual, type SharedLosses } from '@weasel-js/registry';
import type { GraphPage } from './document';

const same = (a: unknown, b: unknown): boolean => deepEqual(a, b, { undefinedAsAbsent: true });
const none = (list: readonly unknown[]): boolean => list.length === 0;
const off = (flag: boolean): boolean => !flag;

/** One sentence for every setting that changes how a diagram is edited and not how it is drawn. */
const editing = (format: string) => `${format} holds no editing settings; pins and reorder axes were dropped.`;
const spacing = (format: string) => `${format} spaces a shape's text its own way; padding, gaps, text placement and row heights were dropped.`;
const boxes = (format: string) => `${format} fits a box to what it holds; containers' own places, sizes and padding were dropped.`;

/** `plain` is the kind of diagram a page of no named type reads back as. */
export const textGraphPage = (format: string, plain = 'flowchart') => ({
  id: { inert: 'a file of one page names it by its name' },
  type: { lost: `${format} names no diagram type; the page reads back as a plain ${plain}.` },
  layout: {
    lost: `${format} holds no layout settings; the page's layout and its options were dropped.`,
    unless: (v) => v.name === 'layered' && Object.keys(v.options ?? {}).length === 0,
  },
  embeds: { lost: `${format} holds no charts or sequences among shapes; those on the page were left out.`, unless: none },
}) satisfies SharedLosses<GraphPage>;

/** Whether a node is given no text and nothing else to hold, so that nothing shows how it spaces what it holds. */
const blank = ({ lines, rows }: DataNode): boolean =>
  (rows !== undefined ? rows.every((r) => (r.kind === 'label' || r.kind === 'header') && r.text === '') : lines !== undefined && lines.every((l) => l === ''));

export const textGraphNode = (format: string) => {
  const ports = `${format} has no ports of a shape's own; shapes' ports and port labels were dropped.`;
  return {
    marks: { lost: `${format} has no marks; the marks drawn over shapes were dropped.`, unless: none },
    // A scene carries a port's label on the port, so `documentFromScene` writes `ports` and never `portLabels`.
    ports: { lost: ports, unless: (v) => same(v, DEFAULT_PORTS) },
    portLabels: { lost: ports, unless: (v) => Object.keys(v).length === 0 },
    pinned: { lost: editing(format), unless: off },
    padding: { lost: spacing(format), unless: (v, n) => v === DEFAULT_BODY_PADDING || blank(n) },
    gap: { lost: spacing(format), unless: (v, n) => v === DEFAULT_BODY_GAP || blank(n) },
    verticalAlign: { lost: spacing(format), unless: (v, n) => v === DEFAULT_BODY_ALIGN || blank(n) },
  } satisfies SharedLosses<DataNode>;
};

export const textGraphNodeColors = (format: string) => {
  const header = { lost: `${format} draws no header bands; their own colors were dropped.` };
  return { header, headerText: header } satisfies SharedLosses<Partial<NodeStyle>>;
};

/** A container or lane has a title bar and no header row, so a header's colors on one draw nothing. */
export const NO_HEADER_ROW = {
  header: { inert: 'a container has no header row' }, headerText: { inert: 'a container has no header row' },
} satisfies SharedLosses<Partial<NodeStyle>>;

/** A row's fields besides its text, by kind. */
export const textGraphRows = (format: string) => {
  const style = {
    lost: `${format} writes a shape's text in one face; rows' own fonts, sizes and weights were dropped.`,
    unless: (v: RowTextStyle) => Object.values(v).every((field) => field === undefined),
  };
  const id = { inert: 'names a row\'s scene node, which a reader names by its place' };
  const shapes = `${format} holds only text in a shape; its port rows and slots were dropped.`;
  return {
    header: { style, id, pad: { lost: spacing(format), unless: (v: number) => v === HEADER_PAD } },
    label: { style, id },
    field: { style, id, room: { lost: spacing(format), unless: (v: string) => v === '' } },
    ports: { left: { lost: shapes, unless: none }, right: { lost: shapes, unless: none }, height: { lost: spacing(format) } },
    slot: { height: { lost: shapes, unless: (v: number) => v === 0 }, width: { lost: shapes }, id, image: { lost: shapes } },
    divider: { inset: { inert: 'a divider holds no text and is left out, however long it is' } },
  } satisfies { [K in Row['kind']]: SharedLosses<Omit<Extract<Row, { kind: K }>, 'kind'>> };
};

export const textGraphEdge = (format: string) => {
  const routes = { lost: `${format} holds no routes; connectors' bends were dropped.`, unless: none };
  return {
    waypoints: routes,
    routed: routes,
    routedPorts: { inert: 'a layout picked them, and one picks again when the page is read' },
    router: { lost: `${format} holds no connector routers; connectors read back curved.`, unless: (v) => v === DEFAULT_DATA_ROUTER },
    endLabelPlacements: {
      lost: `${format} places end labels itself; their own placements were dropped.`,
      unless: (v: NonNullable<DataEdge['endLabelPlacements']>) => v.from === undefined && v.to === undefined,
    },
    labelPlacement: {
      lost: `${format} places a connector's label itself; labels' own places were dropped.`,
      unless: (v, e) => {
        const { inherited: _origin, ...placement } = authoredLabel(v);
        return e.label === undefined || e.label === '' || same(placement, LABEL_PLACEMENT);
      },
    },
  } satisfies SharedLosses<DataEdge>;
};

export const textGraphEdgeStyle = (format: string) => ({
  trim: { lost: `${format} draws a connector whole; trims were dropped.` },
}) satisfies SharedLosses<EdgeStyle>;

export const textGraphContainer = (format: string) => ({
  box: { lost: boxes(format), unless: (v, c) => c.laidOut?.width === v.width && c.laidOut.height === v.height },
  laidOut: { inert: 'says whose size the box has' },
  pinned: { lost: editing(format), unless: off },
  reorder: { lost: editing(format) },
}) satisfies SharedLosses<DataContainerFields>;

/** The axis of a pool, in a format that says it holds none. */
export const POOL_AXIS = { inert: 'runs a pool, whose loss its role reports' } as const;

export const textGraphLane = (format: string) => ({
  size: { lost: boxes(format), unless: (v, l) => l.laidOut === v },
  laidOut: { inert: 'says whose size it is' },
}) satisfies SharedLosses<DataLane>;

export const textGraphCluster = (format: string) => ({
  padding: { lost: boxes(format), unless: (v) => v === DEFAULT_CLUSTER_INSET },
  reorder: { lost: editing(format) },
}) satisfies SharedLosses<DataCluster>;
