/**
 * A plot in a scene: one root node holding the spec, its marks plain
 * children that `replacePlotData` rebuilds from it (not derived nodes). An edit replaces the spec and rebuilds the marks
 * as one undo entry.
 */
import {
  statedFields, type AddNodeSpec, type RectPose, type Scene, type SceneNode, type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { defaultCommitAdapter } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';
import type { PlotMark, PlotMarkData, PlotMarkTrait } from './marks/types';
import { textMeasure, type PlotMeasure } from './measure';
import { compilePlot, type PlotData } from './plotData';
import { PLOT_THEME, type PlotTheme } from './theme';
import type { Rect } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import type { PlotHold } from './hold';

/** What a plot's root node keeps: the spec, and the theme its marks were drawn in. */
export interface PlotRootTrait {
  data: PlotData;
  theme: PlotTheme;
}

/** A plot root's scene data. */
export interface PlotRootData {
  plot: PlotRootTrait;
}

/** The data of any node a plot puts in a scene. */
export type PlotSceneData = PlotRootData | PlotMarkData;

/** The measure each root trait was compiled with, beside it rather than in it, since the trait is saved and copied and a
 *  function is neither. Undo restores an older trait object, and its measure with it. */
const compiledWith = createPart((_trait: PlotRootTrait): { measure?: PlotMeasure } => ({}));

/** The measure to lay out plot root trait `trait` with: `explicit` where given, else the one {@link plotSpecs} or
 *  {@link replacePlotData} compiled the trait with, else {@link textMeasure}. A pasted or reloaded root's trait is a new
 *  object and has none of its own. Every reader of a root's layout (a redraw, a resize, a drag, a text edit, the summary)
 *  resolves its measure here. */
export function plotMeasureOf(trait: PlotRootTrait | null, explicit?: PlotMeasure): PlotMeasure {
  return explicit ?? (trait === null ? undefined : compiledWith(trait).measure) ?? textMeasure;
}

/** `trait`, recorded as compiled with `measure` when one is given. */
function withMeasure(trait: PlotRootTrait, measure: PlotMeasure | undefined): PlotRootTrait {
  if (measure !== undefined && measure !== textMeasure) compiledWith(trait).measure = measure;
  return trait;
}

/** The axis a drag's previewed trait is laid out on, held from the press, beside the trait as its measure is. */
const heldWith = createPart((_trait: PlotRootTrait): { hold?: PlotHold } => ({}));

/** The hold a drag's preview laid trait `trait` out on, or undefined for any trait the scene stores. */
export const plotHoldOf = (trait: PlotRootTrait): PlotHold | undefined => heldWith(trait).hold;

/** The trait a drag previews for root trait `trait` while it proposes `data`: laid out with `measure`, on `hold` where
 *  given, so whatever paints the root (the summary) reads the proposal as the marks do. It is shown, never stored: the
 *  commit writes a trait of its own through {@link replacePlotData}. */
export function previewPlotTrait(trait: PlotRootTrait, data: PlotData, measure: PlotMeasure, hold: PlotHold | undefined): PlotRootTrait {
  const next = withMeasure({ data, theme: trait.theme }, measure);
  if (hold !== undefined) heldWith(next).hold = hold;
  return next;
}

/** A scene node spec, as {@link plotSpecs} returns them. */
export type PlotSpec<TLayer extends string = 'main'> = AddNodeSpec<PlotSceneData, TLayer, RectPose>;

/** Options for {@link plotSpecs}. */
export interface PlotSpecsOptions<TLayer extends string = 'main'> {
  /** The root's id. Default `'plot'`. */
  id?: string;
  /** The box the plot fills, in `parent`'s frame when one is given. */
  box: Rect;
  /** The node the root goes under, such as a page or a group; a top-level root by default. */
  parent?: string;
  /** Default `'main'`. */
  layer?: TLayer;
  /** Default {@link PLOT_THEME}. */
  theme?: PlotTheme;
  /** Default {@link textMeasure}. The root's trait keeps it, so a later redraw, resize, drag or text edit given no
   *  measure lays out with it again ({@link plotMeasureOf}). */
  measure?: PlotMeasure;
}

/** The trait a plot root's data carries, or `null` for any other node. */
export function plotRootOf(node: { data: unknown } | undefined): PlotRootTrait | null {
  const plot = (node?.data as { plot?: PlotRootTrait } | null | undefined)?.plot;
  return plot !== undefined && plot !== null && typeof plot === 'object' && typeof plot.data?.kind === 'string' ? plot : null;
}

/** The trait a plot mark's data carries, or `null` for any other node. */
export function plotMarkOf(node: { data: unknown } | undefined): PlotMarkTrait | null {
  const mark = (node?.data as { plotMark?: PlotMarkTrait } | null | undefined)?.plotMark;
  return mark !== undefined && mark !== null && typeof mark.kind === 'string' ? mark : null;
}

/** The id of the mark keyed `key` under the root `rootId`, as {@link markSpecs} names it. */
export const plotMarkId = (rootId: string, key: string): string => `${rootId}/${key}`;

/** The key of the plot mark `node` within its plot, whatever its id: its trait's, or, for a mark drawn before marks
 *  kept their key, the part of its id {@link plotMarkId} put after its parent's. `null` for any other node. */
export function plotMarkKeyOf(node: { id: string; parent?: string | null; data: unknown } | undefined): string | null {
  const trait = plotMarkOf(node);
  if (trait === null || node === undefined) return null;
  if (trait.key !== undefined) return trait.key;
  const prefix = node.parent == null ? null : `${node.parent}/`;
  return prefix !== null && node.id.startsWith(prefix) ? node.id.slice(prefix.length) : null;
}

/** `marks` as children of the root `rootId`, in its frame, each trait keeping its mark's key. */
export function markSpecs<TLayer extends string>(rootId: string, layer: TLayer, marks: readonly PlotMark[]): PlotSpec<TLayer>[] {
  return marks.map((m) => ({
    kind: 'mark', id: plotMarkId(rootId, m.key) as NodeId, parent: rootId as NodeId, layer,
    pose: { x: m.pose.x, y: m.pose.y, width: m.pose.width, height: m.pose.height, ...(m.pose.rotation ? { rotation: m.pose.rotation } : {}) },
    data: { ...m.data, plotMark: { ...m.data.plotMark, key: m.key } },
  }));
}

/** `marks` as {@link markSpecs} makes them to redraw the plot root `rootId`: each hidden, locked, or passed over by
 *  picking as the mark of its key is now. */
export function redrawSpecs(scene: AnyScene, rootId: string, marks: readonly PlotMark[]): PlotSpec<string>[] {
  const { node } = rootTrait(scene, rootId);
  const flags = new Map<string, Pick<AddNodeSpec<unknown, string, RectPose>, 'hidden' | 'locked' | 'pickable'>>();
  for (const id of scene.childrenOf(node.id)) {
    const old = scene.get(id)!;
    const key = plotMarkKeyOf(old);
    if (key === null) continue;
    const { hidden, locked, pickable } = statedFields(old);
    if (hidden || locked || pickable === false) {
      flags.set(key, { ...(hidden && { hidden }), ...(locked && { locked }), ...(pickable === false && { pickable }) });
    }
  }
  return markSpecs(rootId, node.layer, marks).map((spec, i) => ({ ...spec, ...flags.get(marks[i]!.key) }));
}

/** The nodes a plot of `data` is: its root, a group filling `box`, then each mark under it, in drawing order. */
export function plotSpecs<TLayer extends string = 'main'>(data: PlotData, opts: PlotSpecsOptions<TLayer>): PlotSpec<TLayer>[] {
  const id = opts.id ?? 'plot';
  const layer = (opts.layer ?? 'main') as TLayer;
  const theme = opts.theme ?? PLOT_THEME;
  const { x, y, width, height } = opts.box;
  const marks = compilePlot(data, { width, height }, theme, opts.measure ?? textMeasure);
  const root: PlotSpec<TLayer> = {
    kind: 'group', id: id as NodeId, layer, pose: { x, y, width, height }, data: { plot: withMeasure({ data, theme }, opts.measure) },
    ...(opts.parent !== undefined ? { parent: opts.parent as NodeId } : {}),
  };
  return [root, ...markSpecs(id, layer, marks)];
}

/** Options for {@link replacePlotData}. */
export interface ReplacePlotOptions {
  /** The undo entry's label. Default `'Edit chart'`. */
  label?: string;
  /** Draw in this theme from now on. Default the one the root keeps. */
  theme?: PlotTheme;
  /** Lay out with this measure from now on. Default the one the root's trait was compiled with ({@link plotMeasureOf}),
   *  which a pasted or reloaded root does not have: pass it again there. */
  measure?: PlotMeasure;
}

/** The plot root `rootId`'s trait. Throws when `rootId` is not one. */
function rootTrait(scene: AnyScene, rootId: string): { node: NonNullable<ReturnType<AnyScene['get']>>; trait: PlotRootTrait } {
  const node = scene.get(rootId as NodeId);
  const trait = plotRootOf(node);
  if (node === undefined || trait === null) throw new Error(`"${rootId}" is not a plot root`);
  return { node, trait };
}

/** The size of the box a plot root's marks are compiled into: its rect pose's own, unrotated. */
export function plotSizeOf(root: { pose: unknown }): { width: number; height: number } {
  const { width, height } = root.pose as RectPose;
  return { width, height };
}

/** One place among a plot root's children once its marks are redrawn: a child that is no mark, which stays, or the
 *  redrawn mark at `mark` in compile order. */
export type PlotChildSlot = { child: string } | { mark: number };

/**
 * The order of plot root `rootId`'s children once its marks are redrawn as `keys`, in compile order. Old and new marks
 * match by key ({@link plotMarkKeyOf}). Each child that is no mark stays directly above the nearest mark before it whose
 * key survives, or below every mark when none does; the new marks keep compile order, and the other children keep their
 * order among themselves (one whose mark the redraw moves below an earlier child's waits for that child). Every redraw
 * places by this, the commit ({@link plotMarkOps}) and a drag's or resize's preview alike.
 */
export function plotRedrawOrder(scene: AnyScene, rootId: string, keys: readonly string[]): PlotChildSlot[] {
  const wanted = new Set(keys);
  const waiting: { id: string; after: string | null }[] = [];
  let after: string | null = null;
  for (const id of scene.childrenOf(rootId as NodeId)) {
    const node = scene.get(id);
    if (plotMarkOf(node) === null) waiting.push({ id, after });
    else {
      const key = plotMarkKeyOf(node);
      if (key !== null && wanted.has(key)) after = key;
    }
  }
  const out: PlotChildSlot[] = [];
  const placed = new Set<string>();
  let next = 0;
  const flush = () => {
    while (next < waiting.length && (waiting[next]!.after === null || placed.has(waiting[next]!.after!))) out.push({ child: waiting[next++]!.id });
  };
  flush();
  keys.forEach((key, mark) => {
    out.push({ mark });
    placed.add(key);
    flush();
  });
  return out;
}

/** `wanted`, or when `taken` says another node holds it, the first `wanted~2`, `wanted~3`, … it does not. Node ids are
 *  scene-wide, so a mark's id can be held by a node that is not the mark of its key; the mark's trait keeps its key. */
export function freePlotId(wanted: string, taken: (id: string) => boolean): string {
  if (!taken(wanted)) return wanted;
  let n = 2;
  while (taken(`${wanted}~${n}`)) n++;
  return `${wanted}~${n}`;
}

/** The ops that replace the marks of plot root `rootId` with `marks`, as one batch labeled `label`: the new marks placed
 *  among the root's other children as {@link plotRedrawOrder} says, each keeping the flags of the mark it replaces, and
 *  each under its own id unless a node the redraw keeps holds it, when it takes a free one ({@link freePlotId}). */
export function plotMarkOps(scene: AnyScene, rootId: string, marks: readonly PlotMark[], label: string): Op[] {
  const { node } = rootTrait(scene, rootId);
  const order = plotRedrawOrder(scene, rootId, marks.map((m) => m.key));
  const old = scene.childrenOf(node.id).filter((id) => plotMarkOf(scene.get(id)) !== null);
  const released = new Set<string>(old);
  const out: Op[] = old.flatMap((id) => {
    const mark = scene.get(id)!;
    const remove = ops.deleteNode(scene, mark, label);
    // A scene refuses to remove a locked node.
    return mark.locked === true ? [ops.setLocked({ id, from: true, to: false, label }), remove] : [remove];
  });
  const specs = redrawSpecs(scene, rootId, marks);
  const reserved = new Set(specs.map((spec) => spec.id as string));
  const held = (id: string) => scene.get(id as NodeId) !== undefined && !released.has(id);
  for (const spec of specs) {
    if (!held(spec.id as string)) continue;
    const id = freePlotId(spec.id as string, (c) => held(c) || reserved.has(c));
    reserved.add(id);
    spec.id = id as NodeId;
  }
  order.forEach((slot, i) => {
    if ('mark' in slot) out.push(ops.insertNode(specs[slot.mark] as unknown as SceneNode<unknown, string, unknown>, i, label));
  });
  return out;
}

/** Replaces the spec of the plot rooted at `rootId` with `data` and rebuilds its marks, as one undo entry; the root's
 *  other children stay, each above the mark it was above ({@link plotRedrawOrder}). A plot root is rect-posed, as {@link plotSpecs} makes
 *  it, so `scene` is one of rect poses. */
export function replacePlotData<TData, TLayer extends string>(
  scene: Scene<TData, TLayer, RectPose>, rootId: string, data: PlotData, opts: ReplacePlotOptions = {},
): void {
  const s = scene as unknown as AnyScene;
  const { node, trait } = rootTrait(s, rootId);
  const theme = opts.theme ?? trait.theme;
  const label = opts.label ?? 'Edit chart';
  const measure = plotMeasureOf(trait, opts.measure);
  const marks = compilePlot(data, plotSizeOf(node), theme, measure);
  s.batch(label, () => {
    s.update(node.id, { data: { ...(node.data as object), plot: withMeasure({ data, theme }, measure) } });
    // Applied in place rather than through `applyBatch`, so a redraw inside `untracked` takes them too; the batch
    // records their writes either way.
    const adapter = defaultCommitAdapter(s);
    for (const op of plotMarkOps(s, rootId, marks, label)) op.apply(adapter);
  });
}

/** The id of the plot root `id` is, or is a mark of; `null` for a node outside every plot. */
export function plotRootContaining(scene: AnyScene, id: string): NodeId | null {
  const node = scene.get(id as NodeId);
  if (node === undefined) return null;
  if (plotRootOf(node) !== null) return node.id;
  const parent = plotMarkOf(node) !== null ? node.parent : null;
  return parent !== null && parent !== undefined && plotRootOf(scene.get(parent)) !== null ? parent : null;
}

/** Every plot root in `scene`, in render order. */
export function plotRootsIn(scene: AnyScene): NodeId[] {
  return scene.renderOrderNodes().filter((n) => plotRootOf(n) !== null).map((n) => n.id);
}
