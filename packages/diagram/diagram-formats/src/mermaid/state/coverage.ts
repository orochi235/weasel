/** What the Mermaid state diagram writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, mermaidEdge, mermaidNode, mermaidPage, plainEdges, titleAlone } from '../common/coverage';

/** The outlines a state diagram draws at a size of its own. */
const DRAWN: ReadonlySet<unknown> = new Set(['start', 'end', 'bar', 'diamond']);

export const STATE_COVERAGE: GraphCoverage = {
  page: { ...mermaidPage('state diagram'), name: 'kept', data: 'kept', direction: 'kept' },
  node: { ...mermaidNode((n) => DRAWN.has(n.outline)), id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('state diagrams'), from: 'kept', to: 'kept', label: 'kept' },
  // A note's dashed line with no head is what Mermaid draws, so the writer tells it from a transition's.
  edgeStyle: { ...plainEdges('state diagram'), dash: 'warned', markerStart: 'warned', markerEnd: 'warned' },
  container: {
    ...MERMAID_CONTAINER, id: 'kept', label: 'kept', members: 'kept', lanes: 'kept', role: 'kept', style: 'kept', colors: 'kept',
    axis: { lost: 'Mermaid lays a state\'s regions out itself; pools of columns read back as rows.', unless: (v, c) => v === 'y' || c.role !== 'pool' },
  },
  lane: {
    ...MERMAID_LANE, members: 'kept', id: { inert: 'a region has no name, and a reader names each from its state' },
    label: { lost: 'Mermaid state regions hold no labels; lane labels were dropped.' },
    colors: { lost: 'Mermaid state regions hold no colors; lane colors were dropped.', unless: (v) => Object.values(v).every((c) => c === undefined) },
  },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: 'kept', rows: titleAlone('state diagrams') },
  regionColors: { ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
};
