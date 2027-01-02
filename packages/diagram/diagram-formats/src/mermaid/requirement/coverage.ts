/** What the Mermaid requirement diagram writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { GONE, MERMAID_NODE_COLORS, MERMAID_ROWS, NO_BOXES, WRITTEN_OPEN, mermaidEdge, mermaidNode, mermaidPage, oneOutline, plainEdges } from '../common/coverage';

export const REQUIREMENT_COVERAGE: GraphCoverage = {
  ...NO_BOXES,
  page: { ...mermaidPage('requirement diagram'), name: 'kept', data: 'kept', direction: 'kept' },
  node: {
    ...mermaidNode(), lines: 'kept', rows: 'kept', outline: oneOutline('requirement'), collapsed: WRITTEN_OPEN, style: 'kept', colors: 'kept',
    id: { inert: 'a requirement is named by its text, which a reader takes as its id' },
  },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    header: { text: GONE, style: GONE, id: GONE, pad: GONE, aside: GONE },
    ports: { left: GONE, right: GONE, height: GONE },
    slot: { height: GONE, width: GONE, id: GONE, image: GONE },
    divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('requirement diagrams'), from: 'kept', to: 'kept', label: 'kept' },
  // Every relationship is drawn dashed with an arrow, so the writer warns of one drawn any other way.
  edgeStyle: { ...plainEdges('requirement diagram'), dash: 'warned', markerStart: 'warned', markerEnd: 'warned' },
};
