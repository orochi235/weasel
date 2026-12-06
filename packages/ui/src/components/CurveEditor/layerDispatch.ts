import { publishLayer, type LayerEntry } from './layerHost';
import type { LayerCtx, LayerGesture, ModelPoint, PlotPoint } from './layerTypes';

/** One layer's committed edit: what it published, and the state it began from. */
export interface LayerEdit {
  entry: LayerEntry;
  next: unknown;
  prev: unknown;
}

/** Where a press or a context menu landed, in both spaces. */
export interface LayerPoint {
  plot: PlotPoint;
  model: ModelPoint;
}

/**
 * The `commit` a layer's handler is handed, and the edit it leaves behind. A commit is published as it is made, so
 * a layer drawing a one-shot edit and a gesture's first frame alike show it at once.
 */
function committer(entry: LayerEntry, prev: unknown) {
  let edit: LayerEdit | null = null;
  return {
    commit(next: unknown) {
      edit = { entry, next, prev };
      publishLayer(entry, next);
    },
    edit: (): LayerEdit | null => edit,
  };
}

/**
 * Offer a context-menu gesture to the topmost layer claiming the point, and
 * return the edit it committed, if any. The edit's state is published as it is committed, as a pointer edit's is.
 */
export function dispatchContextMenu(
  layers: readonly LayerEntry[],
  at: LayerPoint,
  e: MouseEvent,
  ctx: LayerCtx,
): LayerEdit | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    const { layer, state } = entry;
    const hit = layer.hitTest?.(state, at.plot, ctx);
    if (!hit) continue;
    const c = committer(entry, state);
    layer.onContextMenu?.(state, hit, e, ctx, { ...at, commit: c.commit });
    return c.edit();
  }
  return null;
}

/** What a press did: the layer that took it, the gesture it started, and the edit it committed on the way. */
export interface PressOutcome {
  entry: LayerEntry;
  /** A layer's hit test claimed the point; otherwise a layer took it as a press in empty space. */
  claimed: boolean;
  gesture: LayerGesture<unknown> | null;
  edit: LayerEdit | null;
}

/** Whether `p` lies on the drawn plot: a plot sized unlike its CSS box leaves margins around it. */
function onPlot(p: PlotPoint, ctx: LayerCtx): boolean {
  return p.x >= 0 && p.y >= 0 && p.x <= ctx.plotSize.width && p.y <= ctx.plotSize.height;
}

/**
 * Offer a press to the topmost layer claiming the point, which takes it whatever it does with it. With no claim,
 * each layer is offered it as a press in empty space, top to bottom, until one starts a gesture or commits an edit;
 * a press off the drawn plot is in no space a layer owns.
 */
export function dispatchPress(
  layers: readonly LayerEntry[],
  at: LayerPoint,
  e: PointerEvent,
  ctx: LayerCtx,
): PressOutcome | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    const hit = entry.layer.hitTest?.(entry.state, at.plot, ctx);
    if (!hit) continue;
    const c = committer(entry, entry.state);
    const gesture = entry.layer.onPointerDown?.(entry.state, hit, e, ctx, { ...at, commit: c.commit });
    return { entry, claimed: true, gesture: gesture || null, edit: c.edit() };
  }
  if (!onPlot(at.plot, ctx)) return null;
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    if (!entry.layer.onEmptyPointerDown) continue;
    const c = committer(entry, entry.state);
    const gesture = entry.layer.onEmptyPointerDown(entry.state, at.model, e, ctx, { ...at, commit: c.commit });
    const edit = c.edit();
    if (gesture || edit) return { entry, claimed: false, gesture: gesture || null, edit };
  }
  return null;
}

/**
 * Offer a key to each layer, top to bottom, until one prevents its default. Each edit a layer commits goes to
 * `onEdit` before the next layer is asked, with what `before` read just ahead of that layer's turn. `before` is
 * handed the edits already made by this key, which a consumer's state does not show until it renders again.
 */
export function dispatchKey<B>(
  layers: readonly LayerEntry[],
  e: KeyboardEvent,
  ctx: LayerCtx,
  before: (made: readonly LayerEdit[]) => B,
  onEdit: (before: B, edit: LayerEdit) => void,
): void {
  const made: LayerEdit[] = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    if (!entry.layer.onKeyDown) continue;
    const prior = before(made);
    const c = committer(entry, entry.state);
    entry.layer.onKeyDown(entry.state, e, ctx, { commit: c.commit, group: entry.el });
    const edit = c.edit();
    if (edit) { onEdit(prior, edit); made.push(edit); }
    if (e.defaultPrevented) return;
  }
}
