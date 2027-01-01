import { createEmitter, createLatest } from '@weasel-js/registry';
import type { Widget } from './widget';

type FocusListener = (focused: Widget | null) => void;

/** How focus came to a widget, beyond being given. */
export interface FocusCause {
  /** The way Tab moved onto it. */
  step?: 'next' | 'prev';
  /** A pointer press put it there. */
  pointer?: boolean;
}

/** Which widget of a HUD holds focus, and who is told as it moves. */
export interface FocusState {
  readonly focused: Widget | null;
  readonly visible: boolean;
  /**
   * Moves focus to `next`, telling the widget that lost it, the one that gained it, and then the listeners. Any of
   * them can move focus again, and that change finishes first: the one it overtook stops there, so read `focused` after.
   */
  set(next: Widget | null, visible: boolean, cause?: FocusCause): void;
  subscribe(fn: FocusListener): () => void;
}

/** Focus reports, each with its change's ticket: once a newer change has begun, the listeners not reached yet do not
 *  hear it, since the newer report has reached them all. */
function focusReports(): { emit(focused: Widget | null, holds: () => boolean): void; subscribe(fn: FocusListener): () => void } {
  const subs = createEmitter<[Widget | null, () => boolean]>();
  const reporters = new WeakMap<FocusListener, (w: Widget | null, holds: () => boolean) => void>();
  return {
    emit: subs.emit,
    subscribe(fn) {
      let r = reporters.get(fn);
      if (!r) { r = (w, holds) => { if (holds()) fn(w); }; reporters.set(fn, r); }
      return subs.subscribe(r);
    },
  };
}

/** `cause` as `onFocusChange`'s arguments after `true`: nothing when focus came no particular way. */
const focusHow = ({ step, pointer }: FocusCause): [] | [FocusCause] =>
  (step || pointer ? [{ ...(step ? { step } : {}), ...(pointer ? { pointer } : {}) }] : []);

function reportWidgetFocus(widget: Widget, focused: boolean, cause?: FocusCause): void {
  try {
    if (cause) widget.onFocusChange?.(focused, ...focusHow(cause));
    else widget.onFocusChange?.(focused);
  } catch (err) {
    console.error('weasel-hud: widget.onFocusChange threw', err);
  }
}

/** Focus on nothing. `redraw` hears each change once it has settled. */
export function createFocusState(redraw: () => void): FocusState {
  let focused: Widget | null = null;
  let focusVisible = false;
  // The widget last told it holds focus: one overtaken before it was told hears neither the gain nor a loss.
  let told: Widget | null = null;
  const changes = createLatest();
  const reports = focusReports();
  return {
    get focused() { return focused; },
    get visible() { return focusVisible; },
    set(next, visible, cause = {}) {
      const was = focused;
      const wasVisible = focusVisible;
      focused = next;
      focusVisible = next !== null && visible;
      if (was === next) {
        if (wasVisible !== focusVisible) redraw();
        return;
      }
      const holds = changes.take();
      if (told !== null && told !== next) {
        const loser = told;
        told = null;
        reportWidgetFocus(loser, false);
        if (!holds()) return;
      }
      if (next !== null && told !== next) {
        told = next;
        reportWidgetFocus(next, true, cause);
        if (!holds()) return;
      }
      reports.emit(next, holds);
      if (holds()) redraw();
    },
    subscribe: reports.subscribe,
  };
}
