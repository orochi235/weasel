import { useCallback, useRef, useState } from 'react';
import type { ControlDragRun, ControlPress, ModifierState } from '@weasel-js/routing';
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

  /** The drag of `gesture` on `entry` from `press`, driving `edit`, which holds what the press itself changed. A layer's
   *  state may itself be null or any other value, so what a move places is wrapped: null there means nothing placed. */
  const start = useCallback((
    entry: LayerEntry, press: ControlPress, gesture: LayerGesture<unknown>, edit: Edit<unknown>,
  ): ControlDragRun => {
    const events = pointerEvents(press);
    const ctxFor = (modifiers: ModifierState): LayerCtx => hostRef.current.ctxFor(modifiers);
    /** The state the gesture answers for a point, or null where there is none or it changed nothing. */
    const place = (at: { x: number; y: number }, modifiers: ModifierState): { next: unknown } | null => {
      const model = hostRef.current.toModel({ clientX: at.x, clientY: at.y });
      if (!model) return null;
      const current = edit.now();
      const next = gesture.onMove(current, model, events.now(), ctxFor(modifiers));
      return next === current ? null : { next };
    };
    /** Every way the gesture ends unkept, Escape and the editor's own cancel alike: what `onCancel` answers, else the
     *  state before the press. An `onCancel` that throws still closes the edit, at its start. */
    const putBack = (): void => {
      if (!edit.open) return;
      let back: { to: unknown } | null;
      try {
        back = gesture.onCancel ? { to: gesture.onCancel(edit.now(), ctxFor(NO_MODIFIERS)) } : null;
      } catch (err) {
        edit.cancel();
        throw err;
      }
      if (back) edit.cancel(back.to);
      else edit.cancel();
    };
    const own = { entry, cancel: putBack };
    const over = (): void => {
      events.stop();
      if (running.current !== own) return;
      running.current = null;
      setActiveEntry(null);
    };
    running.current = own;
    setActiveEntry(entry);
    // A move that threw left the edit at an earlier place, so a release there is placed again, moved or not.
    let failed = false;
    return {
      move(at, { modifiers }) {
        failed = true;
        const placed = place(at, modifiers);
        if (placed) edit.input(placed.next);
        failed = false;
      },
      end(how, release) {
        over();
        if (how === 'cancel' || !release) {
          putBack();
          return;
        }
        if (!edit.open) return;
        const { modifiers } = release.ctx;
        // The gesture is no longer running, so a throw in the layer's own code below must close its edit, or the layer
        // would open none again.
        try {
          const placed = release.moved || failed ? place(release.at, modifiers) : null;
          const at = placed ? placed.next : edit.now();
          edit.commit(gesture.onCommit ? gesture.onCommit(at, ctxFor(modifiers)) : at);
        } catch (err) {
          if (edit.open) edit.cancel();
          throw err;
        }
      },
      live: () => edit.open,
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
