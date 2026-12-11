/**
 * What `documentFromScene` reads off one scene node: a shape as a `DataNode`,
 * a connector as a `DataEdge`, a container or pool as a `DataContainer`, and a
 * cluster as a `DataCluster`, each in coordinates from its page's corner.
 */
import type { RectPose } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { deepEqual } from '@weasel-js/registry';
import {
  DEFAULT_PORTS, EDGE_STROKE_WIDTH, HEADER_PAD, clusterLabelIdOf, LANE_STROKE_WIDTH, NODE_STROKE_WIDTH, dataEdgeStyle, dataNodeStyle, dataRegionStyle, diagramContainerOf, diagramEdgeOf, layoutOwnsPort,
  layoutOwnsRoute, poolAxisOf, sequencePartOf, sequenceRootOf, titleIdOf, type DataContainer, type DataEdge, type DataCluster, type DataLane, type DataNode, type DiagramLabel,
  type DiagramRouter, type DiagramTheme, type EdgeStyle, type NodeStyle, type BodyDivider, type BodyLayout, type HeaderBand, type Row,
} from '@weasel-js/diagram';
import { readMarks } from './markReaders';

/** A scene node as the readers see it. The formats are 2D documents, so its pose is a rect. */
export interface ReadNode {
  id: string;
  parent: string | null;
  pose: RectPose;
  data: unknown;
  dependsOn?: readonly string[] | 'children';
}

/** A scene as the readers see it. */
export interface ReadScene {
  get(id: never): ReadNode | undefined;
  childrenOf(id: never): readonly string[];
  roots: readonly string[];
}

type Paint = { paint?: { color?: unknown }; width?: unknown; dash?: unknown; trim?: unknown; markerStart?: unknown; markerEnd?: unknown };
type Data = {
  diagram?: Record<string, unknown>; image?: unknown; fill?: Paint; stroke?: Paint; headerFill?: Paint; text?: unknown; bodyRow?: unknown; bodyField?: unknown; bodyAside?: unknown; style?: { fontSize?: unknown };
};

const ROUTERS: readonly DiagramRouter[] = ['straight', 'bezier', 'orthogonal', 'avoid'];

const dataOf = (node: ReadNode | undefined): Data => ((node?.data ?? {}) as Data);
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

const textOf = (scene: ReadScene, id: string): string | undefined => {
  const text = dataOf(scene.get(id as never)).text;
  return typeof text === 'string' ? text : undefined;
};

/** Text rows and divider rows, each at its place. */
function withDividers(text: readonly { index: number; row: Row }[], dividers: readonly BodyDivider[]): Row[] {
  const all = [...text, ...dividers.map((d) => ({ index: d.index, row: (d.inset === undefined ? { kind: 'divider' } : { kind: 'divider', inset: d.inset }) as Row }))];
  return all.sort((a, b) => a.index - b.index).map((e) => e.row);
}

type SlotRow = Extract<Row, { kind: 'slot' }>;

/**
 * The slot rows of a body: each a child drawing an image or a framed slot, and where `body` records its rows' heights,
 * each row no text, header or divider fills. A slot child carries no row number, so it takes the first free place that
 * lies between the text rows above and below it, one of its height first. Its height is the recorded one, else its own;
 * its `width` is kept when it is narrower than the text rows.
 */
function slotRows(
  scene: ReadScene, node: ReadNode, body: BodyLayout | undefined, texts: readonly ReadNode[], header: boolean,
): { index: number; row: Row }[] {
  const heights = body?.heights;
  const located = texts.filter((t) => dataOf(t).bodyAside !== true).map((t) => ({ index: dataOf(t).bodyRow as number, y: t.pose.y }));
  const taken = new Set([...located.map((t) => t.index), ...(body?.dividers ?? []).map((d) => d.index), ...(header ? [0] : [])]);
  const rows = new Map<number, SlotRow>();
  heights?.forEach((height, i) => { if (!taken.has(i)) rows.set(i, { kind: 'slot', height }); });
  const textWidth = texts.find((t) => dataOf(t).bodyAside !== true)?.pose.width;
  const prefix = `${node.id}/`;
  const children = scene.childrenOf(node.id as never).map((id) => scene.get(id as never)!)
    // A slot draws an image, or for one with an id, a frame mark; a node's own marks are named `<id>/mark:<i>`.
    .filter((c) => typeof dataOf(c).text !== 'string' && !c.id.startsWith(`${prefix}mark:`)
      && (dataOf(c).image !== undefined || dataOf(c).diagram?.mark !== undefined))
    .sort((p, q) => p.pose.y - q.pose.y);
  const last = Math.max(-1, ...taken, ...(heights ?? []).map((_, i) => i));
  let next = 0;
  for (const child of children) {
    const fits = (i: number) => !taken.has(i) && located.every((t) => (t.index < i ? t.y < child.pose.y : t.y > child.pose.y));
    const open: number[] = [];
    for (let i = next; i <= last + children.length; i++) {
      if (heights !== undefined && i >= heights.length) break;
      if (fits(i)) open.push(i);
    }
    const at = open.find((i) => heights === undefined || Math.abs(heights[i]! - child.pose.height) < 0.5) ?? open[0];
    if (at === undefined) continue;
    next = at + 1;
    taken.add(at);
    const image = dataOf(child).image as SlotRow['image'] | undefined;
    const rowId = child.id.startsWith(prefix) ? child.id.slice(prefix.length) : '';
    rows.set(at, {
      kind: 'slot', height: heights?.[at] ?? child.pose.height,
      ...(textWidth !== undefined && child.pose.width < textWidth - 0.5 ? { width: child.pose.width } : {}),
      ...(rowId !== '' && !/^\d+$/.test(rowId) ? { id: rowId } : {}),
      ...(image !== undefined ? { image: { src: image.src, ...(image.opacity !== undefined ? { opacity: image.opacity } : {}) } } : {}),
    });
  }
  return [...rows].map(([index, row]) => ({ index, row }));
}

/** A text row as built: a `field` while its text still starts with its label, else a `label`. */
function textRow(data: Data, ownSize: boolean): Row {
  const text = data.text as string;
  const style = ownSize ? { style: { fontSize: data.style?.fontSize as number } } : {};
  const prefix = typeof data.bodyField === 'string' ? `${data.bodyField}: ` : null;
  return prefix !== null && text.startsWith(prefix)
    ? { kind: 'field', label: data.bodyField as string, value: text.slice(prefix.length), ...style }
    : { kind: 'label', text, ...style };
}

/** A header row as built: its title, its `aside`, and the pad its band records either side of its text. */
function headerRow(data: Data, band: HeaderBand, aside: string | undefined, ownSize: boolean): Row {
  const pad = (band.height - band.text.height) / 2;
  return {
    kind: 'header', text: typeof data.text === 'string' ? data.text : '', ...(pad !== HEADER_PAD ? { pad } : {}), ...(aside !== undefined ? { aside } : {}),
    ...(ownSize ? { style: { fontSize: data.style?.fontSize as number } } : {}),
  };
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
  const colors = ownColors<NodeStyle>({
    fill, stroke: colorOf(data.stroke), text: colorOf(dataOf(rows.find((r) => !isHeader(r))).fill),
    strokeWidth: data.stroke?.width as number | undefined, dash: data.stroke?.dash as number[] | undefined,
    header: colorOf(data.headerFill), headerText: colorOf(dataOf(rows.find(isHeader)).fill),
  }, {
    ...themed, strokeWidth: themed.strokeWidth ?? NODE_STROKE_WIDTH,
    // A header's text takes the shape's fill, as drawn, where the theme names no color of its own for it.
    headerText: themed.headerText ?? fill ?? themed.fill,
  }, trait.ownStyle);
  const body = trait.body as BodyLayout | undefined;
  const dividers = body?.dividers ?? [];
  const fields = rows.some((r) => typeof dataOf(r).bodyField === 'string');
  const slots = slotRows(scene, node, body, texts, band !== undefined);
  // A header with no title has no text child, but its band still says it is there.
  const header = band === undefined ? undefined : rows.find(isHeader);
  const hidden = Array.isArray(trait.folded) ? (trait.folded as Row[]) : null;
  const marks = readMarks(scene, node, { stroke: colorOf(data.stroke), text: colors?.text ?? themed.text }, theme);
  return {
    id: node.id,
    outline: trait.outline as DataNode['outline'],
    ...(ownSize || fields || dividers.length > 0 || band !== undefined || slots.length > 0
      ? { rows: withDividers([
          ...(band !== undefined
            ? [{ index: 0, row: headerRow(dataOf(header), band, aside === undefined ? undefined : textOf(scene, aside.id), ownSize && header !== undefined) }]
            : []),
          ...rows.filter((r) => r !== header).map((r) => ({ index: dataOf(r).bodyRow as number, row: textRow(dataOf(r), ownSize) })),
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
    ...(body !== undefined ? { padding: body.padding, gap: body.gap, verticalAlign: body.verticalAlign } : {}),
    ...(trait.ports !== undefined && !same(trait.ports, DEFAULT_PORTS) ? { ports: trait.ports as DataNode['ports'] } : {}),
    ...(marks.length > 0 ? { marks } : {}),
  };
}

/** A label's placement, its near point moved onto the page. */
function placementOf(trait: Record<string, unknown> | null, page: Vec2): DiagramLabel | undefined {
  const label = trait?.label as DiagramLabel | undefined;
  if (label === undefined) return undefined;
  const at = typeof label.at === 'object' ? { near: moved(label.at.near, page) } : label.at;
  return {
    at, ...(label.offset !== undefined ? { offset: label.offset } : {}), ...(label.inset !== undefined ? { inset: label.inset } : {}),
    ...(label.dodge === false ? { dodge: false } : {}),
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
    stroke: colorOf(stroke), label: label === undefined ? undefined : colorOf(dataOf(label).fill),
    width: stroke?.width as number | undefined, dash: stroke?.dash as number[] | undefined, trim: stroke?.trim as EdgeStyle['trim'],
    markerStart: (stroke?.markerStart ?? null) as EdgeStyle['markerStart'], markerEnd: (stroke?.markerEnd ?? null) as EdgeStyle['markerEnd'],
  }, {
    ...themed, width: themed.width ?? EDGE_STROKE_WIDTH, markerStart: themed.markerStart ?? null,
    markerEnd: themed.markerEnd === undefined ? 'arrow' : themed.markerEnd,
  }, trait.ownStyle);
  const text = label === undefined ? undefined : dataOf(label).text;
  const placement = label === undefined || page === null ? undefined : placementOf(traitOf(label), page);
  const fromPort = authored(trait.from);
  const toPort = authored(trait.to);
  const routedPorts = { ...(laid(trait.from) ? { from: laid(trait.from) } : {}), ...(laid(trait.to) ? { to: laid(trait.to) } : {}) };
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
    ...(trait.style !== undefined ? { style: trait.style } : {}),
    ...(colors !== undefined ? { colors } : {}),
  };
}

/** The colors a region shows that `themed` does not give it: its box's, its outline's width, and its title's as `text`.
 *  `width` is the outline's width when the style sets none. */
function regionColors(scene: ReadScene, node: ReadNode, themed: NodeStyle, width: number): Partial<NodeStyle> | undefined {
  const data = dataOf(node);
  const title = scene.get(titleIdOf(node.id) as never);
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

const optional = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } =>
  (value === undefined ? {} : { [key]: value }) as { [P in K]?: V };

/** A container or a pool: its title, members or lanes, box (none for a fitted container), role, and colors. */
export function readRegion(scene: ReadScene, node: ReadNode, page: Vec2, theme: DiagramTheme): DataContainer {
  const trait = traitOf(node)!;
  const container = diagramContainerOf(node)!;
  const role = container.role === 'pool' ? 'pool' : 'container';
  const style = trait.style as string | undefined;
  const themed = dataRegionStyle({ role, style }, theme);
  const pose = node.pose;
  const members = role === 'container' ? membersOf(scene, node.id) : [];
  const axis = poolAxisOf(node);
  return {
    id: node.id,
    role,
    ...optional('label', textOf(scene, titleIdOf(node.id))),
    ...(members.length > 0 ? { members } : {}),
    ...(role === 'container' ? optional('reorder', container.reorder) : {}),
    ...(role === 'pool' ? { axis, lanes: lanesOf(scene, node.id, axis, theme) } : {}),
    ...(container.fitted === true ? {} : { box: { ...moved(pose, page), width: pose.width, height: pose.height } }),
    ...(trait.pinned === true ? { pinned: true } : {}),
    ...optional('style', style),
    ...optional('colors', regionColors(scene, node, themed, NODE_STROKE_WIDTH)),
  };
}

function lanesOf(scene: ReadScene, poolId: string, axis: 'x' | 'y', theme: DiagramTheme): DataLane[] {
  const start = (p: RectPose) => (axis === 'y' ? p.y : p.x);
  const lanes = scene.childrenOf(poolId as never).map((id) => scene.get(id as never)!)
    .filter((n) => diagramContainerOf(n)?.role === 'lane')
    .sort((p, q) => start(p.pose) - start(q.pose));
  return lanes.map((lane, i) => {
    const pose = lane.pose;
    const members = membersOf(scene, lane.id);
    return {
      id: lane.id,
      ...optional('label', textOf(scene, titleIdOf(lane.id))),
      size: axis === 'y' ? pose.height : pose.width,
      ...(members.length > 0 ? { members } : {}),
      // A lane's outline is always LANE_STROKE_WIDTH wide, whatever its style says.
      ...optional('colors', regionColors(scene, lane, { ...dataRegionStyle({ role: 'lane' }, theme, i), strokeWidth: LANE_STROKE_WIDTH }, LANE_STROKE_WIDTH)),
    };
  });
}

/** A cluster: the shapes and clusters it is drawn around, and its label. */
export function readCluster(scene: ReadScene, node: ReadNode): DataCluster {
  const cluster = traitOf(node)!.cluster as { reorder?: 'x' | 'y' };
  const members = (Array.isArray(node.dependsOn) ? node.dependsOn : []).filter((id) => {
    const member = scene.get(id as never);
    return member !== undefined && kindOf(member) !== null && kindOf(member) !== 'edge';
  });
  return {
    id: node.id, members,
    ...optional('label', textOf(scene, clusterLabelIdOf(node.id))),
    ...optional('reorder', cluster.reorder),
  };
}
