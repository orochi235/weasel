/**
 * What a plot's root draws in place of its marks when they stand too close on screen to tell apart: a summary of the
 * values they draw, binned in the plot's own frame, between the axes it keeps. The choice is the view's, by size.
 * Nothing is written to the scene, and no mark is painted to draw it.
 */
import { defaultNodeShapes, nodeShapesOf, type KeepReads, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { mat3 } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import type { PlotMeasure } from './measure';
import { plotHoldOf, plotMarkOf, plotMeasureOf, plotRootOf, plotSizeOf, type PlotRootTrait } from './plotScene';
import { xyFrame, xyLength } from './xychart/compile';
import { XY_SUMMARY_REACH, xySummary } from './xychart/summary';

/** A plot's marks are drawn as a summary while neighbors stand closer than this many device pixels. */
export const PLOT_AGGREGATE_BELOW_PX = 2;
/** The least a bin covers on screen, in device pixels; what it covers is the next power of two up in the plot's units. */
const BIN_PX = 2;
/** The bin sizes kept for one plot in one view: the one drawn, and the one a zoom across a boundary comes back to. */
const KEPT_SIZES = 2;

/** Options for {@link plotShape} and {@link registerPlotShape}. */
export interface PlotShapeOptions {
  /** What the plot's marks were laid out with, so the summary stands between the same axes. Default the one each root
   *  was compiled with ({@link plotMeasureOf}). */
  measure?: PlotMeasure;
}

/** Options for {@link registerPlotShape}. */
export interface RegisterPlotShapeOptions extends PlotShapeOptions {
  /** The one scene whose plots it draws, ahead of one registered for every scene. Default every scene. */
  scene?: object;
}

type Root = { data: unknown; pose: unknown };

/** How far apart neighboring values of `trait`'s chart stand in a box of `size`, laid out with `measure`: the distance
 *  between neighboring slots along the category axis, inside the axes, as the marks stand. `Infinity` for one value or
 *  none, or for a kind whose marks each say something of their own (a slice, a task, a commit), which no summary
 *  stands for. */
function spacingOf(trait: PlotRootTrait, size: { width: number; height: number }, measure: PlotMeasure): number {
  const data = trait.data;
  if (data.kind !== 'xychart' || xyLength(data) < 2) return Infinity;
  const { slots } = xyFrame(data, size, trait.theme, measure).layout;
  const gap = Math.abs(slots[1]! - slots[0]!);
  return gap > 0 ? gap : Infinity;
}

/** {@link spacingOf}, kept for each trait at its last size and measure: the ladder asks on every walk, and laying out the
 *  axes is not free. */
const spacingFor = (() => {
  const last = createPart((_trait: PlotRootTrait): { width: number; height: number; measure: PlotMeasure | null; spacing: number } =>
    ({ width: Number.NaN, height: Number.NaN, measure: null, spacing: Infinity }));
  return (trait: PlotRootTrait, size: { width: number; height: number }, measure: PlotMeasure): number => {
    const kept = last(trait);
    if (kept.width !== size.width || kept.height !== size.height || kept.measure !== measure) {
      Object.assign(kept, { width: size.width, height: size.height, measure, spacing: spacingOf(trait, size, measure) });
    }
    return kept.spacing;
  };
})();

/**
 * Whether the chart `node` roots draws as a summary when shown whole, at `pixelRatio` device pixels to its units:
 * whether its neighboring values stand under {@link PLOT_AGGREGATE_BELOW_PX} device pixels apart there. `false` for a
 * node that roots no plot. A view zoomed in on such a chart past that spacing draws its marks again.
 */
export function plotSummarizes(
  node: { data: unknown; pose: unknown } | undefined,
  { measure, pixelRatio = 1 }: PlotShapeOptions & { pixelRatio?: number } = {},
): boolean {
  const trait = node === undefined ? null : plotRootOf(node);
  if (trait === null) return false;
  return spacingFor(trait, plotSizeOf({ pose: node!.pose }), plotMeasureOf(trait, measure)) * pixelRatio < PLOT_AGGREGATE_BELOW_PX;
}

interface Summary { bin: number; width: number; height: number; commands: DrawCommand[] }

/** Each view's summaries, at most {@link KEPT_SIZES} for a plot, the last drawn first. They go with the view or the plot. */
function createSummaryCache(): (view: object, trait: PlotRootTrait, bin: number, size: { width: number; height: number }, make: () => DrawCommand[]) => DrawCommand[] {
  const plotsOf = createPart((_view: object) => createPart((_trait: object): Summary[] => []));
  return (view, trait, bin, { width, height }, make) => {
    const kept = plotsOf(view)(trait);
    const at = kept.findIndex((s) => s.bin === bin && s.width === width && s.height === height);
    if (at !== 0) {
      kept.unshift(at > 0 ? kept.splice(at, 1)[0]! : { bin, width, height, commands: make() });
      kept.length = Math.min(kept.length, KEPT_SIZES);
    }
    return kept[0]!.commands;
  };
}

const isSeriesMark = (node: { data: unknown } | undefined): boolean => typeof plotMarkOf(node)?.datum?.series === 'number';

/** What a root's children were when last read: the scene's children version then, and those that are no series mark,
 *  in child order. */
interface KeptPlan { version: number; length: number; others: readonly string[] }

/** Each root node's last plan, over every scene and view that draws it. */
const planOf = createPart((_root: object): { plan: KeptPlan | null } => ({ plan: null }));

const othersOf = (children: readonly string[], get: KeepReads<unknown, RectPose>['get']): readonly string[] =>
  children.filter((id) => !isSeriesMark(get(id)));

/** The children a summary is drawn among: every child that is no series mark (the title and axes, and whatever was
 *  added, wherever it stands among the marks), in child order, and any series mark that is selected. The marks' traits
 *  are read again only when the scene's children version for the root moves; a walk whose source keeps none reads them
 *  each frame. */
function keptChildren(node: { id: string }, children: readonly string[], { get, selected, childrenVersion }: KeepReads<unknown, RectPose>): readonly string[] {
  let others: readonly string[];
  if (childrenVersion === undefined) others = othersOf(children, get);
  else {
    const slot = planOf(node);
    if (slot.plan === null || slot.plan.version !== childrenVersion || slot.plan.length !== children.length) {
      slot.plan = { version: childrenVersion, length: children.length, others: othersOf(children, get) };
    }
    others = slot.plan.others;
  }
  const marks = selected.filter((id) => { const n = get(id); return n?.parent === node.id && isSeriesMark(n); });
  if (marks.length === 0) return others;
  const pick = new Set([...others, ...marks]);
  return children.filter((id) => pick.has(id));
}

/** The painter of a plot's root: nothing of its own in full, and a summary of its marks from a distance. */
export function plotShape(opts: PlotShapeOptions = {}): NodeShapeEntry<unknown, RectPose> {
  const summaries = createSummaryCache();
  /** Stands for every render that is no view's frame. */
  const noView = {};
  return {
    id: 'plot:root',
    matches: (node) => plotRootOf(node) !== null,
    paint: () => [],
    ladder: {
      rungs: [
        {
          id: 'aggregate', fromPx: 0, children: 'skip', keeps: keptChildren,
          paint: (node, pose, ctx) => {
            const trait = plotRootOf(node as Root);
            if (trait === null || trait.data.kind !== 'xychart') return [];
            const data = trait.data;
            const bin = 2 ** Math.ceil(Math.log2(BIN_PX / (ctx?.pixelScale || 1)));
            if (!(bin > 0 && Number.isFinite(bin))) return [];
            const size = plotSizeOf({ pose });
            const commands = summaries(ctx?.viewKey ?? noView, trait, bin, size, () => xySummary(data, size, trait.theme, plotMeasureOf(trait, opts.measure), bin, plotHoldOf(trait)));
            return [{ kind: 'group', transform: mat3.translated(mat3.identity(), pose.x, pose.y), children: commands }];
          },
          // The summary is clipped to the plot's area, but its mean line's stroke reaches past it.
          bounds: (_node, pose) => {
            const { width, height } = plotSizeOf({ pose });
            return { x: pose.x - XY_SUMMARY_REACH, y: pose.y - XY_SUMMARY_REACH, width: width + 2 * XY_SUMMARY_REACH, height: height + 2 * XY_SUMMARY_REACH };
          },
        },
        { id: 'full', fromPx: PLOT_AGGREGATE_BELOW_PX },
      ],
      sizeOf: (node, pose) => {
        const trait = plotRootOf(node as Root);
        return trait === null ? Infinity : spacingFor(trait, plotSizeOf({ pose }), plotMeasureOf(trait, opts.measure));
      },
    },
  };
}

/**
 * Register {@link plotShape}, so a plot whose values stand closer than {@link PLOT_AGGREGATE_BELOW_PX} device pixels draws
 * as a summary of them. Returns the disposer. `PlotView` registers it; a host drawing `plotSpecs` on a canvas of its own
 * calls it once, and without it every mark is drawn at any zoom. Calls with one `measure` share a painter, so each may
 * come and go on its own; two measures for every scene at once throw. Calls naming none share the painter that lays
 * each root out with the measure it was compiled with.
 */
export function registerPlotShape({ scene, measure }: RegisterPlotShapeOptions = {}): () => void {
  return (scene ? nodeShapesOf(scene) : defaultNodeShapes).register(measure === undefined ? ownMeasureShape() : shapeFor(measure), { priority: 'high' });
}

const shapeFor = createPart((measure: PlotMeasure) => plotShape({ measure }));
let ownMeasure: NodeShapeEntry<unknown, RectPose> | undefined;
/** The painter that lays each root out with the measure it was compiled with, shared by every call that names none. */
const ownMeasureShape = () => (ownMeasure ??= plotShape());
