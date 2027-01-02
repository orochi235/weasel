/** Holds a graph format's tables to its writer: every field of a page and its items, set one at a time. */
import type { DataCluster, DataContainer, DataEdge, DataLane, DataNode, DiagramData, EdgeStyle, NodeStyle, Row } from '@weasel-js/diagram';
import type { Coverage } from '@weasel-js/registry';
import { sweepCoverage, type Samples, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import type { DiagramDocument, ExportResult, GraphPage } from '../document';
import type { DataContainerFields, GraphCoverage } from '../graphWrite';
import {
  BASE_CLUSTER, BASE_CONTAINER, BASE_EDGE, BASE_LANE, BASE_NODE, CLUSTER_SAMPLES, CONTAINER_SAMPLES, EDGE_SAMPLES, EDGE_STYLE_SAMPLES, LANE_SAMPLES,
  NODE_COLOR_SAMPLES, NODE_SAMPLES, PAGE_SAMPLES, ROW_SAMPLES, samplePage,
} from './graphSamples';

/** What a format needs changed of the samples for a field to count in it: another item to start from, other values. */
export interface Fit<T extends object> { base?: T; samples?: Partial<Samples<T>> }

/** A {@link Fit} for each table, and the page its items are set on. */
export interface GraphFit {
  page?: Fit<Omit<GraphPage, 'kind'>>;
  node?: Fit<DataNode>;
  nodeColors?: Fit<Partial<NodeStyle>>;
  rows?: { [K in Row['kind']]?: Fit<Omit<Extract<Row, { kind: K }>, 'kind'>> };
  edge?: Fit<DataEdge>;
  edgeStyle?: Fit<Partial<EdgeStyle>>;
  container?: Fit<DataContainerFields>;
  regionColors?: Fit<Partial<NodeStyle>>;
  lane?: Fit<DataLane>;
  cluster?: Fit<DataCluster>;
  /** A page's data as the format needs it around the item swept, such as a pool holding every node: put on every page written. */
  around?: (data: DiagramData) => DiagramData;
}

const [, B, C] = samplePage().data.nodes;
/** `n` with no place or size, which a format that holds neither would warn of. */
const unplaced = ({ at: _at, width: _width, height: _height, ...n }: DataNode): DataNode => n;
/** An empty dash is neither a change nor the same as none here: a writer of a container's own colors alone drops it as
 *  unset, and one that writes the theme's dash or keeps the value as given writes it. A format says which in its fit. */
const REGION_COLOR_SAMPLES: Samples<Partial<NodeStyle>> = { ...NODE_COLOR_SAMPLES, dash: { changes: NODE_COLOR_SAMPLES.dash.changes } };

/** Every fault of `coverage` against `write`, each naming its table and field. */
export function sweepGraph(coverage: GraphCoverage, write: (doc: DiagramDocument) => ExportResult, fit: GraphFit = {}): string[] {
  const around = fit.around ?? ((data: DiagramData) => data);
  const writePage = (page: Omit<GraphPage, 'kind'>): Swept => {
    const { text, warnings } = write({ pages: [{ kind: 'graph', ...page, data: around(page.data) }], theme: 'paper' });
    return { out: text, warnings };
  };
  const { kind: _kind, ...plain } = samplePage();
  const on = { ...plain, ...fit.page?.base };
  const data = (items: Partial<DiagramData>): Swept => writePage({ ...on, data: { ...on.data, ...items } });
  const edge = fit.edge?.base ?? BASE_EDGE;
  const container = fit.container?.base ?? BASE_CONTAINER;
  const lane = fit.lane?.base ?? BASE_LANE;

  const colored = fit.node?.base ?? BASE_NODE;
  const beside = colored.at === undefined ? [unplaced(B!), unplaced(C!)] : [B!, C!];

  const faults: string[] = [];
  const sweep = <T extends object>(name: string, table: Coverage<T>, base: T, samples: Samples<T>, own: Fit<T> | undefined, run: (item: T) => Swept) => {
    for (const fault of sweepCoverage({ base: own?.base ?? base, table, samples: { ...samples, ...own?.samples }, write: run })) faults.push(`${name}: ${fault}`);
  };
  sweep('page', coverage.page, on, PAGE_SAMPLES, fit.page && { samples: fit.page.samples ?? {} }, writePage);
  sweep('node', coverage.node, BASE_NODE, NODE_SAMPLES, fit.node, (n) => data({ nodes: [n, ...beside] }));
  sweep('node colors', coverage.nodeColors, {}, NODE_COLOR_SAMPLES, fit.nodeColors,
    (colors) => data({ nodes: [{ ...colored, rows: [{ kind: 'header', text: 'H' }], colors }, ...beside] }));
  for (const kind of Object.keys(ROW_SAMPLES) as Row['kind'][]) {
    const { base, samples } = ROW_SAMPLES[kind] as { base: object; samples: Samples<object> };
    sweep<object>(`${kind} row`, coverage.rows[kind], base, samples, fit.rows?.[kind],
      (row) => data({ nodes: [{ ...colored, rows: [{ kind, ...row } as Row] }, ...beside] }));
  }
  sweep('edge', coverage.edge, edge, EDGE_SAMPLES, fit.edge, (e) => data({ edges: [e] }));
  sweep('edge style', coverage.edgeStyle, { stroke: '#000000' }, EDGE_STYLE_SAMPLES, fit.edgeStyle, (colors) => data({ edges: [{ ...edge, colors }] }));
  // Each field swept whatever the role, as a writer meets untyped data.
  const region = (c: DataContainerFields) => c as DataContainer;
  sweep('container', coverage.container, container, CONTAINER_SAMPLES, fit.container, (c) => data({ containers: [region(c)] }));
  sweep('region colors', coverage.regionColors, {}, REGION_COLOR_SAMPLES, fit.regionColors, (colors) => data({ containers: [region({ ...container, colors })] }));
  sweep('lane', coverage.lane, lane, LANE_SAMPLES, fit.lane, (l) => data({ containers: [{ id: 'pool', role: 'pool', lanes: [l] }] }));
  sweep('group', coverage.cluster, BASE_CLUSTER, CLUSTER_SAMPLES, fit.cluster, (g) => data({ clusters: [g] }));
  return faults;
}
