/** What the Mermaid block diagram writer does with every field of a page, its items, and their styles. */
import type { GraphCoverage } from '../../graphWrite';
import type { PageLayout } from '../../document';
import { NO_HEADER_ROW } from '../../textGraphCoverage';
import { MERMAID_CLUSTER, MERMAID_CONTAINER, MERMAID_EDGE_STYLE, MERMAID_LANE, MERMAID_NODE_COLORS, MERMAID_ROWS, mermaidEdge, mermaidNode, mermaidPage, runsOneWay } from '../common/coverage';
import { BLOCK_GAPS } from './read';

const UNTITLED = { lost: 'Mermaid block groups have no titles; container titles were dropped.' };
const UNCOLORED = { lost: 'Mermaid block diagram links have no styles; their colors were dropped.' };

/** Whether `layout` is a grid as a block diagram lays one out: its own gaps, and nothing set but where the cells go. */
function isBlockGrid(layout: PageLayout): boolean {
  if (layout.name !== 'grid') return false;
  const { nodeGap = BLOCK_GAPS.nodeGap, rankGap = BLOCK_GAPS.rankGap, ...rest } = layout.options ?? {};
  return nodeGap === BLOCK_GAPS.nodeGap && rankGap === BLOCK_GAPS.rankGap && Object.keys(rest).every((k) => k === 'grid');
}

/** Whether `layout` says where the cells of its grid go, which the diagram spells out. */
const setsCells = (layout: PageLayout): boolean => Object.keys(layout.options?.grid ?? {}).length > 0;

export const BLOCK_COVERAGE: GraphCoverage = {
  page: {
    ...mermaidPage('block diagram', (v) => isBlockGrid(v) && !setsCells(v), (v) => isBlockGrid(v) && setsCells(v)), name: 'kept', data: 'kept',
    direction: runsOneWay('Mermaid block diagrams have no direction; they read back as a grid.', 'down'),
  },
  node: { ...mermaidNode(), id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', collapsed: 'kept', style: 'kept', colors: 'kept' },
  nodeColors: { ...MERMAID_NODE_COLORS, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...MERMAID_ROWS.header, text: 'kept', aside: 'kept' },
    label: { ...MERMAID_ROWS.label, text: 'kept' },
    field: { ...MERMAID_ROWS.field, label: 'kept', value: 'kept' },
    ports: MERMAID_ROWS.ports, slot: MERMAID_ROWS.slot, divider: MERMAID_ROWS.divider,
  },
  edge: { ...mermaidEdge('block diagrams'), from: 'kept', to: 'kept', label: 'kept' },
  edgeStyle: { ...MERMAID_EDGE_STYLE, stroke: UNCOLORED, label: UNCOLORED, width: 'kept', dash: 'kept', markerStart: 'kept', markerEnd: 'kept' },
  container: { ...MERMAID_CONTAINER, id: 'kept', label: UNTITLED, members: 'kept', lanes: 'kept', style: 'kept', colors: 'kept' },
  lane: { ...MERMAID_LANE, id: 'kept', label: UNTITLED, members: 'kept', colors: 'kept' },
  cluster: { ...MERMAID_CLUSTER, id: 'kept', members: 'kept', label: UNTITLED, rows: { lost: UNTITLED.lost, unless: (v) => v.length === 0 } },
  regionColors: { ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
};
