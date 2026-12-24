/** What the Mermaid C4 writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { rowLines } from '../../rowLines';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_EDGE_STYLE, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, mermaidEdge, mermaidNode, mermaidPage, runsOneWay, titleAlone } from '../common/coverage';
import { ELEMENT_WIDTH, elementParts, isElementFace, roleOf } from './kinds';

const BORDER = { lost: 'Mermaid C4 elements and boundaries have no border width or dash; they were dropped.' };

export const C4_COVERAGE: GraphCoverage = {
  page: {
    ...mermaidPage('C4 diagram'), name: 'kept', data: 'kept', notation: 'kept',
    direction: runsOneWay('Mermaid C4 diagrams have no direction; they read back running down.', 'down'),
  },
  node: { ...mermaidNode((n) => n.width === ELEMENT_WIDTH && n.height === undefined), id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: BORDER, dash: BORDER },
  plainRole: (n) => roleOf(elementParts(rowLines(n, () => {}), n.outline, n.style, () => {}).kind),
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    // The faces an element's kind, name, and technology are drawn in are its own.
    label: { ...MERMAID_ROWS.label, text: 'kept', style: { lost: MERMAID_ROWS.label.style.lost, unless: (v) => MERMAID_ROWS.label.style.unless(v) || isElementFace(v) } },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('C4 diagrams'), from: 'kept', to: 'kept', label: 'kept', fromPort: 'kept', toPort: 'kept', style: 'kept', colors: 'kept' },
  edgeStyle: {
    ...MERMAID_EDGE_STYLE, stroke: 'kept', label: 'kept', markerStart: 'kept', markerEnd: 'kept',
    width: { lost: 'Mermaid C4 diagram connectors hold no widths; they were dropped.' },
    dash: { lost: 'Mermaid C4 diagram connectors hold no dashes; they were dropped.', unless: (v) => v.length === 0 },
  },
  container: { ...MERMAID_CONTAINER, id: 'kept', label: 'kept', members: 'kept', lanes: 'kept', style: 'kept', colors: 'kept' },
  lane: { ...MERMAID_LANE, id: 'kept', label: 'kept', members: 'kept', colors: 'kept' },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: 'kept', rows: titleAlone('C4 diagrams') },
  regionColors: { ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: BORDER, dash: BORDER },
};
