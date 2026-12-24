/** What the DOT writer does with every field of a page, its items, and their styles. `coverage.test.ts` holds it to this. */
import { FLOWCHART_NOTATION } from '@weasel-js/diagram';
import type { GraphCoverage } from '../graphWrite';
import {
  NO_HEADER_ROW, POOL_AXIS,
  textGraphCluster, textGraphContainer, textGraphEdge, textGraphEdgeStyle, textGraphLane, textGraphNode, textGraphNodeColors, textGraphPage, textGraphRows,
} from '../textGraphCoverage';

const FORMAT = 'DOT';
const ROWS = textGraphRows(FORMAT);

/** The DOT writer's tables. */
export const DOT_COVERAGE: GraphCoverage = {
  page: {
    ...textGraphPage(FORMAT),
    name: 'kept', width: 'kept', height: 'kept', data: 'kept', direction: 'kept',
    notation: { lost: (v) => `DOT has no ${v} diagram; the page was written as a plain graph.`, unless: (v) => v === FLOWCHART_NOTATION },
  },
  node: {
    ...textGraphNode(FORMAT),
    id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', at: 'kept', width: 'kept', height: 'kept', collapsed: 'kept', colors: 'kept',
    // Written as the colors its role gives it.
    style: 'kept',
  },
  nodeColors: { ...textGraphNodeColors(FORMAT), fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...ROWS.label, text: 'kept' },
    field: { ...ROWS.field, label: 'kept', value: 'kept' },
    ports: ROWS.ports,
    slot: ROWS.slot,
    divider: ROWS.divider,
  },
  edge: {
    ...textGraphEdge(FORMAT),
    id: { inert: 'a DOT edge has no name, and a reader names each from its ends' },
    from: 'kept', to: 'kept', fromPort: 'kept', toPort: 'kept', label: 'kept', endLabels: 'kept', style: 'kept', colors: 'kept',
  },
  edgeStyle: {
    ...textGraphEdgeStyle(FORMAT),
    stroke: 'kept', width: 'kept', dash: 'kept', markerStart: 'kept', markerEnd: 'kept', label: 'kept',
  },
  container: {
    ...textGraphContainer(FORMAT),
    id: 'kept', label: 'kept', members: 'kept', lanes: 'kept', style: 'kept', colors: 'kept',
    // A pool is written in the colors its role gives it.
    role: 'warned', axis: POOL_AXIS,
  },
  lane: { ...textGraphLane(FORMAT), id: 'kept', label: 'kept', members: 'kept', colors: 'kept' },
  cluster: { ...textGraphCluster(FORMAT), id: 'kept', members: 'kept', label: 'kept', rows: 'kept' },
  regionColors: { ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
};
