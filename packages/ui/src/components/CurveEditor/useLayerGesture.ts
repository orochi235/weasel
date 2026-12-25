import { useCallback, useRef, useState } from 'react';
import { editRun, type ControlDragRun, type ControlPress, type ModifierState } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { Edit } from '@weasel-js/ui-input';
import type { LayerEntry } from './layerHost';
import { NO_MODIFIERS } from './layerCtx';
import type { LayerCtx, LayerGesture, ModelPoint } from './layerTypes';

/** What the gesture runner reads from the editor around it. */
export interface LayerGestureHost {
  /** A client point's position in model space, or null while the plot is not mounted. */
  toModel(at: { clientX: number; clientY: number }): ModelPoint | null;
  ctxFor(modifiers: ModifierState): LayerCtx;
}

/** The last event of the pointer that made `press`, which a layer's gesture is handed with each move. Heard on the
 *  window, ahead of the drag. */
function pointerEvents(press: ControlPress): { now(): PointerEvent; stop(): void } {
  const win = press.element.ownerDocument.defaultView;
  let last = press.event;
  const hear = (e: PointerEvent): void => { if (e.pointerId === press.event.pointerId) last = e; };
  win?.addEventListener('pointermove', hear, true);
  // eslint-disable-next-line no-restricted-syntax -- ends nothing: keeps its own pointer's release, ahead of the drag that ends on it
  win?.addEventListener('pointerup', hear, true);
  return {
    now: () => last,
    stop: () => {
      win?.removeEventListener('pointermove', hear, true);
      win?.removeEventListener('pointerup', hear, true);
    },
  };
}

/**
 * Runs the one layer gesture a press may start: each move takes the state its edit has reached to the gesture, and
 * what the gesture returns back to the edit. Escape cancels.
 */
export function useLayerGesture(host: LayerGestureHost) {
  const hostRef = useLatest(host);
  const running = useRef<{ entry: LayerEntry; cancel(): void } | null>(null);
  const [activeEntry, setActiveEntry] = useState<LayerEntry | null>(null);

  /** The drag of `gesture` on `entry` from `press`, driving `edit`, which holds what the press itself changed. */
  const start = useCallback((
    entry: LayerEntry, press: ControlPress, gesture: LayerGesture<unknown>, edit: Edit<unknown>,
  ): ControlDragRun => {
    const events = pointerEvents(press);
    // Null, as editRun reads it, where the gesture has nothing of its own to put back.
    const restore = (): unknown => (gesture.onCancel ? gesture.onCancel(edit.now(), hostRef.current.ctxFor(NO_MODIFIERS)) : null);
    /** The state the gesture answers for a point, or undefined where there is none or it changed nothing. */
    const place = (at: { x: number; y: number }, modifiers: ModifierState): unknown => {
      const model = hostRef.current.toModel({ clientX: at.x, clientY: at.y });
      if (!model) return undefined;
      const current = edit.now();
      const next = gesture.onMove(current, model, events.now(), hostRef.current.ctxFor(modifiers));
      return next === current ? undefined : next;
    };
    const own = {
      entry,
      cancel: () => {
        const back = restore();
        if (back === null) edit.cancel();
        else edit.cancel(back);
      },
    };
    const over = (): void => {
      events.stop();
      if (running.current !== own) return;
      running.current = null;
      setActiveEntry(null);
    };
    running.current = own;
    setActiveEntry(entry);
    const run = editRun(edit, (at, { modifiers }) => place(at, modifiers) ?? null, { restore, over });
    return {
      ...run,
      end(how, release, why) {
        if (how === 'cancel' || !release || !edit.open) {
          run.end(how, release, why);
          return;
        }
        const { modifiers } = release.ctx;
        over();
        const at = (release.moved ? place(release.at, modifiers) : undefined) ?? edit.now();
        edit.commit(gesture.onCommit ? gesture.onCommit(at, hostRef.current.ctxFor(modifiers)) : at);
      },
    };
  }, [hostRef]);

  const busy = useCallback(() => running.current !== null, []);
  /** Cancel the gesture in flight, if any, restoring its layer; with `entry`, only one that runs there, for a layer
   *  leaving the editor mid-drag. */
  const cancel = useCallback((entry?: LayerEntry) => {
    const now = running.current;
    if (!now || (entry && now.entry !== entry)) return;
    running.current = null;
    setActiveEntry(null);
    now.cancel();
  }, []);

  return { start, busy, cancel, activeEntry };
}
