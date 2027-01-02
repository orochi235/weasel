/** What the Mermaid kanban writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { GONE, MERMAID_CONTAINER, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, NO_BOXES, WRITTEN_OPEN, mermaidNode, mermaidPage, oneOutline, runsOneWay } from '../common/coverage';
import { CARD_WIDTH } from './read';

const UNCOLORED = { lost: 'Mermaid kanban boards hold no colors; they were dropped.' };
const PLAIN = { fill: UNCOLORED, stroke: UNCOLORED, text: UNCOLORED, strokeWidth: UNCOLORED, dash: UNCOLORED };

export const KANBAN_COVERAGE: GraphCoverage = {
  page: { ...mermaidPage('kanban board'), name: 'kept', data: 'kept', direction: runsOneWay('Mermaid kanban boards have no direction; it was dropped.', 'down') },
  node: {
    ...mermaidNode((n) => n.width === CARD_WIDTH && n.height === undefined), id: 'kept', lines: 'kept', rows: 'kept', outline: oneOutline('card'), collapsed: WRITTEN_OPEN, style: 'warned', colors: 'warned',
  },
  nodeColors: { ...MERMAID_NODE_COLORS, ...PLAIN },
  rows: {
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    header: { text: GONE, style: GONE, id: GONE, pad: GONE, aside: GONE },
    ports: { left: GONE, right: GONE, height: GONE },
    slot: { height: GONE, width: GONE, id: GONE, image: GONE },
    divider: { inset: GONE },
  },
  edge: {
    id: GONE, from: GONE, to: GONE, fromPort: GONE, toPort: GONE, label: GONE, endLabels: GONE, endLabelPlacements: GONE, labelPlacement: GONE, router: GONE, waypoints: GONE,
    routed: GONE, routedPorts: GONE, style: GONE, colors: GONE,
  },
  edgeStyle: { stroke: GONE, width: GONE, dash: GONE, markerStart: GONE, markerEnd: GONE, label: GONE, trim: GONE },
  // The first pool is the board; the writer warns of every other container, and of a title or an axis of the board's own.
  container: {
    ...MERMAID_CONTAINER, role: 'kept', lanes: 'kept', label: 'warned', axis: 'warned',
    id: { inert: 'a board has no name, and a reader gives it one' }, members: { inert: 'a pool holds what its lanes do' },
  },
  lane: { ...MERMAID_LANE, id: 'kept', label: 'kept', members: 'kept' },
  cluster: NO_BOXES.cluster,
  regionColors: { ...NO_HEADER_ROW, ...PLAIN },
};
