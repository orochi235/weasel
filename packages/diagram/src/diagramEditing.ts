/**
 * What `DiagramView` installs for each editing callback it is handed. Every
 * action keeps its gesture and swaps its commit for one that reports a data
 * edit, so the host changes its data and the view follows through the specs.
 */
import {
  createDragPanContribution, type Contribution, type FeaturePreset, type RectPose, type SurfaceContribution,
  type AnyScene,
} from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { Action, ActionsProp } from '@weasel-js/routing';
import { useMemo } from 'react';
import { isBodyEnd } from './connectTargets';
import { diagramContainerOf, regionTitleId } from './containers/trait';
import { createDiagramLabelsContribution, createDiagramPortsContribution, createDiagramWaypointsContribution } from './contribution';
import { createEditEdgeLabelAction, editEdgeLabelBinding, labelEndOf } from './edgeLabel';
import { diagramEdgeOf } from './edgeTrait';
import { DEFAULT_DATA_ROUTER, isDiagramRouter } from './dataEdges';
import type { DiagramSpec } from './dataTypes';
import type { ParticipantSource } from './portAffordance';
import { createPortLayer } from './portLayer';
import { createDiagramEdgeEndsContribution, type EndChange } from './reconnect';
import { createClusterReorderPreset } from './clusterReorder';
import { regionEditing } from './regionEditing';
import type { ContainerEdit } from './regionSync';
import { dataKeyReader } from './trait';
import { worldWith } from './worldWith';
import type { LabelEdit } from './moveLabelAction';
import type { DeleteReport, DiagramViewProps, LabelMove, NodeResize, ReconnectChange } from './diagramViewProps';
import { createDiagramSequenceContribution } from './sequence/actions';
import type { SequenceEdit } from './sequence/commit';
import { createSequenceDeleteAction } from './sequence/select';
import { createResizeAction, createDeleteAction } from '@weasel-js/editing';

export function labelMoveOf({ edgeId, labelId, placement }: LabelEdit): LabelMove {
  const end = labelEndOf(edgeId, labelId);
  return { edge: edgeId, placement, ...(end !== null ? { end } : {}) };
}

const AMBIENT = [createDragPanContribution()];
// A drag on empty canvas pans: the select tool's marquee would outrank the ambient pan.
const NO_MARQUEE = { areaSelect: null };

/** `id`, a region, and every node and region inside it, into `out`. */
function regionAndMembers(scene: AnyScene, id: string, out: Set<string>): void {
  out.add(id);
  membersIn(scene, id, out);
}

/** Every node and region under `id`, into `out`, through any plain group between them. */
function membersIn(scene: AnyScene, id: string, out: Set<string>): void {
  const title = regionTitleId(scene, id);
  for (const child of scene.childrenOf(id as never)) {
    const node = scene.get(child);
    if (node === undefined || child === title) continue;
    if (diagramContainerOf(node) !== null) regionAndMembers(scene, child, out);
    else if (dataKeyReader(node) !== null) out.add(child);
    else if (node.kind === 'group') membersIn(scene, child, out);
  }
}

/**
 * The data a delete of `ids` takes: the selected nodes and clusters, every
 * container, pool, lane, or plain group with what it holds, and every edge selected or
 * ending on one of them. Not `removalClosure`: a cluster depends on its
 * members, and deleting a member leaves the cluster standing.
 */
export function removedData(scene: AnyScene, ids: readonly string[]): DeleteReport {
  const nodes = new Set<string>();
  const edges = new Set<string>();
  for (const id of ids) {
    const node = scene.get(id as never);
    if (node === undefined) continue;
    if (diagramEdgeOf(node) !== null) edges.add(id);
    else if (diagramContainerOf(node) !== null) regionAndMembers(scene, id, nodes);
    else if (dataKeyReader(node) !== null) nodes.add(id);
    else if (node.kind === 'group') membersIn(scene, id, nodes);
  }
  for (const node of scene.renderOrderNodes()) {
    const ends = node.dependsOn;
    if (diagramEdgeOf(node) !== null && Array.isArray(ends) && ends.some((end) => nodes.has(end))) edges.add(node.id);
  }
  return { nodes: [...nodes], edges: [...edges] };
}

/** Core's `delete`, reporting what it would remove instead of removing it. */
export function createReportDeleteAction(report: (removed: DeleteReport) => void): Action {
  return createDeleteAction({
    commit: (ids, deps) => {
      if (deps.scene === undefined) return;
      const removed = removedData(deps.scene as AnyScene, ids);
      if (removed.nodes.length > 0 || removed.edges.length > 0) report(removed);
    },
  });
}

/** Core's `delete` on a view drawing sequences: a sequence's parts are reported as its edit, anything else as `onDelete` would. */
function sequenceDeleteAction(
  scene: AnyScene, edit: (edit: SequenceEdit) => void, report: ((removed: DeleteReport) => void) | null,
): Action {
  return createSequenceDeleteAction({
    commit: edit,
    others: (ids) => {
      const removed = removedData(scene, ids);
      if (report !== null && (removed.nodes.length > 0 || removed.edges.length > 0)) report(removed);
    },
  });
}

/** The world boxes a resize leaves the `picked` nodes in, from the stored poses it would write: a
 *  container's or pool's as a box edit, any other's as a node resize. */
export function resizeReports(
  scene: AnyScene, poses: ReadonlyMap<string, unknown>, picked: ReadonlySet<string>,
): { resizes: NodeResize[]; boxes: ContainerEdit[] } {
  const at = worldWith(scene, poses);
  const resizes: NodeResize[] = [];
  const boxes: ContainerEdit[] = [];
  for (const id of poses.keys()) {
    const node = scene.get(id as never);
    if (!picked.has(id) || node === undefined) continue;
    const { x, y, width, height } = at(id) as RectPose;
    if (diagramContainerOf(node) !== null) boxes.push({ kind: 'box', id, box: { x, y, width, height } });
    else resizes.push({ id, x, y, width, height });
  }
  return { resizes, boxes };
}

/** Core's `resize`, reporting the selected boxes it would leave instead of writing them, in world: a
 *  container's or pool's to `region` as a box edit, any other's to `report`. */
export function createReportResizeAction(
  report: ((resizes: readonly NodeResize[]) => void) | undefined,
  region?: (edit: ContainerEdit) => void,
): Action {
  return createResizeAction({
    commit: (poses, deps) => {
      if (deps.scene === undefined) return;
      const { resizes, boxes } = resizeReports(deps.scene as AnyScene, poses as ReadonlyMap<string, unknown>, new Set(deps.operands?.get() ?? []));
      for (const box of boxes) region?.(box);
      if (resizes.length > 0) report?.(resizes);
    },
  });
}

export const reconnectChangeOf =({ edgeId, end, target }: EndChange): ReconnectChange => ({
  edge: edgeId,
  end,
  node: target.nodeId,
  ...(isBodyEnd(target) ? {} : { port: target.id }),
});

/** `specs` with every edge pickable, so a click selects it, or with only those `picks` answers true for. */
export function withPickableEdges(specs: readonly DiagramSpec[], picks: (edge: string) => boolean = () => true): DiagramSpec[] {
  return specs.map((s) => (diagramEdgeOf(s) !== null ? { ...s, pickable: picks(s.id as string) } : s));
}

type EditingProps = Pick<
  DiagramViewProps,
  'onConnect' | 'onReconnect' | 'onEditRoute' | 'onDelete' | 'onEditLabel' | 'onMoveLabel' | 'onReorder' | 'onResize' | 'onEditContainer' | 'onMove'
  | 'onEditSequence'
  | 'connectBodies' | 'canConnect' | 'portOptions' | 'ambient'
>;

export interface DiagramEditing {
  /** The entries' layers register in this order: the last is hit first. */
  ambient: readonly SurfaceContribution[];
  /** Presets to pass in `features`, beside the view's own. */
  presets: readonly FeaturePreset[];
  actions: ActionsProp;
}

export function useDiagramEditing(
  props: EditingProps & {
    scene: AnyScene; source: ParticipantSource<RectPose>; selected: () => readonly string[]; mode: 'connect' | 'show' | 'none';
  },
): DiagramEditing {
  const { scene, source, selected, mode, canConnect, portOptions, connectBodies } = props;
  const report = useLatest(props);
  const reconnects = props.onReconnect !== undefined;
  const routes = props.onEditRoute !== undefined;
  const labels = props.onEditLabel !== undefined;
  const labelMoves = props.onMoveLabel !== undefined;
  const deletes = props.onDelete !== undefined;
  const reorders = props.onReorder !== undefined;
  const resizes = props.onResize !== undefined;
  const regionEdits = props.onEditContainer !== undefined;
  const sequences = props.onEditSequence !== undefined;

  // A host without types can still name a router no `DataEdge` can; it counts as none named.
  const router = portOptions?.router !== undefined && isDiagramRouter(portOptions.router) ? portOptions.router : undefined;
  const ports = useMemo(() => mode === 'connect'
    ? createDiagramPortsContribution<RectPose>({
        ...portOptions,
        // Unset, the preview draws the router `diagramScene` gives an edge that names none.
        router: router ?? DEFAULT_DATA_ROUTER,
        participants: source,
        bodies: connectBodies === true,
        ...(canConnect ? { canConnect } : {}),
        commit: ({ from, to }) => report.current.onConnect?.({
          from: from.nodeId,
          ...(isBodyEnd(from) ? {} : { fromPort: from.id }),
          to: to.nodeId,
          ...(isBodyEnd(to) ? {} : { toPort: to.id }),
          ...(router !== undefined ? { router } : {}),
        }),
      })
    : null, [mode, source, canConnect, portOptions, router, connectBodies, report]);
  // A registered layer with no `hitTest` is painted and claims no press.
  const shown = useMemo((): SurfaceContribution | null => {
    if (mode !== 'show') return null;
    const { hitTest: _hitTest, ...paintOnly } = createPortLayer<RectPose>(source, portOptions);
    return { id: 'weasel-diagram-ports-shown', eligibility: { always: true }, layers: [paintOnly] };
  }, [mode, source, portOptions]);
  const ends = useMemo(() => reconnects
    ? createDiagramEdgeEndsContribution<RectPose>({
        participants: source,
        selected,
        bodies: connectBodies === true,
        ...(canConnect ? { canConnect } : {}),
        ...(portOptions?.snapRadius !== undefined ? { snapRadius: portOptions.snapRadius } : {}),
        ...(portOptions?.showsPort ? { showsPort: portOptions.showsPort } : {}),
        commit: (change) => report.current.onReconnect?.(reconnectChangeOf(change)),
      })
    : null, [reconnects, source, selected, connectBodies, canConnect, portOptions, report]);
  const route = useMemo(() => routes
    ? createDiagramWaypointsContribution<RectPose>({
        participants: source,
        selected,
        commit: ({ edgeId, waypoints }) => report.current.onEditRoute?.({ edge: edgeId, waypoints }),
      })
    : null, [routes, source, selected, report]);
  const labelDrag = useMemo(() => labelMoves
    ? createDiagramLabelsContribution({
        scene,
        selected,
        commit: (edit) => report.current.onMoveLabel?.(labelMoveOf(edit)),
      })
    : null, [labelMoves, scene, selected, report]);
  const label = useMemo((): Contribution | null => labels
    ? {
        id: 'weasel-diagram-edge-label',
        eligibility: { always: true },
        actions: [createEditEdgeLabelAction({
          commit: (edgeId, _ctx, labelId) => {
            const end = labelEndOf(edgeId, labelId);
            if (end === null) report.current.onEditLabel?.(edgeId);
            else report.current.onEditLabel?.(edgeId, end);
          },
        })],
        bindings: [editEdgeLabelBinding()],
      }
    : null, [labels, report]);
  const reorder = useMemo(
    () => (reorders ? createClusterReorderPreset((change) => report.current.onReorder?.(change)) : null),
    [reorders, report],
  );
  const regions = useMemo(() => (regionEdits ? regionEditing(scene, selected, report) : null), [regionEdits, scene, selected, report]);
  const sequence = useMemo(
    () => (sequences ? createDiagramSequenceContribution({ scene, commit: (edit) => report.current.onEditSequence?.(edit) }) : null),
    [sequences, scene, report],
  );
  const actions = useMemo(() => ({
    ...NO_MARQUEE,
    ...(sequences
      ? { delete: sequenceDeleteAction(scene, (edit) => report.current.onEditSequence?.(edit), deletes ? (r) => report.current.onDelete?.(r) : null) }
      : deletes ? { delete: createReportDeleteAction((r) => report.current.onDelete?.(r)) } : {}),
    ...(resizes || regionEdits
      ? { resize: createReportResizeAction((r) => report.current.onResize?.(r), (e) => report.current.onEditContainer?.(e)) }
      : {}),
  }), [deletes, sequences, scene, resizes, regionEdits, report]);

  const extra = props.ambient;
  const ambient = useMemo(() => [
    ...AMBIENT,
    // In hit order, the last hit first: edge ends after ports and routes, since an edge's end sits on a port and
    // beside a route handle, and a sequence's parts last.
    ...(regions ?? []),
    ...[labelDrag, ports ?? shown, route, ends, sequence, label].filter((c): c is SurfaceContribution => c != null),
    ...(extra ?? []),
  ], [ports, shown, route, ends, labelDrag, label, sequence, regions, extra]);
  const presets = useMemo(() => (reorder === null ? [] : [reorder]), [reorder]);
  return { ambient, presets, actions };
}
