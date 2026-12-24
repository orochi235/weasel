/** What the Mermaid architecture diagram writer does with every field of a page, its items, and their styles. */
import type { DataNode } from '@weasel-js/diagram';
import type { GraphCoverage } from '../../graphWrite';
import { rowLines } from '../../rowLines';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_EDGE_STYLE, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, mermaidEdge, mermaidNode, mermaidPage, runsOneWay, titleAlone } from '../common/coverage';
import { JUNCTION_SIZE } from './read';

const UNSTYLED = { lost: 'Mermaid architecture diagrams have no styles; colors were dropped.' };
const PLAIN = { fill: UNSTYLED, stroke: UNSTYLED, text: UNSTYLED, strokeWidth: UNSTYLED, dash: UNSTYLED };
const NODE = mermaidNode();

/** Whether `n` is written as a junction: a `start` dot with no text. */
export const isJunction = (n: DataNode): boolean => n.outline === 'start' && rowLines(n, () => {}).every((line) => line === '');

/** A size that is kept on a junction where it is `read`, the one the reader gives every junction. */
const junctionSize = (rule: typeof NODE.width, read: number) =>
  ({ lost: rule.lost, unless: (v: number, n: DataNode) => rule.unless(v, n) || (v === read && isJunction(n)) });

export const ARCHITECTURE_COVERAGE: GraphCoverage = {
  page: {
    ...mermaidPage('architecture diagram'), name: 'kept', data: 'kept',
    direction: runsOneWay('Mermaid architecture diagrams have no direction; they read back running right.', 'right'),
  },
  node: {
    ...NODE, id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'warned', colors: 'warned',
    width: junctionSize(NODE.width, JUNCTION_SIZE), height: junctionSize(NODE.height, JUNCTION_SIZE * 2),
  },
  nodeColors: { ...MERMAID_NODE_COLORS, ...PLAIN },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: {
    ...mermaidEdge('architecture diagrams'), from: 'kept', to: 'kept', fromPort: 'kept', toPort: 'kept', routedPorts: 'kept',
    labelPlacement: { inert: 'its label is left out' },
    label: { lost: 'Mermaid architecture edges have no labels; they were dropped.', unless: (v) => v === '' },
  },
  edgeStyle: { ...MERMAID_EDGE_STYLE, stroke: UNSTYLED, label: UNSTYLED, width: UNSTYLED, dash: UNSTYLED, markerStart: 'kept', markerEnd: 'kept' },
  container: { ...MERMAID_CONTAINER, id: 'kept', label: 'kept', members: 'kept', lanes: 'kept' },
  lane: { ...MERMAID_LANE, id: 'kept', label: 'kept', members: 'kept' },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: 'kept', rows: titleAlone('architecture diagrams') },
  regionColors: { ...NO_HEADER_ROW, ...PLAIN },
};
