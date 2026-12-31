import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Paint } from '@weasel-js/paint';
import { DiagramView, type DiagramViewApi } from '../DiagramView';
import { diagramPages } from '../dataPages';
import { diagramScene } from '../fromData';
import { LOOK_THEME } from './draw';
import { EFFECT_MIN_SCALE } from './EffectChart';
import { addStage, ensureWireIds, nextStageId } from './edit';
import { drawnBoxes, editHandlers, pinShown, stageBoxes } from './editorHandlers';
import { isPart, useEditorPicks } from './editorPicks';
import { clusterStages, nextClusterId, dissolveCluster } from './clusterEdit';
import { useClusterTitle } from './clusterTitle';
import { findRegionTitle } from '../containers/trait';
import { editorScene, type EditorLookOptions } from './editorMapping';
import { applyLookRoutes } from './lookRoutes';
import { createEditorReorderContributions, type ReorderSource } from './editorReorder';
import { createRenameClusterContribution } from './renameClusterAction';
import { useReleaseReplaced } from './releaseReplaced';
import { paintRun } from './run';
import { useRunPortOptions } from './runPorts';
import { freeSpot } from './place';
import type { LanesOptions } from './lanes';
import type { NodeGraphOptions } from './nodeGraph';
import { stageFromType, type EffectStageType } from './stageTypes';
import type { EffectDoc, EffectRun } from './types';
import type { Rect } from '@weasel-js/geom';

/** Which look `EffectEditor` draws in, and that look's options. Keep the
 *  options object's identity steady between renders. */
export type EffectEditorLookProps =
  | { look?: 'nodeGraph'; options?: NodeGraphOptions }
  | { look: 'rack'; options?: EditorLookOptions['rack'] }
  | { look: 'lanes'; options?: LanesOptions };

/** Props for `EffectEditor`. */
export type EffectEditorProps = EffectEditorBaseProps & EffectEditorLookProps;

/** `EffectEditor`'s props apart from its look. */
export interface EffectEditorBaseProps {
  /** The pipeline and where its stages sit. The editor keeps none of it:
   *  every edit comes back through `onChange` and shows once `doc` follows. */
  doc: EffectDoc;
  /** Hears each edit as the doc it makes, and a name for it fit for an undo
   *  entry: 'Move', 'Connect', 'Delete', 'Reconnect', 'Edit route', 'Move label', 'Add stage',
   *  'Reorder', 'Reorder group', 'Reorder lanes', 'Resize group', 'Group', 'Ungroup' or 'Rename group'. */
  onChange: (next: EffectDoc, label: string) => void;
  /** One run of the pipeline, drawn over it as `EffectChart` draws its
   *  `run`, with the stage it is `at` outlined. */
  run?: EffectRun;
  /** A stage id, or null for none. */
  selected?: string | null;
  /** Hears each pick: a stage's id, or `null` for anything else, a wire included; and every stage and cluster
   *  picked, in the order they were, for `EffectEditorApi.cluster`. Cmd-click (Ctrl off macOS) adds one, or
   *  takes it out, and Shift-click picks everything between it and the last one clicked. */
  onSelect?: (stage: string | null, picked: readonly string[]) => void;
  /** A cluster id, or null for none: drawn picked while no stage is. */
  selectedCluster?: string | null;
  /** Hears each pick: a cluster's id, or `null` for anything else. */
  onSelectCluster?: (cluster: string | null) => void;
  /** CSS pixels. Omit both to fill the parent. */
  width?: number;
  height?: number;
  /** The largest scale the fit may use, as `DiagramView`'s. Default 1; raise it to zoom a small
   *  pipeline up to fill its box. */
  maxScale?: number;
  /** Keep the view on the pipeline, as `DiagramView`'s `bounded` does. */
  bounded?: boolean;
  /** When a changed doc refits the view, as `DiagramView`'s `refit`. */
  refit?: 'overflow' | 'always';
  background?: Paint;
  /** A class for the box around the canvas. */
  className?: string;
}

/** What a `ref` on `EffectEditor` holds. */
export interface EffectEditorApi {
  /** Adds a stage of type `type`. Under `nodeGraph` its top-left goes at the
   *  world point under `client` when given, or in the first free spot in view
   *  (`freeSpot`), and like a drag it pins every stage layout placed where it
   *  shows, so nothing moves under it; the other looks place it themselves.
   *  Returns the new stage's id. */
  addStage(type: EffectStageType, client?: { x: number; y: number }): string;
  /** Puts stages and clusters in a new cluster, as `clusterStages` does, and reports it as 'Group'.
   *  Under `nodeGraph` it first pins every stage where it shows, as a drag
   *  does. Returns the new cluster's id, or `null` when no id names a stage or cluster. */
  cluster(ids: readonly string[]): string | null;
  /** Dissolves a cluster, as `dissolveCluster` does, and reports it as 'Ungroup'.
   *  Under `nodeGraph` it first pins every stage where it shows, as a drag does. */
  dissolveCluster(id: string): void;
  /** Opens the field a cluster's title is renamed in, over its title, or above
   *  its box where it has none; a double-click on the title does
   *  the same. Renaming reports 'Rename group'. */
  renameCluster(id: string): void;
  /** The world rect the editor shows, or `null` before it has a size. */
  visible(): Rect | null;
  /** Where a stage, cluster, wire or a part of one is drawn, in client
   *  coordinates, as `DiagramViewApi.rectOf` reads it: `null` for an id the
   *  editor does not draw under its look, or before it mounts. */
  rectOf(id: string): Rect | null;
}

/** The pipeline-mode editor: a look's drawing of an effect pipeline, whose
 *  ports wire output to input, and whose wires and stages reconnect and
 *  delete. Under `nodeGraph` stages drag freely, and each cluster is a titled
 *  box: drag a stage into or out of it, drag the box to carry what it holds,
 *  resize it, or double-click its title to rename it; under `rack` and `lanes` a
 *  stage on the main line drags along it to another place, rewiring the
 *  pipeline, a cluster drags along it by its title, and a double-click on that
 *  title renames it; under `lanes` a lane drags by its header. A selected
 *  wire's route drags under every look: into `routes` under `nodeGraph`, and
 *  into `lookRoutes` under the others, where it holds only while the wire's
 *  ends stay put. A selected wire's label drags under every look into
 *  `labels`, and stays where it was put whatever the look. Every edit is a doc handed to `onChange`. Text paints only in a registered font family,
 *  as with `EffectChart`. */
export const EffectEditor = forwardRef<EffectEditorApi, EffectEditorProps>(function EffectEditor(
  { doc, onChange, run, selected, onSelect, selectedCluster, onSelectCluster, look = 'nodeGraph', options, width, height, maxScale, bounded, refit, background, className },
  ref,
) {
  const built = useMemo(() => editorScene(doc, look, options), [doc, look, options]);
  const drawn = useMemo(() => diagramScene(built.data, built.scene), [built]);
  const specs = useMemo(() => applyLookRoutes(drawn, doc, look, built)
    // Only stages and clusters pick, so a lane or a row is never lit while `onSelect` says none; `pickEdges` makes the wires pickable again.
    .map((s) => (s.pickable === false || isPart(built, s.id as string) ? s : { ...s, pickable: false })), [drawn, built, doc, look]);
  const painted = useMemo(() => paintRun(doc.pipeline, specs, run, built.exits), [doc.pipeline, specs, run, built]);
  useReleaseReplaced(run, painted);
  const portOptions = useRunPortOptions(built.color, doc.pipeline, run);

  const picks = useEditorPicks(built, { selected, selectedCluster, onSelect, onSelectCluster });
  const now = useLatest({ doc, built, specs, drawn, look, options, onChange });
  const view = useRef<DiagramViewApi | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  // The field unmounts with its cluster without blurring, so it never closes itself.
  if (renaming !== null && !doc.pipeline.clusters?.some((g) => g.id === renaming)) setRenaming(null);
  // An edge standing in for several wires, such as rack's arc over a skip, has no one wire an edit could change.
  const pickEdges = useCallback((edge: string) => built.wireOf(edge) !== undefined, [built]);
  const handlers = useMemo(() => editHandlers(() => now.current, picks.unpick, setRenaming), [now, picks.unpick]);
  const ambient = useMemo(() => {
    const source = (): ReorderSource => {
      const { doc: d, built: b, specs: shown, look: l, options: opts, onChange: report } = now.current;
      const boxes = new Map(shown.map((s) => [s.id as string, s.pose as Rect]));
      const lanesFirst = d.laneOrder ?? (l === 'lanes' ? (opts as LanesOptions | undefined)?.lanes : undefined);
      return {
        doc: d, order: b.order, laneOrder: b.laneOrder, boxOf: (id) => boxes.get(id), onChange: report,
        ...(lanesFirst !== undefined ? { lanesFirst } : {}),
      };
    };
    return [...createEditorReorderContributions(source), createRenameClusterContribution(source, setRenaming)];
  }, [now]);

  useImperativeHandle(ref, () => ({
    addStage: (type, client) => {
      const { doc, specs: shown, look: l, options: opts, onChange: report } = now.current;
      const d = ensureWireIds(doc);
      const stage = stageFromType(type, nextStageId(d.pipeline, type.type));
      if (l !== 'nodeGraph') {
        report(addStage(d, stage), 'Add stage');
        return stage.id;
      }
      const pinned = pinShown(d, shown);
      const dropped = client ? view.current?.worldAt(client.x, client.y) : null;
      if (dropped) {
        report(addStage(pinned, stage, dropped), 'Add stage');
      } else {
        const boxes = drawnBoxes(d, shown);
        const alone: EffectDoc = { pipeline: { ...d.pipeline, stages: [stage], wires: [], clusters: [] }, places: {} };
        const size = stageBoxes(alone, drawnSpecs(alone, opts as NodeGraphOptions | undefined)).get(stage.id) ?? { width: 0, height: 0 };
        const at = freeSpot([...boxes.values()], size, view.current?.visible() ?? null);
        report(addStage(pinned, stage, at), 'Add stage');
      }
      return stage.id;
    },
    cluster: (ids) => {
      const { doc: d, specs: shown, look: l, onChange: report } = now.current;
      const base = l === 'nodeGraph' ? pinShown(ensureWireIds(d), shown) : d;
      const next = clusterStages(base, ids);
      if (next === base) return null;
      report(next, 'Group');
      return nextClusterId(base.pipeline);
    },
    dissolveCluster: (id) => {
      const { doc: d, specs: shown, look: l, onChange: report } = now.current;
      if (!d.pipeline.clusters?.some((g) => g.id === id)) return;
      report(dissolveCluster(l === 'nodeGraph' ? pinShown(ensureWireIds(d), shown) : d, id), 'Ungroup');
    },
    renameCluster: (id) => setRenaming(id),
    visible: () => view.current?.visible() ?? null,
    rectOf: (id) => view.current?.rectOf(id) ?? null,
  }), [now]);

  const regionTitle = look === 'nodeGraph' && renaming !== null
    ? findRegionTitle(renaming, specs.filter((spec) => spec.parent === renaming), (spec) => spec.id!, (spec) => spec.data)?.id
    : undefined;
  const title = useClusterTitle(doc, look, renaming, setRenaming, onChange, regionTitle);
  const fill = (look === 'nodeGraph' ? options?.theme ?? LOOK_THEME : LOOK_THEME).page;
  // Keyed on the pages themselves: a drag rebuilds `built.data`, and a new array would rebuild the pages layer.
  const { pages: pageList, pageLayout } = built.data;
  const placed = useMemo(() => diagramPages({ pages: pageList, pageLayout }), [pageList, pageLayout]);
  const pages = useMemo(() => (placed.length > 0 ? { placed, fill } : undefined), [placed, fill]);
  const fittedLook = useRef(look);
  // Each look opens fitted, in the one view, so a pick or an open title field outlives the change. After the view's own
  // effects, which put the new look in the scene.
  useLayoutEffect(() => {
    if (fittedLook.current === look) return;
    fittedLook.current = look;
    view.current?.fit();
  }, [look]);
  return (
    <DiagramView
      ref={view}
      specs={painted}
      width={width}
      height={height}
      minScale={EFFECT_MIN_SCALE}
      {...(maxScale !== undefined ? { maxScale } : {})}
      {...(bounded !== undefined ? { bounded } : {})}
      {...(refit !== undefined ? { refit } : {})}
      anchor="start"
      ports="connect"
      portOptions={portOptions}
      canConnect={handlers.canConnect}
      onConnect={handlers.onConnect}
      onReconnect={handlers.onReconnect}
      onEditRoute={handlers.onEditRoute}
      onMoveLabel={handlers.onMoveLabel}
      onDelete={handlers.onDelete}
      pickEdges={pickEdges}
      {...(look === 'nodeGraph' ? { onEdit: handlers.onEdit } : { ambient })}
      selectionMode="multiple"
      onSelectionChange={picks.pick}
      {...(picks.shown !== undefined ? { selection: picks.shown } : {})}
      {...(pages !== undefined ? { pages } : {})}
      {...(title !== null ? { overlays: title } : {})}
      {...(background !== undefined ? { background } : {})}
      {...(className !== undefined ? { className } : {})}
    />
  );
});

/** The doc as `DiagramView` is handed it. */
function drawnSpecs(doc: EffectDoc, options: NodeGraphOptions | undefined) {
  const built = editorScene(doc, 'nodeGraph', options);
  return diagramScene(built.data, built.scene);
}
