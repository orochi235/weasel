/** What the Mermaid class diagram writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, WRITTEN_OPEN, mermaidEdge, mermaidNode, mermaidPage, oneOutline, plainEdges } from '../common/coverage';

/** What a note or a namespace set in colors loses. */
export const UNSTYLED = { lost: 'Mermaid class diagrams style only classes; note and namespace colors were dropped.' };

export const CLASS_COVERAGE: GraphCoverage = {
  page: { ...mermaidPage('class diagram'), name: 'kept', data: 'kept', direction: 'kept' },
  node: { ...mermaidNode(), id: 'kept', lines: 'kept', rows: 'kept', outline: oneOutline('class', 'note'), collapsed: WRITTEN_OPEN, style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('class diagrams'), from: 'kept', to: 'kept', label: 'kept', endLabels: 'kept' },
  edgeStyle: { ...plainEdges('class diagram'), dash: 'kept', markerStart: 'kept', markerEnd: 'kept' },
  // A namespace is titled by its id, so the writer warns of a title that is another.
  container: { ...MERMAID_CONTAINER, id: 'kept', label: 'warned', members: 'kept', lanes: 'kept' },
  lane: { ...MERMAID_LANE, id: 'kept', label: 'warned', members: 'kept' },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: 'warned', rows: { lost: 'Mermaid names a namespace by its id; container titles were dropped.', unless: (v) => v.length === 0 } },
  regionColors: { ...NO_HEADER_ROW, fill: UNSTYLED, stroke: UNSTYLED, text: UNSTYLED, strokeWidth: UNSTYLED, dash: UNSTYLED },
};
