import { useEffect, useRef, type HTMLAttributes } from 'react';
import { arrowMove } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { clientToCanvasRect, contentBoxOf, openPointerSession, type PointerSession } from '@weasel-js/routing';
import type { Span } from '@weasel-js/ui-input';
import { isPrimaryPress } from '@weasel-js/gestures';
import { msAtFraction } from './spanLayout';

/** One arrow-key step, as a fraction of the window; shift takes ten. */
const KEY_STEP = 0.01;

type SeekHandlers = Pick<HTMLAttributes<HTMLDivElement>, 'onKeyDown' | 'onPointerDown'>;

/**
 * The strip's handlers as a slider: a primary press holds at that moment and a drag of that pointer follows it,
 * both sent with `held`; letting go sends the last moment without it, and a lost pointer or Escape sends back,
 * without it, where the press began. Other pointers, and the keys, are ignored while one holds. The arrows step,
 * Home and End go to either end. None without `onSeek`.
 */
export function useSpanSeek(win: Span, at: number, onSeek: ((ms: number, held: boolean) => void) | undefined): SeekHandlers {
  const session = useRef<PointerSession | null>(null);
  const latest = useLatest({ win, onSeek });
  // Without `onSeek` the hold is let go, as it is on unmount.
  useEffect(() => {
    if (!onSeek) session.current?.cancel();
  }, [onSeek]);
  useEffect(() => () => session.current?.cancel(), []);
  if (!onSeek) return {};
  const length = win.to - win.from;
  const clamp = (ms: number): number => Math.min(win.to, Math.max(win.from, ms));
  return {
    onKeyDown: (e) => {
      if (session.current?.active || e.altKey || e.ctrlKey || e.metaKey) return;
      const move = arrowMove(e.key, e.shiftKey);
      const steps = move ? move.dx - move.dy : 0;
      const to = steps !== 0 ? clamp(at) + steps * KEY_STEP * length : e.key === 'Home' ? win.from : e.key === 'End' ? win.to : null;
      if (to === null) return;
      e.preventDefault();
      onSeek(clamp(to), false);
    },
    onPointerDown: (e) => {
      if (!isPrimaryPress(e) || session.current?.active) return;
      const el = e.currentTarget;
      const msAt = (ev: { clientX: number; clientY: number }): number => {
        const box = contentBoxOf(el);
        const [x] = clientToCanvasRect(box, ev.clientX, ev.clientY);
        return msAtFraction(latest.current.win, box.width > 0 ? x / box.width : 0);
      };
      const began = at;
      // The release goes to the callback that last heard the hold, even once `onSeek` is gone.
      let heard = onSeek;
      const seek = (ms: number, held: boolean): void => {
        heard = latest.current.onSeek ?? heard;
        heard(ms, held);
      };
      session.current = openPointerSession(el, e, {
        onMove: (ev) => { seek(msAt(ev), true); },
        onEnd: (ev) => {
          session.current = null;
          seek(msAt(ev), false);
        },
        onCancel: () => {
          session.current = null;
          seek(began, false);
        },
      });
      seek(msAt(e), true);
    },
  };
}
