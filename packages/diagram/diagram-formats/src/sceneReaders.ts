/**
 * What `documentFromScene` reads off one scene node: a shape as a `DataNode`,
 * a connector as a `DataEdge`, a container or pool as a `DataContainer`, and a
 * cluster as a `DataCluster`, each in coordinates from its page's corner.
 */
import type { RectPose } from '@weasel-js/core';
import type { Point as Vec2 } from '@weasel-js/geom';
import { deepEqual } from '@weasel-js/registry';
import {
  DEFAULT_CLUSTER_INSET, DEFAULT_PORTS, EDGE_STROKE_WIDTH, LANE_STROKE_WIDTH, NODE_STROKE_WIDTH, clusterLabelIdOf, clusterRowIdOf, dataEdgeStyle, dataNodeStyle,
  dataRegionStyle, diagramContainerOf, diagramEdgeOf, keepsLaidOutSize, layoutOwnsPort, layoutOwnsRoute, poolAxisOf, sequencePartOf, sequenceRootOf, themeFont, regionTitleId,
  type BodyLayout, type ClusterRow, type DataCluster, type DataContainer, type DataEdge, type DataLane, type DataNode, type DiagramCluster, type DiagramLabel,
  type DiagramRouter, type DiagramTheme, type EdgeStyle, type FixedBody, type HeaderBand, type NodeStyle, type Row,
} from '@weasel-js/diagram';
import { ownsFamily, readMarks, rowStyleOf } from './markReaders';
import { dataOf, optional, type Paint, type ReadNode, type ReadScene } from './sceneNodes';
import { fixedRows, headerRow, slotRows, textRow, withDividers, type RowExtras } from './sceneRows';

const ROUTERS: readonly DiagramRouter[] = ['straight', 'bezier', 'orthogonal', 'avoid'];

export const traitOf = (node: ReadNode): Record<string, unknown> | null => dataOf(node).diagram ?? null;
const colorOf = (paint: Paint | undefined): string | undefined => (typeof paint?.paint?.color === 'string' ? paint.paint.color : undefined);
const same = (a: unknown, b: unknown): boolean => deepEqual(a, b, { undefinedAsAbsent: true });
const moved = (p: Vec2, by: Vec2): Vec2 => ({ x: p.x - by.x, y: p.y - by.y });

/** What a scene node is to the document, or `null` for something drawn on another's behalf. */
export function kindOf(node: ReadNode): 'shape' | 'region' | 'cluster' | 'edge' | 'sequence' | null {
  if (sequenceRootOf(node) !== null) return 'sequence';
  if (sequencePartOf(node) !== null) return null;
  if (diagramEdgeOf(node) !== null) return 'edge';
  if (diagramContainerOf(node) !== null) return 'region';
  const trait = traitOf(node);
  if (trait === null) return null;
  if ('cluster' in trait) return 'cluster';
  return 'outline' in trait ? 'shape' : null;
}

/** The fields of `actual` its owner set by hand (`own`, its `ownStyle`), or that differ from `themed`. `undefined` for none. */
function ownColors<T extends object>(actual: Partial<T>, themed: Partial<T>, own: unknown): Partial<T> | undefined {
  const owned = new Set(Array.isArray(own) ? own : []);
  const out: Partial<T> = {};
  for (const [key, value] of Object.entries(actual) as [keyof T & string, T[keyof T & string] | undefined][]) {
    const field = key === 'label' ? 'text' : key;
    if (value !== undefined && (owned.has(field) || !same(value, themed[key]))) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const textOf = (scene: ReadScene, id: string | undefined): string | undefined => {
  if (id === undefined) return undefined;
  const text = dataOf(scene.get(id as never)).text;
  return typeof text === 'string' ? text : undefined;
};

/** The perimeter ports a body was given, less its `ports` rows' own: `undefined` for the compass four, or for those a row's
 *  ports on a side leave. */
function ownPorts(ports: DataNode['ports'], fixed: FixedBody | undefined): DataNode['ports'] {
  if (ports === undefined) return undefined;
  const rows = (fixed?.rows ?? []).flatMap(({ row }) => (row.kind === 'ports' ? [row] : []));
  const taken = new Set(rows.flatMap((r) => [...(r.left ?? []), ...(r.right ?? [])].map((p) => p.id)));
  const has = (side: 'left' | 'right') => rows.some((r) => (r[side]?.length ?? 0) > 0);
  const own = ports.filter((p) => !taken.has(p.id));
  const given = DEFAULT_PORTS.filter((p) => !(p.id === 'w' && has('left')) && !(p.id === 'e' && has('right')));
  return same(own, given) ? undefined : own;
}

/** A shape: its outline, text rows, box, role, colors, and the body layout and ports it was built with. */
export function readShape(scene: ReadScene, node: ReadNode, page: Vec2, theme: DiagramTheme): DataNode {
  const trait = traitOf(node)!;
  const data = dataOf(node);
  const pose = node.pose;
  const texts = scene.childrenOf(node.id as never).map((id) => scene.get(id as never)!)
    .filter((c) => typeof dataOf(c).text === 'string' && typeof dataOf(c).bodyRow === 'number');
  const aside = texts.find((c) => dataOf(c).bodyAside === true);
  const rows = texts.filter((c) => c !== aside).sort((p, q) => (dataOf(p).bodyRow as number) - (dataOf(q).bodyRow as number));
  const band = trait.header as HeaderBand | undefined;
  const isHeader = (r: ReadNode | undefined) => band !== undefined && r !== undefined && dataOf(r).bodyRow === 0;
  const ownSize = Array.isArray(trait.ownFont) && trait.ownFont.includes('size');
  const themed = dataNodeStyle({ style: trait.style as string | undefined }, theme);
  const fill = colorOf(data.fill);
  const held = Array.isArray(trait.ownStyle) && trait.ownStyle.includes('text') && typeof trait.textColor === 'string'
    ? trait.textColor : undefined;
  const colors = ownColors<NodeStyle>({
    fill, stroke: colorOf(data.stroke), text: held ?? colorOf(dataOf(rows.find((r) => !isHeader(r))).fill),
    strokeWidth: data.stroke?.width as number | undefined, dash: data.stroke?.dash as number[] | undefined,
    header: colorOf(data.headerFill), headerText: colorOf(dataOf(rows.find(isHeader)).fill),
  }, {
    ...themed, strokeWidth: themed.strokeWidth ?? NODE_STROKE_WIDTH,
    // A header's text takes the shape's fill, as drawn, where the theme names no color of its own for it.
    headerText: themed.headerText ?? fill ?? themed.fill,
  }, trait.ownStyle);
  const body = trait.body as BodyLayout | undefined;
  const dividers = body?.dividers ?? [];
  const fixed = trait.fixed as FixedBody | undefined;
  const slots = fixed !== undefined ? fixedRows(scene, node, fixed) : slotRows(scene, node, body, texts, band !== undefined);
  const rooms = new Map((body?.rooms ?? fixed?.rooms)?.map((r) => [r.index, r.room]));
  const font = themeFont(theme);
  const extrasOf = (r: ReadNode): RowExtras => {
    const id = r.id.startsWith(`${node.id}/`) ? r.id.slice(node.id.length + 1) : '';
    return {
      ...optional('style', rowStyleOf(dataOf(r).style, font, ownSize, ownsFamily(dataOf(r)))), ...(id !== '' && !/^\d+$/.test(id) ? { id } : {}),
      ...optional('room', rooms.get(dataOf(r).bodyRow as number)),
    };
  };
  const built = rows.filter((r) => !isHeader(r)).map((r) => ({ index: dataOf(r).bodyRow as number, row: textRow(dataOf(r), extrasOf(r)) }));
  const plain = built.every(({ row }) => row.kind === 'label' && row.style === undefined && row.id === undefined);
  // A header with no title has no text child, but its band still says it is there.
  const header = band === undefined ? undefined : rows.find(isHeader);
  const hidden = Array.isArray(trait.folded) ? (trait.folded as Row[]) : null;
  const spacing = body ?? fixed;
  const marks = readMarks(scene, node, { stroke: colorOf(data.stroke), text: colors?.text ?? themed.text }, theme);
  return {
    id: node.id,
    outline: trait.outline as DataNode['outline'],
    ...(!plain || dividers.length > 0 || band !== undefined || slots.length > 0
      ? { rows: withDividers([
          ...(band !== undefined
            ? [{ index: 0, row: headerRow(dataOf(header), band, aside === undefined ? undefined : textOf(scene, aside.id), header === undefined ? {} : extrasOf(header)) }]
            : []),
          ...built,
          ...slots,
        ], dividers).concat(hidden ?? []) }
      : { lines: rows.map((r) => dataOf(r).text as string) }),
    ...(hidden !== null ? { collapsed: true } : {}),
    at: moved(pose, page),
    width: pose.width,
    height: pose.height,
    ...(typeof trait.style === 'string' ? { style: trait.style } : {}),
    ...(colors !== undefined ? { colors } : {}),
    ...(trait.pinned === true ? { pinned: true } : {}),
    ...(spacing !== undefined ? { padding: spacing.padding, gap: spacing.gap, verticalAlign: spacing.verticalAlign } : {}),
    ...optional('ports', ownPorts(trait.ports as DataNode['ports'], fixed)),
    ...(marks.length > 0 ? { marks } : {}),
  };
}

/** A label's placement, its near point and the one where it stood before a drag moved onto the page. */
function placementOf(trait: Record<string, unknown> | null, page: Vec2): DiagramLabel | undefined {
  const label = trait?.label as DiagramLabel | undefined;
  if (label === undefined) return undefined;
  return { ...ownPlacement(label, page), ...(label.draggedFrom !== undefined ? { draggedFrom: ownPlacement(label.draggedFrom, page) } : {}) };
}

/** `label`'s author-set fields, its near point moved onto the page. */
function ownPlacement(label: DiagramLabel, page: Vec2): DiagramLabel {
  const at = typeof label.at === 'object' ? { ...label.at, near: moved(label.at.near, page) } : label.at;
  return {
    at, ...(label.offset !== undefined ? { offset: label.offset } : {}), ...(label.inset !== undefined ? { inset: label.inset } : {}),
    ...(label.dodge === false ? { dodge: false } : {}),
    ...(label.run === 'last' ? { run: label.run } : {}),
    ...(label.inherited === true ? { inherited: true } : {}),
  };
}

/** The label nodes at a connector's ends. */
export interface EndLabelNodes { from?: ReadNode; to?: ReadNode }

/** The text of the labels at a connector's ends, `undefined` for none. */
function endLabelsOf(ends: EndLabelNodes | undefined): DataEdge['endLabels'] {
  const text = (n: ReadNode | undefined) => {
    const t = dataOf(n).text;
    return typeof t === 'string' && t !== '' ? t : undefined;
  };
  const out = { ...optional('from', text(ends?.from)), ...optional('to', text(ends?.to)) };
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * A connector: its ends, the ports and route its author set, those layout or
 * the avoiding router set as `routedPorts` and `routed`, its label, and its
 * colors. `page` is `null` for one whose ends sit on different pages, which
 * keeps no route.
 */
export function readEdge(
  node: ReadNode, labels: { label?: ReadNode | undefined; ends?: EndLabelNodes | undefined }, page: Vec2 | null, theme: DiagramTheme,
  labelOrigin: Vec2 | null = page,
): DataEdge {
  const { label } = labels;
  const endLabels = endLabelsOf(labels.ends);
  const trait = diagramEdgeOf(node)!;
  const [from, to] = node.dependsOn as readonly string[];
  const router = ROUTERS.find((r) => r === trait.router) ?? 'straight';
  const authored = (end: typeof trait.from) => (end.port !== undefined && !layoutOwnsPort(end) ? end.port : undefined);
  const laid = (end: typeof trait.from) => (end.port !== undefined && layoutOwnsPort(end) ? end.port : undefined);
  const points = trait.waypoints !== undefined && trait.waypoints.length > 0 ? trait.waypoints : undefined;
  const routed = points !== undefined ? (layoutOwnsRoute(trait) ? points : undefined) : trait.route;
  const stroke = dataOf(node).stroke;
  const themed = dataEdgeStyle({ style: trait.style }, theme);
  const colors = ownColors<EdgeStyle>({
    stroke: colorOf(stroke), label: (trait.ownStyle?.includes('text') ? trait.textColor : undefined) ?? colorOf(dataOf(label).fill),
    width: stroke?.width as number | undefined, dash: stroke?.dash as number[] | undefined, trim: stroke?.trim as EdgeStyle['trim'],
    markerStart: (stroke?.markerStart ?? null) as EdgeStyle['markerStart'], markerEnd: (stroke?.markerEnd ?? null) as EdgeStyle['markerEnd'],
  }, {
    ...themed, width: themed.width ?? EDGE_STROKE_WIDTH, markerStart: themed.markerStart ?? null,
    markerEnd: themed.markerEnd === undefined ? 'arrow' : themed.markerEnd,
  }, trait.ownStyle);
  const text = label === undefined ? undefined : dataOf(label).text;
  const placement = label === undefined || page === null ? undefined : placementOf(traitOf(label), page);
  const endPlacement = (n: ReadNode | undefined) => {
    if (n === undefined) return undefined;
    const trait = traitOf(n);
    const label = trait?.label as DiagramLabel | undefined;
    if (label === undefined || label.inherited === true || labelOrigin === null) return undefined;
    return placementOf(trait, labelOrigin);
  };
  const endLabelPlacements = { ...optional('from', endPlacement(labels.ends?.from)), ...optional('to', endPlacement(labels.ends?.to)) };
  const fromPort = authored(trait.from);
  const toPort = authored(trait.to);
  const laidFrom = laid(trait.from);
  const laidTo = laid(trait.to);
  const routedPorts = { ...(laidFrom !== undefined ? { from: laidFrom } : {}), ...(laidTo !== undefined ? { to: laidTo } : {}) };
  return {
    id: node.id, from: from!, to: to!, router,
    ...(fromPort !== undefined ? { fromPort } : {}),
    ...(toPort !== undefined ? { toPort } : {}),
    ...(page !== null && Object.keys(routedPorts).length > 0 ? { routedPorts } : {}),
    ...(page !== null && points !== undefined && routed === undefined ? { waypoints: points.map((p) => moved(p, page)) } : {}),
    ...(page !== null && routed !== undefined && routed.length > 0 ? { routed: routed.map((p) => moved(p, page)) } : {}),
    ...(typeof text === 'string' && text !== '' ? { label: text } : {}),
    ...(placement !== undefined ? { labelPlacement: placement } : {}),
    ...(endLabels !== undefined ? { endLabels } : {}),
    ...(Object.keys(endLabelPlacements).length > 0 ? { endLabelPlacements } : {}),
    ...(trait.style !== undefined ? { style: trait.style } : {}),
    ...(colors !== undefined ? { colors } : {}),
  };
}

/** The colors a region shows that `themed` does not give it: its box's, its outline's width, and its title's as `text`.
 *  `width` is the outline's width when the style sets none. */
function regionColors(scene: ReadScene, node: ReadNode, themed: NodeStyle, width: number): Partial<NodeStyle> | undefined {
  const data = dataOf(node);
  const title = scene.get(regionTitleId(scene, node.id) as never);
  return ownColors<NodeStyle>(
    {
      fill: colorOf(data.fill), stroke: colorOf(data.stroke), text: title === undefined ? undefined : colorOf(dataOf(title).fill),
      strokeWidth: data.stroke?.width as number | undefined,
    },
    { ...themed, strokeWidth: themed.strokeWidth ?? width }, traitOf(node)?.ownStyle,
  );
}

/** The shapes and containers directly inside a region, in the scene's order. */
function membersOf(scene: ReadScene, id: string): string[] {
  return scene.childrenOf(id as never).filter((c) => {
    const node = scene.get(c as never)!;
    const kind = kindOf(node);
    return kind === 'shape' || (kind === 'region' && diagramContainerOf(node)!.role === 'container');
  });
}

/** A container or a pool: its title, members or lanes, box (none for a fitted container), role, and colors. */
export function readRegion(scene: ReadScene, node: ReadNode, page: Vec2, theme: DiagramTheme): DataContainer {
  const trait = traitOf(node)!;
  const container = diagramContainerOf(node)!;
  const role = container.role === 'pool' ? 'pool' : 'container';
  const style = trait.style as string | undefined;
  const themed = dataRegionStyle({ role, style }, theme);
  const pose = node.pose;
  const label = optional('label', textOf(scene, regionTitleId(scene, node.id)));
  const rest = {
    ...(container.fitted === true ? {} : { box: { ...moved(pose, page), width: pose.width, height: pose.height } }),
    ...(keepsLaidOutSize(container, pose) ? { laidOut: { width: pose.width, height: pose.height } } : {}),
    ...(trait.pinned === true ? { pinned: true } : {}),
    ...optional('style', style),
    ...optional('colors', regionColors(scene, node, themed, NODE_STROKE_WIDTH)),
  };
  if (role === 'pool') {
    const axis = poolAxisOf(node);
    return { id: node.id, role, ...label, axis, lanes: lanesOf(scene, node.id, axis, theme), ...rest };
  }
  const members = membersOf(scene, node.id);
  return { id: node.id, role, ...label, ...(members.length > 0 ? { members } : {}), ...optional('reorder', container.reorder), ...rest };
}

function lanesOf(scene: ReadScene, poolId: string, axis: 'x' | 'y', theme: DiagramTheme): DataLane[] {
  const start = (p: RectPose) => (axis === 'y' ? p.y : p.x);
  const lanes = scene.childrenOf(poolId as never).map((id) => scene.get(id as never)!)
    .filter((n) => diagramContainerOf(n)?.role === 'lane')
    .sort((p, q) => start(p.pose) - start(q.pose));
  return lanes.map((lane, i) => {
    const pose = lane.pose;
    const members = membersOf(scene, lane.id);
    const size = axis === 'y' ? pose.height : pose.width;
    return {
      id: lane.id,
      ...optional('label', textOf(scene, regionTitleId(scene, lane.id))),
      size,
      ...(keepsLaidOutSize(diagramContainerOf(lane)!, pose) ? { laidOut: size } : {}),
      ...(members.length > 0 ? { members } : {}),
      // A lane's outline is always LANE_STROKE_WIDTH wide, whatever its style says.
      ...optional('colors', regionColors(scene, lane, { ...dataRegionStyle({ role: 'lane' }, theme, i), strokeWidth: LANE_STROKE_WIDTH }, LANE_STROKE_WIDTH)),
    };
  });
}

/** A cluster: the shapes and clusters it is drawn around, its label and the rows under it, and its padding. */
export function readCluster(scene: ReadScene, node: ReadNode, theme: DiagramTheme): DataCluster {
  const cluster = traitOf(node)!.cluster as DiagramCluster;
  const padding = typeof cluster.inset === 'object' ? cluster.inset.left : cluster.inset;
  const font = themeFont(theme);
  const rows: ClusterRow[] = [];
  for (let i = 0; ; i++) {
    const row = scene.get(clusterRowIdOf(node.id, i) as never);
    if (row === undefined || typeof dataOf(row).text !== 'string') break;
    // A heading is set a size under the diagram's, bold or not as its row says.
    rows.push(textRow(dataOf(row), { ...optional('style', rowStyleOf(dataOf(row).style, { ...font, fontSize: Math.max(1, font.fontSize - 1) }, false, ownsFamily(dataOf(row)))) }) as ClusterRow);
  }
  const members = (Array.isArray(node.dependsOn) ? node.dependsOn : []).filter((id) => {
    const member = scene.get(id as never);
    return member !== undefined && kindOf(member) !== null && kindOf(member) !== 'edge';
  });
  return {
    id: node.id, members,
    ...optional('label', textOf(scene, clusterLabelIdOf(node.id))),
    ...(rows.length > 0 ? { rows } : {}),
    ...(padding !== undefined && padding !== DEFAULT_CLUSTER_INSET ? { padding } : {}),
    ...optional('reorder', cluster.reorder),
  };
}
