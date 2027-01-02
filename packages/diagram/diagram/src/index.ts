/**
 * `@weasel-js/diagram` — node-link diagramming over weasel's scene graph.
 *
 * A diagram is not a second document kept in sync with the scene: participants
 * and edges are scene nodes, which is what buys selection, hit-testing, hover,
 * styling, z-order, SVG export, undo and copy/paste without implementing any
 * of them.
 *
 * @packageDocumentation
 */
export {
  bodyOutline,
  bodyTrait,
  canvasMeasure,
  layoutBody,
  layoutRowPorts,
  measureBody,
  growToBody,
  headerBandBox,
} from './body';
export { headerPadOf } from './bodyMeasure';
export type {
  BodyFloor,
  BodySpec,
  MeasureRowText,
  Row,
  RowBox,
  RowPort,
  RowPortBox,
  RowTextStyle,
} from './body';
export { buildBody } from './buildBody';
export type { BodyNodeSpec, BuildBodyOptions, RowNodeData } from './buildBody';
export { PORT_LABEL_GAP, marginOf, portLabelBox, portLabelsOf } from './portLabels';
export type { PerimeterPortLabelBox, PortLabelPlacement } from './portLabels';
export { footprintNode } from './footprint';
export {
  CONNECT_ACTION_ID,
  DEFAULT_EDGE_STROKE,
  GRAB_PORT_ACTION_ID,
  commitEdgeToScene,
  connectBinding,
  createConnectAction,
  defaultCanConnect,
  createClaimPressAction,
  claimPressBindings,
} from './connect';
export type { CanConnect, ConnectActionOptions, MovingEnd, PendingEdge } from './connect';
export type { DropRefusal, DropVerdict } from '@weasel-js/core';
export {
  DIAGRAM_ITEM_CARRY, DROP_ITEM_ACTION_ID, createItemDropAction, dragItemProps, createItemDropContribution, startItemDrag,
} from './itemDrop';
export type { CanDropItem, ItemDrop, ItemDropOptions, ItemDropTarget } from './itemDrop';
export { bodyAt, isBodyEnd } from './connectTargets';
export type { BodyEnd, BodyHit, ConnectEnd, ConnectView } from './connectTargets';
export { DRAW_CONNECTOR_ACTION_ID, CONNECTOR_TOOL_ID, createConnectorTool, useConnectorTool } from './connectorTool';
export { FLOWCHART_STENCILS, stencilInsertOps, stencilIdOf, stencilKind, type StencilKind } from './stencil';
export type { DiagramStencil } from './stencil';
export { createStencilTool, stencilDropAt, stencilDropParentAt, useStencilInsert, useStencilTool } from './stencilTool';
export {
  DIAGRAM_TOOLS, STENCIL_TOOLS, createStencilTools, stencilToolSet, useDiagramTools, type UseDiagramToolsOptions,
} from './diagramTools';
export type { StencilInsertOptions } from './stencilTool';
export { StencilGhost, type StencilGhostProps } from './StencilGhost';
export { stencilStyleOf, type StencilLook } from './stencilStyle';
export * from './containers';
export {
  GRAB_LABEL_ACTION_ID, GRAB_WAYPOINT_ACTION_ID, SELECT_LABEL_EDGE_ACTION_ID,
  createDiagramLabelsContribution, createDiagramPortsContribution, createDiagramWaypointsContribution,
} from './contribution';
export type { DiagramContributionOptions } from './contribution';
export {
  WAYPOINT_AFFORDANCE_KIND,
  WAYPOINT_HIT_PX,
  WAYPOINT_LAYER_ID,
  createWaypointAffordance,
  routeStateOf,
  createWaypointLayer,
  waypointScratchOf,
} from './waypointLayer';
export type { EdgeRouteState, WaypointAffordanceOptions, WaypointScratch } from './waypointLayer';
export { EDIT_ROUTE_ACTION_ID, commitRouteToScene, createRouteEditAction, routedData } from './waypointAction';
export {
  REMOVE_WAYPOINT_ACTION_ID, RESET_ROUTE_ACTION_ID, createRemoveWaypointAction, createResetRouteAction,
} from './routeCommands';
export type { RouteEdit, RouteEditOptions } from './waypointAction';
export {
  ROUTER_LABELS, SET_ROUTER_ACTION_IDS, commitRouterToScene, createSetRouterAction, createRouterActions, withRouter,
} from './routerCommands';
export type { RouterEdit, SetRouterOptions } from './routerCommands';
export {
  dragSegment, dragVertex, insertWaypoint, pinSegment, removeSegment, removeWaypoint, routeHandles, segmentAxis,
  simplifyStops, unpinSegment,
} from './waypoints';
export type { RouteHandle } from './waypoints';
export { waypointFollower } from './waypointFollower';
export { AVOID_DEFAULTS, createAvoidRouter, routeHolds } from './avoid';
export type {
  AvoidEdge, AvoidEnd, AvoidInput, AvoidLabel, AvoidObstacle, AvoidOptions, AvoidPort, AvoidRouter, AvoidRoutes, AvoidUpdateOptions,
  HeldEnd, ResolvedAvoidOptions,
} from './avoid';
export { avoidSceneInput } from './avoid/sceneInput';
export type { AvoidSceneOptions } from './avoid/sceneInput';
export { installAvoidRouting, routeDataOps } from './avoid/install';
export { DIAGRAM_PASS_ORDER } from './passOrder';
export type { AvoidRouting, AvoidRoutingOptions } from './avoid/install';
export { useAvoidRouting } from './avoid/useAvoidRouting';
export { createSpecRouter, type SpecRouterOptions } from './avoid/specRoutes';
export { DEFAULT_HOP_SIZE, HOPS_DOC_KEY } from './hops/types';
export type { EdgeHop, HopsDocValue } from './hops/types';
export { edgeHops } from './hops/crossings';
export { withHops } from './hops/draw';
export { installHops } from './hops/install';
export type { Hops, HopsOptions } from './hops/install';
export { hopFollower } from './hops/follower';
export { useHops } from './hops/useHops';
export { TOGGLE_HOPS_ACTION_ID, createToggleHopsAction } from './hops/hopsAction';
export type { ToggleHopsOptions } from './hops/hopsAction';
export { createSpecHops, type SpecHopsOptions } from './hops/specHops';
export {
  EDGE_END_AFFORDANCE_KIND,
  EDGE_END_LAYER_ID,
  createEdgeEndAffordance,
  createEdgeEndLayer,
  edgeEndScratchOf,
} from './edgeEndLayer';
export type { EdgeEndAffordanceOptions, EdgeEndOptions, EdgeEnds, EdgeEndScratch } from './edgeEndLayer';
export {
  GRAB_EDGE_END_ACTION_ID,
  RECONNECT_ACTION_ID,
  commitReconnectToScene,
  createReconnectAction,
  createDiagramEdgeEndsContribution,
  reconnectBinding,
} from './reconnect';
export type { EndChange, ReconnectOptions } from './reconnect';
export { REORDER_ACTION_ID, createReorderAction, reorderBinding, createReorderContribution, createReorderPreset, slotsAlong } from './reorder';
export type { ReorderGap, ReorderItem, ReorderMove, ReorderOptions, ReorderSlots } from './reorder';
export {
  STEP_REORDER_ACTION_ID, createStepReorderAction, createClusterReorderContribution, createClusterReorderPreset, clusterReorderSlots,
} from './clusterReorder';
export {
  DIAGRAM_EDGE,
  EDGE_DERIVE_PATH,
  OFF_PAGE_STUB,
  ROUTERS,
  avoid,
  bezier,
  bezierFor,
  edgeDerivePath,
  edgeRouter,
  orthogonal,
  resolveEnd,
  straight,
  VEC2_COMPONENTS,
  withDiagramRegistry,
} from './edge';
export type { EdgeRouteOptions, PointComponents, ResolvedRoute, RoutedEdge, RouteRequest, Router } from './edge';
export { diagramEdgeOf, layoutOwnsPort, layoutOwnsRoute, layoutWritesRoute } from './edgeTrait';
export type { DiagramEdge, EdgeEnd } from './edgeTrait';
export { selfLoop } from './selfLoop';
export type { SelfLoop } from './selfLoop';
export { AUTO_LAYOUT_FRAME, createSolidFrame, frameFor, layoutFrameOf } from './layoutFrame';
export type { FrameOptions, LayoutFrame, SolidReader } from './layoutFrame';
export { buildGraph } from './graph';
export type {
  BuildGraphOptions,
  EdgeLabelRoom,
  Graph,
  GraphEdge,
  GraphCluster,
  GraphNode,
  GraphNodeLike,
  GraphSource,
} from './graph';
export {
  EDIT_EDGE_LABEL_ACTION_ID, END_LABEL_PLACEMENT, edgeLabelIdOf, edgeLabelSpec, createEditEdgeLabelAction, editEdgeLabelBinding, endLabelIdOf, labelEndOf, labelSize,
} from './edgeLabel';
export type { EdgeLabelOptions, EditEdgeLabelOptions } from './edgeLabel';
export {
  LABEL_DRAG_AFFORDANCE_KIND, LABEL_DRAG_LAYER_ID, draggableLabels, createLabelDragLayer, labelScratchOf, labelUnder,
} from './labelDragLayer';
export type { DraggableLabel, LabelScratch } from './labelDragLayer';
export { MOVE_LABEL_ACTION_ID, commitLabelToScene, createMoveLabelAction, movedLabelData } from './moveLabelAction';
export type { MoveLabelOptions, LabelEdit } from './moveLabelAction';
export { RESET_LABEL_ACTION_ID, createResetLabelAction } from './labelCommands';
export { DIAGRAM_LABEL, LABEL_DERIVE_POSE, labelCenter, labelDerivePose } from './label';
export type { LabelPoseOptions } from './label';
export { LABEL_PLACEMENT, authoredLabel, diagramLabelOf } from './labelTrait';
export type { DiagramLabel, LabelDragSpot, LabelSpot } from './labelTrait';
export type { LabelSize } from './labels/extent';
export { placeLabels } from './labels/place';
export type { LabelPlacements, PlaceLabel, PlaceLabelsInput, PlaceLabelsOptions, PlaceRoute } from './labels/place';
export { installLabelPlacement } from './labels/install';
export type { LabelPlacement, LabelPlacementOptions } from './labels/install';
export { useLabelPlacement } from './labels/useLabelPlacement';
export { createSpecLabelPlacer, type SpecLabelPlacerOptions } from './labels/specLabels';
export { dataOffPage, diagramPages } from './dataPages';
export { nextOffPageRef, offPageSplits } from './offPage/split';
export type { OffPageEdgeInput, OffPageSplitInput } from './offPage/split';
export {
  DIAGRAM_OFF_PAGE_TAG, OFF_PAGE_TAG_DERIVE_POSE, OFF_PAGE_TAG_PADDING, offPageTagData, offPageTagDerivePose, offPageTagLook,
  offPageFarText, offPageTagSize, offPageTagSpec, offPageTagSpecs, offPageTagText,
} from './offPage/tag';
export type { OffPageTagLook } from './offPage/tag';
export { offPageTagId, offPageTagOf } from './offPage/trait';
export type { OffPageSplit, OffPageTag } from './offPage/trait';
export { documentBoundsOf } from './offPage/endBox';
export { installOffPageMarkers, offPageOps } from './offPage/install';
export type { OffPageMarkerOptions } from './offPage/install';
export { useOffPageMarkers } from './offPage/useOffPageMarkers';
export {
  FOLLOW_OFF_PAGE_ACTION_ID, createFollowOffPageAction, createDiagramOffPageContribution, followOffPageBinding, offPageTargetOf,
} from './offPage/follow';
export type { FollowOffPageOptions, OffPageTarget } from './offPage/follow';
export { subpathOf } from './subpaths';
export { diagramResizable } from './resizable';
export { DEFAULT_CLUSTER_INSET, insetOf, packClusters, rankGaps } from './cluster';
export { expandClusterEdges } from './clusterEdges';
export type { ClusterInset } from './cluster';
export {
  ANCHOR_DERIVE_POSE,
  DIAGRAM_ANCHOR,
  DIAGRAM_CLUSTER,
  CLUSTER_DERIVE_POSE,
  anchorDerivePose,
  boxAround,
  diagramAnchorOf,
  diagramClusterOf,
  clusterDerivePose,
} from './clusterBox';
export { DIAGRAM_CLUSTER_UPGRADE, upgradeClusterNames } from './clusterUpgrade';
export { clusterLabelIdOf, clusterRowIdOf } from './dataClusters';
export type { DiagramAnchor, DiagramDerivePose, ClusterPoseOptions } from './clusterBox';
export { DEFAULT_CLUSTER_STYLE, DEFAULT_NODE_STYLE, diagramScene, edgeIdOf } from './fromData';
export { dataNodeSize } from './dataNodeSize';
export { DEFAULT_DATA_ROUTER } from './dataEdges';
export { DEFAULT_LANE_SIZE, DEFAULT_POOL_ACROSS, EDGE_STROKE_WIDTH, LANE_STROKE_WIDTH, NODE_STROKE_WIDTH } from './dataTypes';
export { DEFAULT_EDGE_STYLE, dataEdgeStyle, dataNodeStyle, dataRegionStyle, type StyledRegion } from './dataStyles';
export type { ClusterRow, DataContainer, DataLane, DataPlainContainer, DataPool, DataRegionFields } from './dataTypes';
export { containerParents, type RefusedClaim } from './dataContainers';
export { rowTextStyle } from './rowStyle';
export type {
  DataEdge,
  DataCluster,
  DataNode,
  DiagramData,
  DiagramRouter,
  DiagramSceneData,
  DiagramSceneOptions,
  DiagramSpec,
  DiagramTextStyle,
  EdgeStyle,
  NodeStyle,
} from './fromData';
export { DIAGRAM_MARK, MARK_DERIVE_POSE, diagramMarkOf, markDerivePose, markShape, registerMarkShape, type MarkShapeOptions } from './marks';
export type { DataMark, DiagramMark } from './marks';
export { force, createForceRelaxation } from './force';
export { force3, type Layout3Result } from './force3';
export type { ForceBody, ForceOptions, ForceRelaxation } from './force';
export { EASED_LAYOUTS, easedProducer, forceProducer, useLiveLayout } from './live';
export type {
  EasedProducerOptions,
  ForceProducerOptions,
  LiveLayout,
  LiveLayoutCtx,
  LiveLayoutFrame,
  LiveLayoutProducer,
  UseLiveLayoutOptions,
} from './live';
export { chain } from './chain';
export { backEdges, layered, layeredPlan, simplexRanks, longestPathRanks, type LayeredPlan } from './layered';
export { layeredRoutes } from './route';
export type { Compass, LayeredRoute, LayeredRouteInput, RouteEdge } from './route';
export {
  DEFAULT_NODE_GAP,
  DEFAULT_RANK_GAP,
  anchorOffset,
  axesFor,
  coordOf,
  pointOn,
  graphOrder,
  packAcross,
  pinnedSet,
  planOf,
  plannerPlan,
  seededOrder,
  placeSlots,
  movesFrom,
  untilSettled,
} from './layout';
export type {
  LayoutAxes,
  LayoutAxis,
  LayoutDirection,
  LayoutFn,
  LayoutOptions,
  LayoutPlan,
  LayoutPlanner,
  LayoutPorts,
  LayoutResult,
  PlaneAxis,
  Slot,
} from './layout';
export {
  LAYOUTS,
  LAYOUT_ACTION_ID,
  applyLayout,
  layoutPoses,
  createLayoutAction,
} from './layoutAction';
export type { ApplyLayoutOptions, LayoutActionOptions } from './layoutAction';
export { routeWrites, routesOf, type LayoutRoutes, type RoutedScene } from './routeWrites';
export { forestOf, subtreeBlocks, tree, type Forest } from './tree';
export { radial } from './radial';
export { grid, type GridOptions } from './grid';
export { DIAGRAM_COLORS } from './chromeColors';
export { outlinePolyline, outlineRings, portsOnOutline, rayHit } from './onOutline';
export {
  PORT_AFFORDANCE_KIND,
  PORT_LAYER_ID,
  createPortAffordance,
  portScratchOf,
} from './portAffordance';
export type {
  ParticipantPose,
  ParticipantSource,
  PortAffordanceOptions,
  PortScratch,
} from './portAffordance';
export { createPortLayer, sceneParticipants } from './portLayer';
export type { ParticipantScene } from './portLayer';
export { boxForContent, contentBox, outlineDetail, outlineFromD, outlinePath, outlineRegistry, outlineSolid, registerOutline } from './outline';
export { diagramShape, registerDiagramShape } from './shape';
export type { DiagramShapeOptions } from './shape';
export { CONTAINER_LADDER_PX } from './containerLadder';
export type { Bounds, BuiltinOutline, Outline, OutlineContext, OutlineDef } from './outline';
export { outlineContextOf } from './outlineContext';
export { COMPASS, DEFAULT_PORTS, portOf, portSitesOf, portsOf, siteToward } from './ports';
export type { PlacedPort } from './ports';
export type { PortsOptions } from './ports';
export {
  DIAGRAM_TRAIT_KEY,
  createDiagramNodes,
  dataKeyReader,
  diagramNodeOf,
  isPinned,
} from './trait';
export type { DiagramNodeEntry, DiagramNodeLike, DiagramNodeReader } from './trait';
export { isBodyOrRegion, isDiagramBody } from './bodyNode';
export type { DiagramCluster, DiagramNode, Port, PortAnchor, PortRow, PortSite, PortSpec } from './types';
export { DiagramView, fitDiagram } from './DiagramView';
export type {
  ContainerEdit, DeleteReport, DiagramEdit, DiagramFit, DiagramLayout, DiagramOverlay, DiagramViewApi, DiagramViewProps, EdgeRoute, LabelMove, NodeMove, NodeResize,
  ReconnectChange, ReorderChange, RouteChange,
} from './DiagramView';
export { diagramLayoutOf, type DiagramLayoutOfOptions } from './sceneSync';
export { applyDiagramEdit, applyNodeResizes, type ApplyEditOptions } from './applyEdit';
export { useMirroredSelection } from './mirrorSelection';
export { DIAGRAM_ROLES, DIAGRAM_THEME_KEY } from './theme/types';
export type { BandField, DiagramFont, DiagramRole, DiagramTheme, FontField, LineField, StyleField } from './theme/types';
export { DIAGRAM_THEMES } from './theme/themes';
export { diagramThemeFromTokens } from './theme/fromTokens';
export {
  diagramThemeFrom, diagramThemeOf, roleEdgeStyle, roleStyle, themeDocValue, themeEdgeStroke, themeFont, themeLabelFont,
  themeLabelStyle,
} from './theme/resolve';
export { themeWrites } from './theme/themeWrites';
export type { ThemedNode, ThemedScene } from './theme/themeWrites';
export { rendererMeasure } from './rendererMeasure';
export { relayoutBodies } from './bodyRelayout';
export type { RelayoutScene } from './bodyRelayout';
export { installFaceRemeasure, remeasureText } from './faceRemeasure';
export type { RemeasureOptions } from './faceRemeasure';
export { useFaceRemeasure } from './useFaceRemeasure';
export { applyDiagramTheme, diagramColorOf, diagramFontSizeOf, diagramStyleOf, diagramTextEditable, setDiagramColor, setDiagramFontSize, setDiagramStyle } from './theme/applyTheme';
export type { ApplyDiagramThemeOptions, DiagramStyleEditOptions, DiagramStyleState } from './theme/applyTheme';
export {
  addThemeRole, editableTheme, forkTheme, isShippedTheme, removeThemeRole, renameThemeRole, setThemeValue, themeRoles,
  themeValue,
} from './theme/themeEdit';
export type { ThemeBoxField, ThemePath } from './theme/themeEdit';
export { DIAGRAM_THEME_EXTENSION, diagramThemeErrors, parseDiagramTheme, themeToJson } from './theme/themeFile';
export * from './diagramTypes';
export type { FitNode } from './diagramFit';
export { FLOWCHART_GROUP } from './stencils/flowchart';
export { CONTAINERS_GROUP } from './stencils/containers';
export { NETWORK_GROUP, NETWORK_STENCILS } from './stencils/network';
export { BPMN_GROUP, BPMN_STENCILS } from './stencils/bpmn';
export { ORG_GROUP, ORG_STENCILS } from './stencils/org';
export { MIND_MAP_GROUP, MIND_MAP_STENCILS } from './stencils/mindMap';
export { layoutDiagram } from './layoutAction';
export type { LayoutDiagramOptions } from './layoutAction';
export { DEFAULT_BODY_ALIGN, DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, DIVIDER_HEIGHT, HEADER_ASIDE_GAP, HEADER_PAD } from './body';
export { HEADER_ASIDE_OPACITY } from './dataColors';
export { roundRectOutline } from './outlines/figures';
export type { BodyDivider, BodyLayout, BodyRoom, FixedBody, HeaderBand } from './types';
export { bodyFollower } from './bodyFollower';
export { UML_GROUP, UML_STENCILS } from './stencils/uml';
export { ERD_GROUP, ERD_STENCILS } from './stencils/erd';
export { STATE_GROUP, STATE_STENCILS } from './stencils/state';
export { REQUIREMENT_GROUP, REQUIREMENT_STENCILS } from './stencils/requirement';
export { C4_GROUP, C4_STENCILS } from './stencils/c4';
export { ARCHITECTURE_GROUP, ARCHITECTURE_STENCILS } from './stencils/architecture';
export { KANBAN_GROUP, KANBAN_STENCILS } from './stencils/kanban';
export * from './sequence';
export type { DrawMessageParams, WrapFragmentParams } from './actionParamSchema';

// Carries diagram's IconName augmentation into the published declarations.
export type { DiagramIconName } from './icons.gen';
