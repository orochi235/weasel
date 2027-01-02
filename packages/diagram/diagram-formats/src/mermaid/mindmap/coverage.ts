/** What the Mermaid mind map writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { MERMAID_EDGE_STYLE, MERMAID_NODE_COLORS, MERMAID_ROWS, NO_BOXES, mermaidEdge, mermaidNode, mermaidPage, runsOneWay, sameLayout } from '../common/coverage';
import { MINDMAP_LAYOUT } from './read';

const UNCOLORED = { lost: 'Mermaid mind maps hold no colors; they were dropped.' };
const UNLABELED = { lost: 'Mermaid mind maps have no connector labels; they were dropped.' };
export const BRANCHES = { lost: 'Mermaid draws a mind map\'s branches its own way; connectors\' widths, dashes and ends were dropped.' };
const EDGE = mermaidEdge('mind maps');

export const MINDMAP_COVERAGE: GraphCoverage = {
  ...NO_BOXES,
  page: {
    ...mermaidPage('mind map', sameLayout(MINDMAP_LAYOUT)), name: 'kept', data: 'kept',
    direction: runsOneWay('Mermaid mind maps have no direction; they read back spread around their root.', 'down'),
  },
  node: { ...mermaidNode(), id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'warned', colors: 'warned' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: UNCOLORED, stroke: UNCOLORED, text: UNCOLORED, strokeWidth: UNCOLORED, dash: UNCOLORED },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...EDGE, from: 'kept', to: 'kept', label: { ...UNLABELED, unless: (v) => v === '' }, labelPlacement: { inert: 'its label is left out' }, endLabels: { ...UNLABELED, unless: EDGE.endLabels.unless } },
  // A branch has no head, so the writer warns of a connector drawn with one.
  edgeStyle: { ...MERMAID_EDGE_STYLE, stroke: UNCOLORED, label: UNCOLORED, width: BRANCHES, dash: BRANCHES, markerStart: 'warned', markerEnd: 'warned' },
};
