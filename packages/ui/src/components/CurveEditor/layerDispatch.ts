import { isElement } from '@weasel-js/gestures';
import { fromKeyboard } from '../Menu/useContextMenu';
import type { Edit } from '@weasel-js/ui-input';
import type { LayerEntry } from './layerHost';
import type { LayerCtx, LayerGesture, ModelPoint, PlotPoint } from './layerTypes';

/** Opens the edit a layer's handler is offered, or null where the layer takes none. */
export type OpenEdit = (entry: LayerEntry) => Edit<unknown> | null;

/** Where a press or a context menu landed, in both spaces. */
export interface LayerPoint {
  plot: PlotPoint;
  model: ModelPoint;
}

/**
 * Runs a layer's handler over `edit`, with the `commit` it is handed. A commit is an input of the edit as it is made,
 * so a layer drawing a one-shot edit and a gesture's first frame alike show it at once.
 */
function offer<R>(edit: Edit<unknown>, handler: (commit: (next: unknown) => void) => R): { answer: R; made: boolean } {
  let made = false;
  try {
    const answer = handler((next) => {
      made = true;
      edit.input(next);
    });
    return { answer, made };
  } catch (err) {
    edit.cancel();
    throw err;
  }
}

/**
 * Offer a menu to the focused layer for a key, with the hit its `hitOf` answers for the focused mark, or the topmost
 * hit layer for a pointer. A pointer menu a layer declines,
 * its `onContextMenu` returning false, goes on to the next layer down that claims the point; whatever the declining
 * layer committed first is taken back.
 */
export function dispatchContextMenu(
  layers: readonly LayerEntry[],
  at: LayerPoint,
  e: MouseEvent,
  ctx: LayerCtx,
  open: OpenEdit,
): void {
  const keyboard = fromKeyboard(e);
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    if (keyboard && !(isElement(e.target) && entry.el?.contains(e.target))) continue;
    const { layer, state } = entry;
    // The focused element names its mark, which a hit test at its middle may not where marks overlap.
    const hit = keyboard && layer.hitOf
      ? (isElement(e.target) ? layer.hitOf(state, e.target, ctx) : null)
      : layer.hitTest?.(state, at.plot, ctx);
    if (!hit) continue;
    const edit = open(entry);
    if (!edit) return;
    const { answer, made } = offer(edit, (commit) => layer.onContextMenu?.(state, hit, e, ctx, { ...at, commit }));
    if (answer === false) {
      if (made) edit.cancel();
      else edit.commit();
      continue;
    }
    edit.commit();
    return;
  }
}

/** What a press did: the layer that took it, and the gesture it started on the edit still open. */
export interface PressOutcome {
  entry: LayerEntry;
  drag: { gesture: LayerGesture<unknown>; edit: Edit<unknown> } | null;
}

/** Whether `p` lies on the drawn plot: a plot sized unlike its CSS box leaves margins around it. */
function onPlot(p: PlotPoint, ctx: LayerCtx): boolean {
  return p.x >= 0 && p.y >= 0 && p.x <= ctx.plotSize.width && p.y <= ctx.plotSize.height;
}

/**
 * Offer a press to the topmost layer claiming the point, which takes it whatever it does with it. With no claim,
 * each layer is offered it as a press in empty space, top to bottom, until one starts a gesture or commits an edit;
 * a press off the drawn plot is in no space a layer owns. The edit opens ahead of the layer's handler, so what the
 * press itself changed, a point it inserted say, is part of the drag that follows; with no drag, it ends here.
 */
export function dispatchPress(
  layers: readonly LayerEntry[],
  at: LayerPoint,
  e: PointerEvent,
  ctx: LayerCtx,
  open: OpenEdit,
): PressOutcome | null {
  /** Null where the handler neither started a gesture nor changed anything. */
  const press = (
    entry: LayerEntry, handler: (commit: (next: unknown) => void) => LayerGesture<unknown> | void | undefined,
  ): PressOutcome | null => {
    const edit = open(entry);
    if (!edit) return null;
    const { answer, made } = offer(edit, handler);
    if (answer) return { entry, drag: { gesture: answer, edit } };
    edit.commit();
    return made ? { entry, drag: null } : null;
  };
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    const hit = entry.layer.hitTest?.(entry.state, at.plot, ctx);
    if (!hit) continue;
    return press(entry, (commit) => entry.layer.onPointerDown?.(entry.state, hit, e, ctx, { ...at, commit })) ?? { entry, drag: null };
  }
  if (!onPlot(at.plot, ctx)) return null;
  for (let i = layers.length - 1; i >= 0; i--) {
    const entry = layers[i];
    if (!entry.layer.onEmptyPointerDown) continue;
    const taken = press(entry, (commit) => entry.layer.onEmptyPointerDown!(entry.state, at.model, e, ctx, { ...at, commit }));
    if (taken) return taken;
  }
  return null;
}

/** What {@link dispatchKey} reads from the editor, live, since one layer's edit may change it for the next. */
export interface KeyDispatch {
  /** The layers a key reaches now, bottom to top. */
  layers(): readonly LayerEntry[];
  ctx(): LayerCtx;
  open: OpenEdit;
  /** Brings in what consumers made of the edits so far, before the next layer is asked. */
  answered(): void;
}

/**
 * Offer a key to each layer, top to bottom, until one prevents its default, each as an edit of its own that ends, and
 * is answered, before the next layer is asked: that one reads the state its consumer holds, and is skipped if it left.
 */
export function dispatchKey(e: KeyboardEvent, { layers, ctx, open, answered }: KeyDispatch): void {
  let waiting = false;
  for (const entry of [...layers()].reverse()) {
    if (!entry.layer.onKeyDown) continue;
    if (waiting) answered();
    waiting = false;
    if (!layers().includes(entry)) continue;
    const { layer, state } = entry;
    const edit = open(entry);
    if (!edit) continue;
    const { made } = offer(edit, (commit) => layer.onKeyDown?.(state, e, ctx(), { commit, group: entry.el }));
    edit.commit();
    waiting = made;
    if (e.defaultPrevented) return;
  }
}
