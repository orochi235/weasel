/** The scene specs `diagramScene` makes for edges and their labels. */
import { polylineFromPoints } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import type { WireLabel } from './dataClusters';
import { EDGE_DERIVE_PATH } from './edge';
import type { MeasureRowText } from './body';
import type { DataEdge, DiagramRouter, DiagramSceneOptions, DiagramSpec } from './dataTypes';
import { ownEdgeStyle, withColors } from './dataColors';
import { END_LABEL_PLACEMENT, edgeLabelIdOf, edgeLabelSpec, endLabelIdOf, labelSize, labelStyleOf } from './edgeLabel';
import { labelCenter } from './label';
import { LABEL_PLACEMENT, type DiagramLabel } from './labelTrait';
import type { DiagramEdge } from './edgeTrait';
import { labelFollowsLayout } from './graph';
import type { LayeredRoute } from './route';
import { dataEdgeStyle } from './dataStyles';
import { edgeStrokeOf } from './edgeStroke';
import type { DiagramTheme } from './theme/types';
import type { OffPageSplit } from './offPage/trait';

export interface EdgeSpecContext {
  idOf: (edge: DataEdge) => string;
  font: { fontFamily: string; fontSize: number };
  /** The face labels are sized from. Default `font`. */
  labelFont?: { fontFamily: string; fontSize: number };
  measure: MeasureRowText;
  /** Styles each edge under its role. Unset, edges take `dataEdgeStyle`'s defaults. */
  theme?: DiagramTheme;
  /** Ports and waypoints by edge id, overriding the edge's own (from `layeredRoutes`). */
  routes?: ReadonlyMap<string, LayeredRoute> | null;
  opts: Pick<DiagramSceneOptions, 'edgeStyle' | 'router' | 'labelPlacement' | 'edgeDerivePath'>;
  /** The off-page split of each edge, by id, that crosses between pages. */
  splits?: ReadonlyMap<string, OffPageSplit>;
}

/** Resolves an edge's midpoint offset for layout room and drawing. */
export function dataLabelPlacement(e: DataEdge, fallback?: DiagramLabel): DiagramLabel {
  const own = e.labelPlacement;
  if (own === undefined) return fallback ?? LABEL_PLACEMENT;
  const offset = own.offset ?? fallback?.offset;
  return own.offset === undefined && offset !== undefined && labelFollowsLayout(own.at)
    ? { ...own, offset } : own;
}

/** Where a label sits: beside the room layout left it, at the edge's own
 *  offset or else the diagram's; else the edge's own placement, else the
 *  diagram's. */
function placementOf(e: DataEdge, route: LayeredRoute | undefined, ctx: EdgeSpecContext): DiagramLabel {
  const placement = dataLabelPlacement(e, ctx.opts.labelPlacement);
  // A placement layout does not station (an end, a fraction, an author's point) stays, whatever the plan says.
  return route?.labelAt === undefined || !labelFollowsLayout(placement.at)
    ? placement : { ...placement, at: { near: route.labelAt, laidOut: true } };
}

/** Each edge's label as a cluster's box takes it in: where it sits, when layout
 *  stationed it beside its waypoints, else only its id. */
export function wireLabels(edges: readonly DataEdge[], ctx: EdgeSpecContext): WireLabel[] {
  const out: WireLabel[] = [];
  for (const e of edges) {
    if (!e.label) continue;
    const id = ctx.idOf(e);
    const route = ctx.routes?.get(id);
    const size = labelSize(e.label, labelStyleOf(ctx.labelFont ?? ctx.font), ctx.measure);
    const placement = placementOf(e, route, ctx);
    const center = route?.waypoints !== undefined && typeof placement.at === 'object'
      ? labelCenter(polylineFromPoints([...route.waypoints]), placement, size)
      : null;
    out.push({
      id: edgeLabelIdOf(id),
      from: e.from,
      to: e.to,
      at: center === null ? null : { x: center.x - size.width / 2, y: center.y - size.height / 2, ...size },
    });
  }
  return out;
}

/** An edge end naming `port`, marked as layout's when the author named none. */
const endOf = (own: string | undefined, port: string | undefined) =>
  port === undefined ? {} : own === undefined ? { port, laidOut: port } : { port };

/** The router an edge is drawn with when neither it nor `DiagramSceneOptions.router` names one. */
export const DEFAULT_DATA_ROUTER: DiagramRouter = 'bezier';

const DATA_ROUTERS: ReadonlySet<string> = new Set<DiagramRouter>(['straight', 'bezier', 'orthogonal', 'avoid']);

/** Whether `key` is a router a `DataEdge` can name. */
export const isDiagramRouter = (key: string): key is DiagramRouter => DATA_ROUTERS.has(key);

/** The route half of the edge trait `edgeSpecs` writes for `e`, before layout: its router and the author's
 *  waypoints. Asked of `layoutRoomsLabelOf` and `routeIsAuthored`, so the data path answers as the scene will. */
export function dataRouteTraitOf(e: DataEdge, opts: Pick<DiagramSceneOptions, 'router'>): DiagramEdge {
  return { from: {}, to: {}, router: e.router ?? opts.router ?? DEFAULT_DATA_ROUTER, ...(e.waypoints !== undefined ? { waypoints: e.waypoints } : {}) };
}

/** Existing stops as the connector draws them before a new layout supplies a route. */
export function dataWaypoints(e: DataEdge, router: string | undefined): DataEdge['waypoints'] {
  return e.waypoints?.length ? e.waypoints : router === 'avoid' ? undefined : e.routed;
}

export function edgeSpecs(edges: readonly DataEdge[], ctx: EdgeSpecContext): DiagramSpec[] {
  const specs: DiagramSpec[] = [];
  for (const e of edges) {
    const id = ctx.idOf(e);
    const route = ctx.routes?.get(id);
    const { router = DEFAULT_DATA_ROUTER } = dataRouteTraitOf(e, ctx.opts);
    const planned = route ?? {
      fromPort: e.fromPort ?? e.routedPorts?.from,
      toPort: e.toPort ?? e.routedPorts?.to,
      waypoints: dataWaypoints(e, router),
    };
    const { fromPort, toPort } = planned;
    // An avoid connector's bends are routed, never stops.
    const waypoints = router === 'avoid' ? dataWaypoints(e, router) : planned.waypoints;
    // Layout's own route, marked so a later layout of the live scene owns it: anything but the author's own.
    const laidOut = waypoints !== undefined && waypoints !== e.waypoints;
    const own = ctx.opts.edgeStyle?.(e);
    const style = own !== undefined ? withColors(own, e.colors) : dataEdgeStyle(e, ctx.theme);
    const split = ctx.splits?.get(id);
    specs.push({
      id: id as never,
      kind: 'mark',
      layer: 'main',
      pickable: false,
      pose: { x: 0, y: 0, width: 0, height: 0 },
      data: {
        diagram: {
          from: endOf(e.fromPort, fromPort),
          to: endOf(e.toPort, toPort),
          router,
          ...(waypoints ? { waypoints } : {}),
          ...(laidOut ? { laidOut: waypoints } : {}),
          ...(e.style !== undefined ? { style: e.style } : {}),
          ...ownEdgeStyle(e.colors),
          ...(e.colors?.label !== undefined ? { textColor: e.colors.label } : {}),
          ...(split !== undefined ? { offPage: split } : {}),
        },
        stroke: edgeStrokeOf(style),
      },
      dependsOn: [e.from as never, e.to as never],
      derivePath: ctx.opts.edgeDerivePath ?? EDGE_DERIVE_PATH,
    });
    const look = { layer: 'main' as const, style: labelStyleOf(ctx.labelFont ?? ctx.font), fill: style.label ?? style.stroke, measure: ctx.measure };
    for (const end of ['from', 'to'] as const) {
      const text = e.endLabels?.[end];
      if (!text) continue;
      const own = e.endLabelPlacements === undefined ? undefined : getOwn(e.endLabelPlacements, end);
      const base = end === 'from' ? END_LABEL_PLACEMENT : { ...END_LABEL_PLACEMENT, at: 'end' as const };
      const label: DiagramLabel = own ?? { ...base, inherited: true };
      specs.push(edgeLabelSpec(id, text, { ...look, id: endLabelIdOf(id, end), label }) as DiagramSpec);
    }
    if (!e.label) continue;
    const label = placementOf(e, route, ctx);
    specs.push(edgeLabelSpec(id, e.label, { ...look,
      label: e.labelPlacement === undefined ? { ...label, inherited: true } : label,
    }) as DiagramSpec);
  }
  return specs;
}
