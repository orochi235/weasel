import {
  pageIdOf, useTransformFollower, type Contribution, type SurfaceContribution, type Tool,
} from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import {
  STENCIL_GROUPS, bodyFollower, createDiagramSequenceContribution, diagramCanDropInto, diagramTypeEdgeAppearance, isContainerStencil, createDiagramContainersContribution, createDiagramEdgeEndsContribution,
  createDiagramLabelsContribution, createDiagramOffPageContribution, createDiagramPortsContribution, createDiagramWaypointsContribution, createEditEdgeLabelAction, editEdgeLabelBinding,
  registerDiagramShape, registerMarkShape, sceneParticipants,
  useAvoidRouting, useFaceRemeasure, useHops, useLabelPlacement, rendererMeasure, useDiagramTools, useOffPageMarkers,
  useStencilInsert, waypointFollower, type DiagramStencil, type DiagramTheme, type ConnectActionOptions,
} from '@weasel-js/diagram';
import { chartPageTypeOf } from './pages/chartPageType';
import { registerPlotShape } from '@weasel-js/plot';
import { useCallback, useEffect, useMemo } from 'react';
import { useAutoLayoutCommand } from './autoLayout';
import type { ChartPose, ChartScene } from './chartDocument';
import { PAGE_FIT } from './pages/useChartPages';
import { stencilDrop } from './stencilDrop';
import { stencilLook } from './stencilLook';
import { CHART_DEFAULT_THEME } from './theme/themeCommands';

/** New connectors route around shapes unless the chart's type names a router; saved ones keep the router they have. */
const ROUTER = 'avoid';

/** Double-click an edge to label it, in the face and color the document's theme gives its connector's role. */
export const CHART_EDGE_LABEL: Contribution = {
  id: 'weaselchart-edge-label',
  eligibility: { always: true },
  actions: [createEditEdgeLabelAction()],
  bindings: [editEdgeLabelBinding()],
};

/** Double-click an off-page tag to go to the other page. */
const OFF_PAGE = createDiagramOffPageContribution(PAGE_FIT);

/** Labels sized by the renderer's own text metrics, as stencil rows are, and everything measured again when a face lands. */
const LABEL_PLACEMENT = { measure: rendererMeasure };

/** The sequence tools' parts, sized by the renderer's own text metrics. */
const SEQUENCE = { measure: rendererMeasure };

/** Every shipped group's stencils, so a chart showing any group can draw it. */
const ALL_STENCILS = Object.values(STENCIL_GROUPS).flatMap((g) => g.stencils);
const SHAPE_STENCILS = ALL_STENCILS.filter((s): s is DiagramStencil => !isContainerStencil(s));
const CONTAINER_STENCILS = ALL_STENCILS.filter(isContainerStencil);


export interface ChartDiagram {
  /** The entries' layers register in this order: the last is hit first. */
  ambient: readonly SurfaceContribution[];
  tools: Record<string, Tool>;
}

/** The diagram editing chart mode adds to its canvas: ports, route handles, edge ends, edge labels, where they
 *  settle and dragging them, lanes, off-page tags, the connector and the stencils, a stencil carried in from the
 *  Shapes panel, a sequence diagram's parts dragged and its tools, and Arrange › Auto layout. What it inserts is
 *  drawn in `theme`, with connector defaults from the source page. */
export function useChartDiagram(
  scene: ChartScene, selection: SelectionApi, theme: DiagramTheme,
): ChartDiagram {
  useEffect(() => registerDiagramShape<ChartPose>(), []);
  useEffect(() => registerMarkShape<ChartPose>(), []);
  useEffect(() => registerPlotShape({ scene }), [scene]);
  useFaceRemeasure(scene, LABEL_PLACEMENT);
  useLabelPlacement<ChartPose>(scene as never, LABEL_PLACEMENT);
  const participants = useMemo(() => sceneParticipants<ChartPose>(scene), [scene]);
  const selected = useCallback(() => selection.get() as readonly string[], [selection]);
  const defaultsFrom = useCallback<NonNullable<ConnectActionOptions<ChartPose>['defaultsFrom']>>((source) => {
    const type = chartPageTypeOf(scene, pageIdOf(scene, source.nodeId as NodeId));
    const { stroke: edgeStroke, ...ownership } = diagramTypeEdgeAppearance(theme, type);
    return { router: type.edge?.router ?? ROUTER, edgeStroke, ...ownership };
  }, [scene, theme]);
  useAutoLayoutCommand(scene, participants);
  // --8<-- [start:ports]
  const ports = useMemo(
    // Chart has always drawn no port marks: its ports are hit targets only.
    () => createDiagramPortsContribution<ChartPose>({ participants, bodies: true, defaultsFrom, sizePx: 0 }),
    [participants, defaultsFrom],
  );
  // --8<-- [end:ports]
  const ends = useMemo(
    () => createDiagramEdgeEndsContribution<ChartPose>({ selected, participants, bodies: true }),
    [selected, participants],
  );
  const route = useMemo(() => createDiagramWaypointsContribution<ChartPose>({ selected, participants }), [selected, participants]);
  const containers = useMemo(() => createDiagramContainersContribution({ scene: scene as never, selected }), [scene, selected]);
  const labelDrag = useMemo(() => createDiagramLabelsContribution({ scene: scene as never, selected }), [scene, selected]);
  const drop = useMemo(() => stencilDrop(participants, ALL_STENCILS), [participants]);
  const sequenceEdit = useMemo(() => createDiagramSequenceContribution({ scene: scene as never, measure: rendererMeasure }), [scene]);
  const connector = useMemo(() => ({ participants, defaultsFrom }), [participants, defaultsFrom]);
  const tools = useDiagramTools<ChartPose>({ connector, stencils: ALL_STENCILS, sequence: SEQUENCE });
  useOffPageMarkers<ChartPose>(scene as never, { theme: CHART_DEFAULT_THEME, measure: rendererMeasure });
  return useMemo(() => ({
    // Edge ends after ports and routes: an edge's end sits on a port and beside a route handle, and a press on it must start
    // neither. A sequence's parts last: nothing else takes a press on them.
    ambient: [containers, labelDrag, ports, route, ends, CHART_EDGE_LABEL, OFF_PAGE, drop, sequenceEdit],
    tools,
  }), [containers, labelDrag, ports, route, ends, drop, sequenceEdit, tools]);
}

/**
 * Puts an `insert` dep that builds stencil bodies and containers over the canvas's own, which still takes every
 * other kind. Mounted as a child of `<SceneCanvas>`: the newest source is the one asked first,
 * and a child registers after the canvas.
 */
export function StencilInsertPublisher({ theme }: { theme: DiagramTheme }): null {
  const opts = useMemo(
    () => ({ ...stencilLook(theme), containers: CONTAINER_STENCILS }),
    [theme],
  );
  useStencilInsert(SHAPE_STENCILS, opts);
  return null;
}

/** Carries a connector's waypoints along when a move takes both its ends. Mounted as a child of `<SceneCanvas>`. */
export function WaypointFollowerPublisher({ scene }: { scene: ChartScene }): null {
  const follower = useMemo(() => waypointFollower<ChartPose>(scene), [scene]);
  useTransformFollower(() => follower);
  return null;
}

/** Lays a resized shape's rows out again inside its new box. Mounted as a child of `<SceneCanvas>`. */
export function BodyFollowerPublisher({ scene }: { scene: ChartScene }): null {
  const follower = useMemo(() => bodyFollower<ChartPose>(scene), [scene]);
  useTransformFollower(() => follower);
  return null;
}

/** Routes `avoid` connectors around shapes on every edit, and live while a shape is dragged. Mounted as a child of `<SceneCanvas>`. */
export function AvoidRoutingPublisher({ scene }: { scene: ChartScene }): null {
  useAvoidRouting<ChartPose>(scene as never);
  return null;
}

/** Hops connectors over the ones they cross while Line jumps is on, and hides the hops a drag moves. Mounted as a child
 *  of `<SceneCanvas>`, after `AvoidRoutingPublisher`, so a drag's preview keeps the routes that one previews. */
export function HopsPublisher({ scene }: { scene: ChartScene }): null {
  useHops<ChartPose>(scene as never);
  return null;
}

/** Lets a drag drop shapes only into containers and lanes, and lanes only into pools. Mounted as a child of `<SceneCanvas>`. */
export function ContainerDropPublisher({ scene }: { scene: ChartScene }): null {
  const canDropInto = useMemo(() => diagramCanDropInto(scene), [scene]);
  useDepSource('canDropInto', () => canDropInto);
  return null;
}
