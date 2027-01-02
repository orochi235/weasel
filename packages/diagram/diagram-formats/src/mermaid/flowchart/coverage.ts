/** What the Mermaid flowchart writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { FLOWCHART_NOTATION } from '@weasel-js/diagram';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_EDGE_STYLE, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, mermaidEdge, mermaidNode, mermaidPage } from '../common/coverage';

export const FLOWCHART_COVERAGE: GraphCoverage = {
  page: {
    ...mermaidPage('flowchart'), name: 'kept', data: 'kept', direction: 'kept',
    notation: { lost: (v) => `Mermaid has no ${v} diagram; the page was written as a flowchart.`, unless: (v) => v === FLOWCHART_NOTATION },
  },
  node: { ...mermaidNode(), id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('flowcharts'), id: 'kept', from: 'kept', to: 'kept', label: 'kept', style: 'kept', colors: 'kept' },
  edgeStyle: { ...MERMAID_EDGE_STYLE, stroke: 'kept', width: 'kept', dash: 'kept', markerStart: 'kept', markerEnd: 'kept', label: 'kept' },
  // A pool is written in the colors its role gives it.
  container: { ...MERMAID_CONTAINER, role: 'warned', id: 'kept', label: 'kept', members: 'kept', lanes: 'kept', style: 'kept', colors: 'kept' },
  lane: { ...MERMAID_LANE, id: 'kept', label: 'kept', members: 'kept', colors: 'kept' },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: 'kept', rows: 'kept' },
  regionColors: { ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
};
