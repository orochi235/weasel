/**
 * Dragging a plot's handle to edit the value behind it. The handle layer
 * claims the press; this action previews every mark the proposed spec
 * redraws, and commits the spec as one edit of the plot's root.
 */
import type { Action, InvocationCtx, NodeId, OngoingHandle, ProposedNode, RectPose, Scene, AnyScene } from '@weasel-js/core';
import type { PlotPoint } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { compilePlot, type PlotData } from '../plotData';
import {
  plotMarkOf, plotMeasureOf, plotRootOf, plotSizeOf, previewPlotTrait, redrawSpecs, replacePlotData, type PlotSceneData, type PlotSpec,
} from '../plotScene';
import { plotEditorOf } from './editors';
import { createPlotFrame, isPlotNodeEditable, plotHandleScratchOf, type PlotFrame } from './handleLayer';
import { redrawnMarks } from './redrawn';

/** The action that drags a plot's handle. */
export const EDIT_PLOT_VALUE_ACTION_ID = 'plot.editValue';

/** A plot edited: the root, and the spec it now holds. */
export interface PlotEdit {
  rootId: string;
  data: PlotData;
}

/** Options for {@link createPlotDragAction}. `toPlot` reads the pointer into the plot; `fromPlot` places the handles,
 *  where `createPlotEditingContribution` hands these on to the handle layer. */
export interface PlotDragOptions extends PlotFrame {
  id?: string;
  /** Default the one each plot's root was compiled with ({@link plotMeasureOf}). */
  measure?: PlotMeasure;
  /** Defaults to {@link replacePlotData} against `deps.scene`, labeled "Edit value". */
  commit?: (edit: PlotEdit, ctx: InvocationCtx) => void;
}

/** What a drag captured at its press, read-only after. */
interface PlotPress {
  rootId: string;
  /** The spec the root held at the press. */
  data: PlotData;
  /** The spec the pointer at a point in the plot's coordinates proposes. */
  propose: (at: PlotPoint) => PlotData;
  /** From the world to the plot's coordinates, the grab offset included. */
  toPlot: (world: PlotPoint) => PlotPoint;
  redraw: (data: PlotData) => PlotSpec<string>[];
  /** The root's data as shown while `data` is proposed: its trait carrying the proposal and the held axis, so the
   *  summary a dense chart paints reads what the marks read. Shown only, never stored. */
  previewRoot: (data: PlotData) => { base: unknown; value: PlotSceneData };
  isCurrent: () => boolean;
  deps: InvocationCtx['deps'];
}

function pressOf(ctx: InvocationCtx, explicit: PlotMeasure | undefined, frame: PlotFrame): PlotPress | null {
  const pressed = plotHandleScratchOf(ctx.drag?.affordance);
  const scene = ctx.deps.scene as AnyScene | undefined;
  const root = pressed === null ? undefined : scene?.get(pressed.rootId as NodeId);
  const trait = plotRootOf(root);
  const mark = plotMarkOf(pressed === null ? undefined : scene?.get(pressed.markId as NodeId));
  const editor = trait && plotEditorOf(trait.data);
  if (pressed === null || scene === undefined || root === undefined || trait === null || mark === null || editor === null) return null;
  const rootId = root.id;
  const markId = pressed.markId as NodeId;
  const measure = plotMeasureOf(trait, explicit);
  const editable = () => isPlotNodeEditable(scene, rootId) && isPlotNodeEditable(scene, markId)
    && scene.get(markId)?.parent === rootId;
  if (!editable()) return null;
  const size = plotSizeOf(root);
  const isCurrent = () => {
    const current = scene.get(rootId);
    if (current === undefined || plotRootOf(current) !== trait || !editable()) return false;
    const { width, height } = plotSizeOf(current);
    return width === size.width && height === size.height;
  };
  const propose = editor.drag(trait.data, mark, size, trait.theme, measure, pressed.part);
  if (propose === null) return null;
  const hold = editor.hold?.(trait.data);
  const { toPlot } = createPlotFrame(scene, frame);
  const at = (w: PlotPoint) => toPlot(w, pressed.rootId);
  // The grab offset is taken in the plot, so it holds however the frame maps the world onto it.
  const handle = at(pressed.at);
  const start = at(ctx.drag?.start ?? ctx.world);
  const grab = { x: handle.x - start.x, y: handle.y - start.y };
  return {
    rootId: pressed.rootId,
    data: trait.data,
    propose,
    toPlot: (w) => { const p = at(w); return { x: p.x + grab.x, y: p.y + grab.y }; },
    // Drawn on the axis the pointer is read through, held from the press; the commit fits it afresh.
    redraw: (data) => redrawSpecs(scene, pressed.rootId, compilePlot(data, size, trait.theme, measure, hold)),
    previewRoot: (data) => {
      const base = scene.get(rootId)?.data;
      return { base, value: { ...(base as object), plot: previewPlotTrait(trait, data, measure, hold) } };
    },
    isCurrent,
    deps: ctx.deps,
  };
}

/** The default commit: the spec into the root, its marks rebuilt, as one history entry, "Edit value". */
export function commitPlotToScene(edit: PlotEdit, ctx: InvocationCtx, measure?: PlotMeasure): void {
  const scene = ctx.deps.scene as AnyScene | undefined;
  if (scene === undefined || plotRootOf(scene.get(edit.rootId as NodeId)) === null) return;
  replacePlotData(scene as Scene<unknown, string, RectPose>, edit.rootId, edit.data, { label: 'Edit value', ...(measure ? { measure } : {}) });
}

/** The `plot.editValue` action: an ongoing drag that moves one value of a plot, previewing the marks it redraws. */
export function createPlotDragAction(opts: PlotDragOptions = {}): Action {
  const measure = opts.measure;
  const commit = opts.commit ?? ((edit: PlotEdit, ctx: InvocationCtx) => commitPlotToScene(edit, ctx, measure));
  return {
    id: opts.id ?? EDIT_PLOT_VALUE_ACTION_ID,
    label: 'Edit value',
    group: 'plot',
    requires: ['scene'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const p = pressOf(ctx, measure, opts);
        if (p === null) return {};
        // Null until the pointer moves, so a still click commits nothing.
        let next: PlotData | null = null;
        let shown = new Map<string, PlotSpec<string>>();
        // The marks the proposed spec no longer draws, each shown with its trait and nothing to paint.
        let dropped = new Map<string, PlotSceneData>();
        // The marks only the proposed spec draws.
        let added: ProposedNode[] = [];
        // The root, shown with the proposal so the summary it paints when dense follows the drag.
        let bases = new Map<string, unknown>();
        let rootShown: ReturnType<PlotPress['previewRoot']> | undefined;
        let open = true;
        const scene = ctx.deps.scene as AnyScene;
        const previewing = () => (open && next !== null && p.isCurrent() ? shown : null);
        return {
          kind: 'plot-drag-value',
          onMove(moveCtx: InvocationCtx): void {
            if (!p.isCurrent()) return;
            next = p.propose(p.toPlot(moveCtx.world));
            ({ shown, dropped, added } = redrawnMarks(scene, p.rootId, p.redraw(next)));
            rootShown = p.previewRoot(next);
            bases = new Map();
            for (const id of shown.keys()) bases.set(id, scene.get(id as NodeId)?.data);
            for (const id of dropped.keys()) bases.set(id, scene.get(id as NodeId)?.data);
          },
          previewIds: () => {
            const specs = previewing();
            return specs === null ? null : [...specs.keys(), ...dropped.keys(), p.rootId];
          },
          previewPose: (id) => previewing()?.get(id)?.pose ?? null,
          previewData: (id) => {
            if (previewing() === null) return undefined;
            if (id === p.rootId) return rootShown;
            const value = shown.get(id)?.data ?? dropped.get(id);
            return value === undefined ? undefined : { base: bases.get(id), value };
          },
          previewAdds: () => (previewing() === null ? null : added),
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            open = false;
            if (reason !== 'commit' || next === null || !p.isCurrent()) return;
            const data = p.propose(p.toPlot(endCtx.world));
            if (data !== p.data) commit({ rootId: p.rootId, data }, { ...endCtx, deps: p.deps });
          },
        };
      },
    },
    enabled: () => true as const,
  };
}
