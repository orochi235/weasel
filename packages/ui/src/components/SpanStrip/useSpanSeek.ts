import { useRef, useState, type HTMLAttributes, type RefObject } from 'react';
import { isInControlWithin, pressedElementOf } from '@weasel-js/gestures';
import { arrowMove } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { clientToCanvasRect, layoutBoxOf, type ControlDrag, type ControlPress } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import type { Span } from '@weasel-js/ui-input';
import { holdPointer } from '../../holdPointer';
import { atIn, msAtFraction } from './spanLayout';

/** One arrow-key step, as a fraction of the window; shift takes ten. */
const KEY_STEP = 0.01;

type Seek = (ms: number, held: boolean) => void;

/** A strip as last rendered. */
interface StripNow {
  win: Span;
  at: number;
  onSeek: Seek | undefined;
  owner: unknown;
  refuses: boolean;
}

/** The moment `win` shows under client `x`, across the strip drawn as `el`; null while a transform flattens it. */
function msAt(el: HTMLElement, win: Span, p: { x: number; y: number }): number | null {
  const box = layoutBoxOf(el);
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  const left = parseFloat(style?.borderLeftWidth ?? '') || 0;
  const right = parseFloat(style?.borderRightWidth ?? '') || 0;
  const width = box.width - left - right;
  const at = clientToCanvasRect({ ...box, left: box.left + left * box.scale.x }, p.x, p.y);
  return at && msAtFraction(win, width > 0 ? at[0] / width : 0);
}

/** The strip's one drag: a press holds at that moment and the pointer carries it on. `holding` is set while it lasts. */
function seekDrag(root: RefObject<HTMLElement | null>, now: () => StripNow, holding: { current: boolean }): ControlDrag {
  const begin = ({ at: pressed, element, event: { pointerId } }: ControlPress) => {
    const el = root.current;
    const { at, win, onSeek, owner, refuses } = now();
    if (!el || !onSeek || refuses || holding.current || isInControlWithin(element, el)) return null;
    const first = msAt(el, win, pressed);
    if (first === null) return null;
    const began = atIn(win, at);
    holding.current = true;
    const letGo = holdPointer(el, pointerId);
    const sameOwner = () => Object.is(now().owner, owner);
    let heard = onSeek;
    const seek: Seek = (ms, held) => {
      heard = now().onSeek ?? heard;
      heard(ms, held);
    };
    let last = pressed;
    // The last moment read: a point that maps to none leaves it be, and a release there lands on it.
    let ms = first;
    seek(ms, true);
    return {
      move: (to: { x: number; y: number }) => {
        // A modifier pressed over a still pointer sends its place again.
        if (to.x === last.x && to.y === last.y) return;
        last = to;
        const next = msAt(el, now().win, to);
        if (next !== null) seek(ms = next, true);
      },
      end: (_: 'commit' | 'cancel', release?: { at: { x: number; y: number } }) => {
        holding.current = false;
        letGo();
        if (sameOwner()) seek(release ? msAt(el, now().win, release.at) ?? ms : began, false);
        else heard(began, false);
      },
      live: () => sameOwner() && !now().refuses && now().onSeek !== undefined,
    };
  };
  return { id: 'strip.seek', label: 'Seek', opens: 'press', begin };
}

/**
 * The strip on `root` as a slider: a primary press holds at that moment and a drag of that pointer follows it,
 * both sent with `held`; letting go sends the last moment without it, and a lost pointer or Escape sends back,
 * without it, where the press began. Other pointers, and the keys, are ignored while one holds. The handler answered
 * takes the keys: the arrows step, Home and End go to either end. Neither does anything without `onSeek`.
 */
export function useSpanSeek(
  root: RefObject<HTMLElement | null>, win: Span, at: number, onSeek: Seek | undefined, owner: unknown, refuses: boolean,
): Pick<HTMLAttributes<HTMLDivElement>, 'onKeyDown'> {
  const latest = useLatest<StripNow>({ win, at, onSeek, owner, refuses });
  const holding = useRef(false);
  const [drags] = useState(() => [seekDrag(root, () => latest.current, holding)]);
  useControlDrags(root, drags);
  if (!onSeek || refuses) return {};
  const length = win.to - win.from;
  const clamp = (ms: number): number => atIn(win, ms);
  return {
    onKeyDown: (e) => {
      if (holding.current || e.altKey || e.ctrlKey || e.metaKey) return;
      if (isInControlWithin(pressedElementOf(e.nativeEvent), e.currentTarget)) return;
      const move = arrowMove(e.key, e.shiftKey);
      const steps = move ? move.dx - move.dy : 0;
      const to = steps !== 0 ? clamp(at) + steps * KEY_STEP * length : e.key === 'Home' ? win.from : e.key === 'End' ? win.to : null;
      if (to === null) return;
      e.preventDefault();
      onSeek(clamp(to), false);
    },
  };
}
