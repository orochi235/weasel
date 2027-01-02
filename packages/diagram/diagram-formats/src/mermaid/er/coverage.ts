/** What the Mermaid ER diagram writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { MERMAID_NODE_COLORS, MERMAID_ROWS, NO_BOXES, WRITTEN_OPEN, mermaidEdge, mermaidNode, mermaidPage, oneOutline, plainEdges } from '../common/coverage';

export const ER_COVERAGE: GraphCoverage = {
  ...NO_BOXES,
  page: { ...mermaidPage('ER diagram'), name: 'kept', data: 'kept', direction: 'kept' },
  node: { ...mermaidNode(), id: 'kept', lines: 'kept', rows: 'kept', outline: oneOutline('entity'), collapsed: WRITTEN_OPEN, style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('ER diagrams'), from: 'kept', to: 'kept', label: 'kept' },
  edgeStyle: { ...plainEdges('ER diagram'), dash: 'kept', markerStart: 'kept', markerEnd: 'kept' },
};
