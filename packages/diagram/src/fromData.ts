/**
 * `diagramScene` — a laid-out diagram from plain `{ nodes, edges }`.
 *
 * Every box is a `buildBody` body, so a data node can say anything a body
 * can: outline, rows, padding, ports. Sizes are estimated from character
 * counts unless `measure` is given, so layout runs without a canvas and gives
 * the same answer in node and in a browser.
 */
import { RIGID_POSE_COMPOSITION, localizeWorldPoses, type RectPose } from '@weasel-js/core';
import { DEFAULT_CLUSTER_INSET } from './cluster';
import { expandClusterEdges } from './clusterEdges';
import { placeContainers, containerSpecs } from './dataContainerPlace';
import { containerLayoutNodes, resolveContainers, type ContainerLayout } from './dataContainers';
import { clusterSpecs, resolveClusters, type ResolvedCluster } from './dataClusters';
import { bodyLayoutOf } from './bodyRelayout';
import { DEFAULT_BODY_GAP, bodyTrait, type BodySpec, type MeasureRowText, type Row, type RowTextStyle } from './body';
import { buildBody } from './buildBody';
import { dataBodyOf, folded, grownDataNode, sceneMeasureOf } from './dataNodeSize';
import { edgeIdOf } from './edgeId';
import { deepEqual, isDev } from '@weasel-js/registry';
import { firstSight } from './firstSight';
import { warnIgnoredRegionFields, warnUnknownRefs } from './unknownRefs';
import { asideFillOf, headerFillOf, ownNodeStyle, rowTextColor, withColors } from './dataColors';
import { dataNodeStyle } from './dataStyles';
import { scenePageSplits } from './dataPages';
import { imageSlot } from './imageRelease';
import { dataLabelPlacement, dataRouteTraitOf, dataWaypoints, edgeSpecs, wireLabels } from './dataEdges';
import {
  DEFAULT_NODE_STYLE, outlineOf,
  type DataEdge, type DataCluster, type DataNode, type DiagramData, type DiagramSceneData, type DiagramSceneOptions, type DiagramSpec,
  type NodeStyle,
} from './dataTypes';
import { DEFAULT_FONT, labelSize, labelStyleOf } from './edgeLabel';
import { grownBy } from './footprint';
import { graphOf, labelFollowsLayout, layoutRoomsLabelOf, routeIsAuthored, type EdgeLabelRoom, type GraphEdge, type GraphCluster, type GraphNode } from './graph';
import { LABEL_PLACEMENT } from './labelTrait';
import { MIN_FONT_SIZE, asideFace, rowTextStyle, textFace, type DiagramTextStyle } from './rowStyle';
import { layoutOf } from './layoutAction';
import { planOf, type LayoutFn, type LayoutOptions, type LayoutPlan } from './layout';
import { markSpecs } from './marks';
import { authoredOver } from './route';
import { diagramThemeFrom, themeFont, themeLabelFont, themeLabelStyle } from './theme/resolve';
import { offPageTagLook } from './offPage/tag';
import type { Vec2 } from '@weasel-js/core/math';
import type { Rect } from '@weasel-js/geom';
import type { DiagramNode } from './types';

export type { DiagramTextStyle };
export { DEFAULT_NODE_STYLE };
export type {
  DataEdge, DataCluster, DataNode, DiagramData, DiagramRouter, DiagramSceneData, DiagramSceneOptions, DiagramSpec, EdgeStyle, NodeStyle,
} from './dataTypes';

/** The frame an empty slot with an id draws, in the unit square a mark is drawn in. */
export const SLOT_FRAME = 'M0 0H1V1H0Z';

/** What a cluster is drawn with when there is no theme and nothing says otherwise. */
export const DEFAULT_CLUSTER_STYLE: NodeStyle = { fill: 'rgba(123, 167, 199, 0.08)', stroke: '#7ba7c7', text: '#9fbdd6', strokeWidth: 1, dash: [4, 3] };
export { LABEL_PLACEMENT };
export { edgeIdOf };

/** The room an edge's label asks layout for: none when the edge puts its
 *  label somewhere layout does not station it, or when layout will not write
 *  its route (`layoutRoomsLabelOf`): waypoints of its own, or avoid-routed,
 *  which drops layout's waypoints. An end ranked against a boxed region drops
 *  it too, in `layOut`. */
function labelRoomOf(e: DataEdge, opts: DiagramSceneOptions, font: { fontFamily: string; fontSize: number },
  measure: MeasureRowText): EdgeLabelRoom | null {
  if (!e.label || !layoutRoomsLabelOf(dataRouteTraitOf(e, opts))) return null;
  const { at, offset } = dataLabelPlacement(e, opts.labelPlacement);
  if (!labelFollowsLayout(at)) return null;
  const style = labelStyleOf(font);
  return { ...labelSize(e.label, style, measure), ...(offset !== undefined ? { offset } : {}) };
}

/** A data edge as layout reads it: its ends, the ports it names, whether its
 *  route is the author's, and the room its label asks for. */
function graphEdgeOf(e: DataEdge, opts: DiagramSceneOptions, room: EdgeLabelRoom | null, positioned: boolean): GraphEdge {
  const trait = dataRouteTraitOf(e, opts);
  const authored = routeIsAuthored(trait);
  const waypoints = dataWaypoints(e, trait.router);
  return {
    id: edgeIdOf(e),
    from: e.from,
    to: e.to,
    ...(e.fromPort !== undefined ? { fromPort: e.fromPort } : {}),
    ...(e.toPort !== undefined ? { toPort: e.toPort } : {}),
    ...(room !== null ? { label: room } : {}),
    ...(authored ? { authored: true } : {}),
    ...(positioned && waypoints !== undefined && waypoints.length > 0 ? { waypoints } : {}),
  };
}

/** The scene node of slot `row`, the body's `bodyRow`th: its image, else an empty frame for one with an id, else none. */
function slotData(row: Extract<Row, { kind: 'slot' }>, bodyRow: number, style: NodeStyle, rowKinds: string): DiagramSceneData | null {
  if (row.image !== undefined) {
    const image = { ...row.image };
    return { image: row.id === undefined ? imageSlot(image, `${bodyRow}:${rowKinds}`) : image, bodyRow };
  }
  return row.id === undefined ? null : { bodyRow, diagram: { mark: { d: SLOT_FRAME } }, stroke: { paint: { color: style.stroke }, width: 1 } };
}

/** A node's box, its rows' text and slots, and its port labels, laid out in `box`. */
function nodeSpecs(
  n: DataNode, body: BodySpec, box: Rect,
  look: { style: NodeStyle; text: (row: Row | undefined) => DiagramTextStyle; measure: MeasureRowText },
): DiagramSpec[] {
  const { style } = look;
  const rowKinds = body.rows.map((row) => row.kind).join(',');
  const textData = (text: string, row: Row | undefined): DiagramSceneData =>
    ({ text, style: look.text(row), fill: { paint: { color: rowTextColor(row, style) } } });
  const built = buildBody<DiagramSceneData, 'main', RectPose>(body, box, {
    id: n.id,
    layer: 'main',
    measure: look.measure,
    body: (trait) => ({
      diagram: {
        ...trait, ...bodyLayoutOf(body, trait, look.measure), ...(n.pinned === true ? { pinned: true } : {}), ...(n.style !== undefined ? { style: n.style } : {}),
        ...(folded(n) ? { folded: n.rows!.slice(1) } : {}),
        ...ownNodeStyle(n.colors),
      },
      fill: { paint: { color: style.fill } },
      stroke: { paint: { color: style.stroke }, ...outlineOf(style, 'body') },
      ...headerFillOf(trait, style),
    }),
    row: (text, at) =>
      at.row.kind === 'slot'
        ? slotData(at.row, at.index, style, rowKinds)
        : text === '' ? null : { ...textData(text, at.row), bodyRow: at.index, ...(at.row.kind === 'field' ? { bodyField: at.row.label } : {}) },
    aside: (text, at) => ({ text, style: asideFace(look.text(at.row)), fill: asideFillOf(style), bodyRow: at.index, bodyAside: true }),
    portLabel: (text, at) => ({ ...textData(text, undefined), bodyPort: at.port.id }),
  });
  const specs = built.specs.map((s, k) => ({ ...s, ...(s.id !== undefined ? {} : { id: `${n.id}/${k}` }) }) as DiagramSpec);
  return n.colors?.text === undefined ? specs : withTextColorHeld(specs, n.id, n.colors.text);
}

/** `specs`, with `color` on the body `id`'s trait when none of its text rows below a header is painted in it. */
function withTextColorHeld(specs: DiagramSpec[], id: string, color: string): DiagramSpec[] {
  const body = specs.find((s) => s.id === id);
  const trait = body?.data.diagram as DiagramNode | undefined;
  if (body === undefined || trait === undefined) return specs;
  const headed = trait.header !== undefined;
  const held = specs.some(({ data }) => typeof data.text === 'string' && typeof data.bodyRow === 'number'
    && data.bodyAside !== true && !(headed && data.bodyRow === 0));
  if (held) return specs;
  return specs.map((s) => (s === body ? { ...s, data: { ...s.data, diagram: { ...trait, textColor: color } } } : s));
}

function edgeFields(edge: DataEdge): Omit<DataEdge, 'id'> {
  const { id: _id, endLabels, ...fields } = edge;
  const from = endLabels?.from || undefined;
  const to = endLabels?.to || undefined;
  return from === undefined && to === undefined ? fields : { ...fields, endLabels: {
    ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}),
  } };
}

const unseenDuplicate = firstSight();

function distinctEdges(edges: readonly DataEdge[], ids: ReadonlySet<string>): DataEdge[] {
  const seen = new Map<string, DataEdge>();
  return edges.filter((edge) => {
    if (!ids.has(edge.from) || !ids.has(edge.to)) return false;
    const id = edgeIdOf(edge);
    const earlier = seen.get(id);
    if (earlier === undefined) {
      seen.set(id, edge);
      return true;
    }
    if (deepEqual(edgeFields(earlier), edgeFields(edge), { undefinedAsAbsent: true })) return false;
    if (earlier.id !== undefined || edge.id !== undefined) throw new Error(`diagramScene: edge id "${id}" names two different edges`);
    if (isDev() && unseenDuplicate(id)) console.warn(`@weasel-js/diagram: generated edge id "${id}" names different edges; only the first is drawn`);
    return false;
  });
}

/** Every spec carries an id — a node's own, `<id>/<k>` for its text,
 *  `<id>/mark:<i>` for its marks, `<edge id>/label`, a cluster's own and
 *  `<cluster id>/label` and `<cluster id>/row:<i>`, a region's own and `<region id>/title` — so a later call's
 *  specs can be reconciled against this one's. Throws on a repeated id among
 *  nodes, clusters, containers and lanes, which names two things as one, and on any
 *  other id two specs would share: an edge's `id` given to a different edge, or an
 *  item's id that another item's part is named (`a/1` beside a node `a`). An edge
 *  whose end is not a node is dropped. Explicit ids may repeat only for equal edges.
 *  Edges without ids are deduplicated by ends, ports, label, and end labels, with
 *  a development warning if their other fields differ. An
 *  edge end or a member naming an id the data never declares warns in
 *  development, once per id. */
export function diagramScene<TLayer extends string>(data: DiagramData, opts: DiagramSceneOptions<TLayer> & { layer: TLayer }): DiagramSpec<TLayer>[];
export function diagramScene(data: DiagramData, opts?: DiagramSceneOptions): DiagramSpec[];
export function diagramScene<TLayer extends string>(data: DiagramData, opts: DiagramSceneOptions<TLayer> = {}): DiagramSpec<TLayer>[] {
  const { layer, composition = RIGID_POSE_COMPOSITION, ...rest } = opts;
  // Laid out in world; each spec is stored in its container's frame.
  const specs = localizeWorldPoses(mainSpecs(data, rest), composition);
  return (layer === undefined ? specs : specs.map((s) => ({ ...s, layer }))) as DiagramSpec<TLayer>[];
}

/** {@link diagramScene}'s specs, on `main`. */
function mainSpecs(data: DiagramData, opts: DiagramSceneOptions): DiagramSpec[] {
  const { theme } = opts;
  const font = opts.font ?? (theme ? themeFont(theme) : DEFAULT_FONT);
  const labelFont = theme ? themeLabelFont(theme, font) : font;
  const styleOf = (s: RowTextStyle | undefined) => textFace(s, font);
  const measure = sceneMeasureOf(opts);

  const ids = new Set<string>();
  for (const n of data.nodes) {
    if (ids.has(n.id)) throw new Error(`diagramScene: node id "${n.id}" appears more than once`);
    ids.add(n.id);
  }
  const nodeIds = new Set(ids);
  const pad = opts.clusterPadding ?? DEFAULT_CLUSTER_INSET;
  const regions = resolveContainers(data.containers ?? [], ids, nodeIds);
  // A region is a node's scene parent and a cluster only gathers it for layout and draws around it: a
  // node in both would have two owners whose boxes disagree, so the data is refused rather than guessed at.
  for (const g of data.clusters ?? []) {
    for (const m of g.members) {
      const region = nodeIds.has(m) ? regions.parentOf.get(m) : undefined;
      if (region !== undefined) throw new Error(`diagramScene: node "${m}" is in cluster "${g.id}" and in region "${region}"; a node may be in one or the other`);
    }
  }
  const boxes = containerLayoutNodes(regions, { padding: pad, seed: (k) => ({ x: data.nodes.length + k, y: data.nodes.length + k }) });
  const titleStyle = { ...font, fontSize: Math.max(MIN_FONT_SIZE, font.fontSize - 1) };
  const clusters = resolveClusters(data.clusters ?? [], ids, new Set([...nodeIds].filter((id) => !boxes.hidden.has(id))), {
    padding: pad,
    gap: opts.gap ?? DEFAULT_BODY_GAP,
    measure: (text, style) => measure(text, { ...titleStyle, ...style }),
  });
  warnUnknownRefs(data, ids);
  warnIgnoredRegionFields(data);
  const edges = distinctEdges(data.edges, ids);

  const bodies = data.nodes.map((n) => dataBodyOf(n, opts));
  // Seeded on the diagonal in source order, so whichever axis a layout reads
  // for in-rank order, it starts from the data's own order.
  const seeds: GraphNode[] = data.nodes.map((n, i) => {
    const pose = grownDataNode(n, bodies[i]!, n.at ?? { x: i, y: i }, opts, measure);
    const { ports, outline, margin } = bodyTrait(bodies[i]!, pose, measure);
    return { id: n.id, bounds: pose, pinned: n.pinned === true, ...(ports !== undefined ? { ports } : {}),
      ...(outline !== undefined ? { outline } : {}), ...(margin !== undefined ? { margin } : {}) };
  });
  const rooms = new Map(edges.map((e) => [e, labelRoomOf(e, opts, labelFont, measure)]));
  const positioned = new Set(data.nodes.filter((n) => n.at !== undefined).map((n) => n.id));
  const laid = layOut(seeds, edges, clusters, boxes, opts, positioned, (e) => rooms.get(e) ?? null);

  const specs: DiagramSpec[] = [];
  const sizes = new Map(data.nodes.map((n, i) => [n.id, { ...seeds[i]!.bounds, ...(n.at ? { at: n.at } : {}),
    ...(seeds[i]!.margin ? { margin: seeds[i]!.margin } : {}) }]));
  const placedAt = new Map([...laid.placed, ...placeContainers(regions, boxes, laid.placed, sizes, pad)]);
  // The author's own ports and waypoints win over the plan's; an edge layout ranked against a region keeps none of the plan's.
  // A label point only for an edge that asked for room, whatever a custom layout answered for the rest.
  const drawn = edges.filter((e) => !laid.remapped.has(e));
  const roomed = new Set(drawn.filter((e) => rooms.get(e) != null).map(edgeIdOf));
  const routes = laid.plan === null ? null
    : authoredOver(drawn.map((e) => ({ ...e, id: edgeIdOf(e) })), {
      ...laid.plan,
      ...(laid.plan.labels !== undefined ? { labels: new Map([...laid.plan.labels].filter(([id]) => roomed.has(id))) } : {}),
    });
  const edgeCtx = { idOf: edgeIdOf, font, labelFont, measure, routes, opts, ...(theme ? { theme } : {}) };
  const clusterLook = (g: DataCluster) => ({ style: opts.clusterStyle?.(g) ?? theme?.container ?? DEFAULT_CLUSTER_STYLE, text: (s?: RowTextStyle) => styleOf({ ...titleStyle, ...s }) });
  const footprints = new Map([...placedAt, ...seeds.map((s) => [s.id, grownBy(placedAt.get(s.id)!, s.margin)] as const)]);
  // Regions and cluster boxes first, so a box never paints over what it holds.
  specs.push(...containerSpecs(regions, placedAt, theme, { fontFamily: font.fontFamily, pad }));
  specs.push(...clusterSpecs(clusters, footprints, clusterLook, wireLabels(edges, edgeCtx)));
  for (const [i, n] of data.nodes.entries()) {
    const seed = seeds[i]!.bounds;
    const at = placedAt.get(n.id)!;
    const own = opts.nodeStyle?.(n);
    const style = own !== undefined ? withColors(own, n.colors) : dataNodeStyle(n, theme);
    const parent = regions.parentOf.get(n.id);
    const built = nodeSpecs(n, bodies[i]!, { x: at.x, y: at.y, width: seed.width, height: seed.height }, { style, text: (row) => rowTextStyle(row, font), measure });
    specs.push(...(parent === undefined ? built : built.map((s) => (s.id === n.id ? { ...s, parent: parent as never } : s))));
    if (n.marks) specs.push(...markSpecs(n.id, n.marks, at, { style, textStyle: styleOf, measure }));
  }
  const pages = scenePageSplits(data, placedAt, specs, edges.map((e) => ({ id: edgeIdOf(e), from: e.from, to: e.to })),
    () => ({ ...offPageTagLook(theme ?? diagramThemeFrom(undefined)), measure }));
  specs.push(...edgeSpecs(edges, pages === null ? edgeCtx : { ...edgeCtx, splits: pages.splits }), ...(pages?.tags ?? []));
  const made = new Set<string>();
  for (const spec of specs) {
    const id = String(spec.id);
    if (made.has(id)) throw new Error(`diagramScene: two things would share the scene id "${id}"`);
    made.add(id);
  }
  return withThemeSizes(specs, theme, opts.font);
}

/** `specs`, each text recording the theme size it is set against: `theme`'s, or with none the default font's.
 *  A region's title, which no theme sizes, records none.
 *  A `font` given without a theme is no theme's, and records nothing. */
function withThemeSizes(specs: DiagramSpec[], theme: DiagramSceneOptions['theme'], font: DiagramSceneOptions['font']): DiagramSpec[] {
  if (theme === undefined && font !== undefined) return specs;
  const size = theme?.font.size ?? DEFAULT_FONT.fontSize;
  const labelBase = theme ? themeLabelStyle(theme).fontSize : labelStyleOf(DEFAULT_FONT).fontSize;
  return specs.map((s) => {
    if (s.data.text === undefined || s.data.regionTitle === true || s.data.themeFontSize !== undefined) return s;
    const trait = s.data.diagram;
    return { ...s, data: { ...s.data, themeFontSize: trait !== undefined && 'label' in trait ? labelBase : size } };
  });
}

/**
 * Lay out what layout sees: every node outside a boxed region, each outermost
 * boxed region as one node, and the clusters and fitted containers around
 * them. An edge with an end inside a boxed region ranks against the
 * outermost one, and one with both ends inside the same one ranks nothing.
 */
function layOut(
  seeds: readonly GraphNode[],
  edges: readonly DataEdge[],
  clusters: readonly ResolvedCluster[],
  boxes: ContainerLayout,
  opts: DiagramSceneOptions,
  positioned: ReadonlySet<string>,
  room: (e: DataEdge) => EdgeLabelRoom | null,
): { placed: Map<string, Rect>; plan: LayoutPlan | null; remapped: ReadonlySet<DataEdge> } {
  const graphClusters: GraphCluster[] = [...clusters.map((g) => ({
    id: g.cluster.id,
    members: g.members,
    inset: g.inset,
    ...(g.minWidth !== undefined ? { minWidth: g.minWidth } : {}),
    ...(g.parent !== undefined ? { parent: g.parent } : {}),
    ...(g.cluster.reorder !== undefined ? { ordered: g.direct } : {}),
  })), ...boxes.clusters];
  const visible = [...seeds.filter((s) => !boxes.hidden.has(s.id)), ...boxes.nodes];
  const seedOf = new Map(visible.map((n) => [n.id, n]));
  for (const [id, cluster] of boxes.clusterOf) seedOf.get(id)!.cluster = cluster;
  for (const g of clusters) {
    for (const m of g.direct) {
      const seed = seedOf.get(m);
      if (seed !== undefined) seed.cluster = g.cluster.id;
    }
  }
  const remapped = new Set<DataEdge>();
  const graphEdges = edges.flatMap((e): GraphEdge[] => {
    const edge = graphEdgeOf(e, opts, room(e), positioned.has(e.from) && positioned.has(e.to));
    const from = boxes.endOf(e.from);
    const to = boxes.endOf(e.to);
    if (from === e.from && to === e.to) return [edge];
    remapped.add(e);
    if (from === to) return [];
    // Its plan is dropped (`mainSpecs` keeps none of it), so its label keeps no room either.
    const { fromPort: _f, toPort: _t, label: _l, waypoints: _w, ...rest } = edge;
    return [{ ...rest, from, to, ...(from === e.from && e.fromPort !== undefined ? { fromPort: e.fromPort } : {}),
      ...(to === e.to && e.toPort !== undefined ? { toPort: e.toPort } : {}) }];
  });
  const graph = graphOf(visible, expandClusterEdges(graphEdges, graphClusters), graphClusters);
  const layout: LayoutFn | null = typeof opts.layout === 'function' ? opts.layout
    : opts.layout === 'none' ? null
    : layoutOf(opts.layout ?? 'layered');
  const layoutOptions: LayoutOptions = { order: 'barycenter', ...opts.layoutOptions };
  const plan = layout === null ? null : planOf(layout, graph, layoutOptions);
  const moved = plan?.moves ?? new Map<string, Vec2>();
  const placed = new Map(visible.map((n) => {
    const at = moved.get(n.id) ?? n.bounds;
    return [n.id, { x: at.x, y: at.y, width: n.bounds.width, height: n.bounds.height }];
  }));
  return { placed, plan: layout?.plan === undefined ? null : plan, remapped };
}
