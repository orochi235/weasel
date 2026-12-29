/** Values for every field of a graph page and its items, for `sweepCoverage` to set one at a time on a small page. */
import {
  DEFAULT_PORTS, LABEL_PLACEMENT, outlineRegistry, type ClusterRow, type DataCluster, type DataContainer, type DataEdge, type DataLane, type DataNode,
  type DiagramRouter, type EdgeStyle, type LayoutDirection, type NodeStyle, type Row,
} from '@weasel-js/diagram';
import type { DataContainerFields } from '../graphWrite';
import { rectPath } from '@weasel-js/geom';
import type { KitMarkerKey } from '@weasel-js/paint';
import { membersOf, type Samples } from '@weasel-js/registry/testing/sweepCoverage';
import type { GraphPage, PageLayout } from '../document';

const A: DataNode = { id: 'a', lines: ['A'], at: { x: 0, y: 0 }, width: 40, height: 20 };
const B: DataNode = { id: 'b', lines: ['B'], at: { x: 100, y: 0 }, width: 40, height: 20 };
const C: DataNode = { id: 'c', lines: ['C'], at: { x: 200, y: 0 }, width: 40, height: 20 };

/** A page of three placed nodes, `a`, `b` and `c`, an edge from `a` to `b`, and `items` over them. */
export const samplePage = (items: Partial<GraphPage['data']> = {}): GraphPage =>
  ({ kind: 'graph', id: 'p', width: 400, height: 300, data: { nodes: [A, B, C], edges: [{ from: 'a', to: 'b' }], ...items } });

export const BASE_NODE: DataNode = A;
export const BASE_EDGE: DataEdge = { from: 'a', to: 'b', label: 'go' };
export const BASE_CONTAINER: DataContainer = { id: 'k', role: 'container', label: 'K', members: ['a'] };
export const BASE_LANE: DataLane = { id: 'l', label: 'L', members: ['a'] };
export const BASE_CLUSTER: DataCluster = { id: 'g', label: 'G', members: ['a'] };

const header: Row = { kind: 'header', text: 'Head' };
const LAYOUTS = membersOf<PageLayout['name']>({ layered: true, tree: true, force: true, chain: true, radial: true, grid: true });
const ROUTERS = membersOf<DiagramRouter>({ straight: true, bezier: true, orthogonal: true, avoid: true });
const DIRECTIONS = membersOf<LayoutDirection>({ down: true, up: true, left: true, right: true });
const MARKERS = membersOf<KitMarkerKey>({
  arrow: true, 'arrow-open': true, 'arrow-concave': true, 'triangle-hollow': true, diamond: true, 'diamond-hollow': true, circle: true, square: true, bar: true,
  dot: true, 'crow-one': true, 'crow-many': true, 'crow-zero-one': true, 'crow-one-many': true, 'crow-zero-many': true,
});

export const PAGE_SAMPLES: Samples<Omit<GraphPage, 'kind'>> = {
  id: { changes: ['q'] },
  name: { changes: ['Plan', 'Two\nlines'] },
  width: { changes: [500] },
  height: { changes: [350] },
  data: { changes: [{ nodes: [A], edges: [] }] },
  direction: { changes: DIRECTIONS.filter((d) => d !== 'down'), same: ['down'] },
  layout: { changes: [...LAYOUTS.filter((name) => name !== 'layered').map((name) => ({ name })), { name: 'layered', options: { nodeGap: 50 } }], same: [{ name: 'layered' }] },
  notation: { changes: ['class', 'state'], same: ['flowchart'] },
  type: { changes: ['network'] },
  embeds: {
    changes: [[{ id: 'e', box: { x: 0, y: 0, width: 10, height: 10 }, kind: 'sequence', data: { participants: [], steps: [] } as never }]], same: [[]],
  },
};

export const NODE_SAMPLES: Samples<DataNode> = {
  id: { changes: ['z'] },
  lines: { changes: [['Z'], ['A', 'B'], []] },
  rows: {
    changes: [
      [{ kind: 'label', text: 'Z' }], [header], [{ kind: 'field', label: 'k', value: 'v' }], [{ kind: 'slot', height: 10 }],
      [{ kind: 'ports', left: [{ id: 'in' }] }],
    ],
    same: [[{ kind: 'label', text: 'A' }]],
  },
  outline: { changes: [...outlineRegistry.entries().map((e) => e.key).filter((k) => k !== 'rect'), 'nobody-drew-this', rectPath(0, 0, 1, 1)], same: ['rect'] },
  ports: { changes: [[{ id: 'p', at: { u: 1, v: 0.5 } }]], same: [DEFAULT_PORTS] },
  portLabels: { changes: [{ n: 'top' }], same: [{}] },
  pinned: { changes: [true], same: [false] },
  at: { changes: [{ x: 10, y: 0 }, { x: 0, y: 10 }] },
  width: { changes: [80] },
  height: { changes: [60] },
  padding: { changes: [20, 0], same: [8] },
  gap: { changes: [10, 0], same: [4] },
  verticalAlign: { changes: ['top', 'bottom'], same: ['center'] },
  collapsed: { changes: [true], same: [false], given: { rows: [header, { kind: 'label', text: 'under' }] } },
  marks: { changes: [[{ d: 'M0 0L1 1' }]], same: [[]] },
  style: { changes: ['accent', 'muted'], same: ['default'] },
  colors: { changes: [{ fill: '#123456' }], same: [{}] },
};

export const NODE_COLOR_SAMPLES: Samples<Partial<NodeStyle>> = {
  fill: { changes: ['#123456', 'transparent', 'var(--x)'] },
  stroke: { changes: ['#123456', 'transparent'] },
  text: { changes: ['#123456'] },
  strokeWidth: { changes: [0, 5] },
  dash: { changes: [[6, 4], [2, 3], [1, 9]], same: [[]] },
  header: { changes: ['#123456'] },
  headerText: { changes: ['#123456'] },
};

const STYLES = { changes: [{ fontSize: 20 }, { fontFamily: 'Courier' }, { bold: true }, { italic: true }, { tracking: 0.1 }, { weight: 300 }], same: [{}] } as const;
const IDS = { changes: ['r'] } as const;

/** A row of each kind, and values for its fields. */
export const ROW_SAMPLES: { readonly [K in Row['kind']]: {
  base: Omit<Extract<Row, { kind: K }>, 'kind'>; samples: Samples<Omit<Extract<Row, { kind: K }>, 'kind'>>;
} } = {
  header: { base: { text: 'T' }, samples: { text: { changes: ['Z'] }, style: STYLES, id: IDS, pad: { changes: [12], same: [4] }, aside: { changes: ['more'], same: [''] } } },
  label: { base: { text: 'T' }, samples: { text: { changes: ['Z'] }, style: STYLES, id: IDS } },
  field: { base: { label: 'k', value: 'v' }, samples: { label: { changes: ['z'] }, value: { changes: ['z'] }, style: STYLES, id: IDS, room: { changes: ['wide value'], same: [''] } } },
  ports: {
    base: {}, samples: { left: { changes: [[{ id: 'in' }]], same: [[]] }, right: { changes: [[{ id: 'out', label: 'Out' }]], same: [[]] }, height: { changes: [30] } },
  },
  // A slot of no height holds nothing, so it leaves a loss to the field swept.
  slot: { base: { height: 0 }, samples: { height: { changes: [20] }, width: { changes: [20] }, id: IDS, image: { changes: [{ src: 'x.png' }] } } },
  divider: { base: {}, samples: { inset: { changes: [4] } } },
};

export const EDGE_SAMPLES: Samples<DataEdge> = {
  id: { changes: ['e1'] },
  from: { changes: ['c', 'nobody'] },
  to: { changes: ['c', 'nobody'] },
  fromPort: { changes: ['n', 'e', 'custom'] },
  toPort: { changes: ['s', 'w', 'custom'] },
  label: { changes: ['stop', 'two\nlines'] },
  endLabels: { changes: [{ from: '1' }, { to: '*' }], same: [{}, { from: '' }] },
  endLabelPlacements: { changes: [{ from: { at: 0.3, offset: 9 } }], given: { endLabels: { from: '1' } } },
  labelPlacement: {
    changes: [
      { at: 'start' }, { at: 0.2, offset: 9 }, { at: { near: { x: 1, y: 1 } } }, { at: { near: { x: 1, y: 1 }, laidOut: true }, offset: 30 },
      { at: 0.7, offset: -12, dodge: false, draggedFrom: { at: 'end', offset: 4, inset: 4 } },
      { at: 0.3, offset: 6, dodge: false, draggedFrom: { at: { near: { x: 60, y: 5 } }, offset: 9, dodge: false } },
    ],
    same: [LABEL_PLACEMENT, { ...LABEL_PLACEMENT, at: { near: { x: 1, y: 1 }, laidOut: true } }, { ...LABEL_PLACEMENT, placed: { at: 0.2, offset: 5 } }],
  },
  router: { changes: ROUTERS.filter((r) => r !== 'bezier'), same: ['bezier'] },
  waypoints: { changes: [[{ x: 50, y: 50 }]], same: [[]] },
  routed: { changes: [[{ x: 50, y: 50 }]], same: [[]] },
  routedPorts: { changes: [{ from: 'e' }] },
  style: { changes: ['accent'] },
  colors: { changes: [{ stroke: '#123456' }], same: [{}] },
};

const HEADS = [...MARKERS, ...MARKERS.slice(0, 1).map((key) => ({ key, size: 12 })), 'nobody-drew-this'];
export const EDGE_STYLE_SAMPLES: Samples<EdgeStyle> = {
  stroke: { changes: ['#123456', 'var(--x)'] },
  width: { changes: [0, 5] },
  dash: { changes: [[6, 4], [2, 3], [1, 9]], same: [[]] },
  markerStart: { changes: HEADS, same: [null] },
  markerEnd: { changes: [...HEADS.filter((m) => m !== 'arrow'), null], same: ['arrow'] },
  label: { changes: ['#123456'] },
  trim: { changes: [{ end: 0.5 }] },
};

const POOL = { role: 'pool', lanes: [BASE_LANE], members: [] } as const;
export const CONTAINER_SAMPLES: Samples<DataContainerFields> = {
  id: { changes: ['z'] },
  role: { changes: ['pool'] },
  label: { changes: ['Z'] },
  members: { changes: [['b'], ['a', 'b']] },
  lanes: { changes: [[{ id: 'l2', members: ['b'] }]], given: POOL },
  reorder: { changes: ['x', 'y'] },
  axis: { changes: ['x'], given: POOL },
  box: { changes: [{ x: 0, y: 0, width: 300, height: 200 }] },
  laidOut: { changes: [{ width: 300, height: 200 }] },
  pinned: { changes: [true], same: [false] },
  style: { changes: ['accent'] },
  colors: { changes: [{ fill: '#123456' }, { stroke: '#123456' }, { text: '#123456' }, { strokeWidth: 5 }], same: [{}] },
};

export const LANE_SAMPLES: Samples<DataLane> = {
  id: { changes: ['z'] },
  label: { changes: ['Z'] },
  size: { changes: [200] },
  laidOut: { changes: [200] },
  members: { changes: [['b']] },
  colors: { changes: [{ stroke: '#123456' }], same: [{}] },
};

export const CLUSTER_SAMPLES: Samples<DataCluster> = {
  id: { changes: ['z'] },
  members: { changes: [['b']] },
  label: { changes: ['Z'] },
  rows: { changes: [[{ kind: 'label', text: 'under' }], [{ kind: 'field', label: 'k', value: 'v' }]] satisfies ClusterRow[][], same: [[]] },
  padding: { changes: [30], same: [12] },
  reorder: { changes: ['x', 'y'] },
};
