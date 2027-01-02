/** What the draw-style XML writer does with every field of a page, its items, and their styles. `coverage.test.ts` holds
 *  it to this. */
import { DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, DEFAULT_CLUSTER_INSET, FLOWCHART_NOTATION, HEADER_PAD } from '@weasel-js/diagram';
import type { GraphCoverage } from '../graphWrite';
import {
  NO_HEADER_ROW, textGraphCluster, textGraphContainer, textGraphEdge, textGraphEdgeStyle, textGraphNode, textGraphNodeColors, textGraphPage, textGraphRows,
} from '../textGraphCoverage';

const FORMAT = 'Draw-style XML';
const PORTS = 'Ports of a shape\'s own, and port labels, were left out; connectors meeting them were written meeting the shape where the port sat.';
const SPACING = 'A shape\'s padding, the gaps between its rows, and the heights of its header and port rows were left out.';
const SHAPES = { lost: 'Port rows and slots inside shapes were left out.' };
const ROWS = textGraphRows(FORMAT);
const NODE = textGraphNode(FORMAT);
const PAGE = textGraphPage(FORMAT);

/** The draw-style XML writer's tables. */
export const DRAW_COVERAGE: GraphCoverage = {
  page: {
    ...PAGE, id: 'kept', name: 'kept', width: 'kept', height: 'kept', data: 'kept', direction: 'kept',
    embeds: { lost: 'Charts and sequences drawn among a page\'s shapes were left out: a page\'s cells cannot hold them.', unless: PAGE.embeds.unless },
    notation: { lost: (v) => `${FORMAT} names no kind of diagram; the page's, ${v}, was dropped.`, unless: (v) => v === FLOWCHART_NOTATION },
  },
  node: {
    ...NODE, id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', at: 'kept', width: 'kept', height: 'kept', verticalAlign: 'kept', collapsed: 'kept',
    style: 'kept', colors: 'kept',
    marks: { lost: 'Marks drawn over shapes were left out.', unless: NODE.marks.unless },
    ports: { lost: PORTS, unless: NODE.ports.unless }, portLabels: { lost: PORTS, unless: NODE.portLabels.unless },
    padding: { lost: SPACING, unless: (v) => v === DEFAULT_BODY_PADDING }, gap: { lost: SPACING, unless: (v) => v === DEFAULT_BODY_GAP },
  },
  nodeColors: { ...textGraphNodeColors(FORMAT), fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: 'kept' },
  rows: {
    header: { ...ROWS.header, text: 'kept', aside: 'kept', style: 'kept', pad: { lost: SPACING, unless: (v) => v === HEADER_PAD } },
    label: { ...ROWS.label, text: 'kept', style: 'kept' },
    field: { ...ROWS.field, label: 'kept', value: 'kept', style: 'kept', room: { inert: 'widens a shape, which is written at the width that gives it' } },
    ports: { left: { ...SHAPES, unless: ROWS.ports.left.unless }, right: { ...SHAPES, unless: ROWS.ports.right.unless }, height: { lost: SPACING } },
    slot: { ...ROWS.slot, height: { ...SHAPES, unless: ROWS.slot.height.unless }, width: SHAPES, image: SHAPES },
    divider: ROWS.divider,
  },
  edge: {
    id: 'kept', from: 'kept', to: 'kept', fromPort: 'kept', toPort: 'kept', label: 'kept', endLabels: 'kept', labelPlacement: 'kept', router: 'kept',
    endLabelPlacements: textGraphEdge(FORMAT).endLabelPlacements,
    waypoints: 'kept', routed: 'kept', routedPorts: 'kept', style: 'kept', colors: 'kept',
  },
  edgeStyle: {
    ...textGraphEdgeStyle(FORMAT), stroke: 'kept', width: 'kept', dash: 'kept', markerStart: 'kept', markerEnd: 'kept', label: 'kept',
    trim: { lost: 'Trims on connectors were left out; they were written whole.' },
  },
  container: {
    ...textGraphContainer(FORMAT), id: 'kept', role: 'kept', label: 'kept', members: 'kept', lanes: 'kept', axis: 'kept', box: 'kept', style: 'kept', colors: 'kept',
  },
  lane: { id: 'kept', label: 'kept', size: 'kept', members: 'kept', colors: 'kept', laidOut: { inert: 'says whose size it is' } },
  cluster: {
    ...textGraphCluster(FORMAT), id: 'kept', members: 'kept', label: 'kept', rows: 'kept',
    padding: { lost: 'Groups fit what they hold; the padding around it was left out.', unless: (v) => v === DEFAULT_CLUSTER_INSET },
  },
  // A lane's outline is one width whatever its colors say, and no region's is dashed.
  regionColors: {
    ...NO_HEADER_ROW, fill: 'kept', stroke: 'kept', text: 'kept', strokeWidth: 'kept', dash: { inert: 'a diagram draws no container dashed' },
  },
};
