import { useEffect, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import s from './Timeline.module.css';
import { decimalsOf, type TickSet } from '@weasel-js/scale';
import { sliderAt, sliderKey, spanMap, spanPan, spanZoom, wheelPixels } from '@weasel-js/ui-input';
import { Ruler, RulerMark, type RulerSpacing } from '../Ruler';
import { markPlacesOf, markTimeText, MIN_SPAN_MS, TICK_SPACING_PX, timeText, windowScale, type TimeWindow } from './timeScale';
import { isPrimaryPress } from '@weasel-js/gestures';
import { alongTrack } from '../../alongTrack';
import { useFieldLocale } from '../../useFieldLocale';

/** Zoom per pixel of wheel travel, as an exponent: the window scales by `exp(px * ZOOM_STEP)`. */
const ZOOM_STEP = 0.0015;

/** Props for {@link TimeRuler}. */
export interface TimeRulerProps {
  /** The span of time the ruler shows. */
  window: TimeWindow;
  /** The full extent the window may cover — normally `{ from: 0, to: duration }`. */
  bounds: TimeWindow;
  /** Where the playhead line sits, in ms. */
  playhead: number;
  /** Called with the time under the pointer while the ruler is pressed or dragged, and with each step of the arrow,
   *  Page, Home, and End keys, which it takes as a slider. Omitted, a press scrubs nothing, the ruler takes no focus,
   *  and a scrub in flight when it goes ends where it is. */
  onSeek?: (t: number) => void;
  /** Called with the new window when the wheel pans, or Ctrl+wheel zooms, within `bounds`. Omitted, the wheel is
   *  left to the page. */
  onWindowChange?: (w: TimeWindow) => void;
}

/** A tick's label in `locale`, with the decimals ticks `step` ms apart need to differ. */
function formatMs(ms: number, { step, decimals }: TickSet, locale: string): string {
  const whole = Math.abs(ms / 1000 - Math.round(ms / 1000)) < 1e-9;
  return timeText(ms, whole ? 0 : Math.max(2, decimalsOf(step / 1000)), decimals, locale);
}

/** A {@link Ruler} over time: a playhead line, scrubbing by pointer, and wheel pan and zoom. */
export function TimeRuler(props: TimeRulerProps): ReactElement {
  const { window: win, bounds, playhead, onSeek, onWindowChange } = props;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<PointerSession | null>(null);
  useEffect(() => () => { sessionRef.current?.cancel(); }, []);
  const seeks = onSeek !== undefined;
  useEffect(() => { if (!seeks) sessionRef.current?.cancel(); }, [seeks]);

  const locale = useFieldLocale();
  const ticks = useMemo((): RulerSpacing => ({ minSpacing: TICK_SPACING_PX, format: (ms, set) => formatMs(ms, set, locale) }), [locale]);
  const scale = useMemo(() => windowScale({ from: win.from, to: win.to }, 1), [win.from, win.to]);

  const widthOf = (): number => trackRef.current?.getBoundingClientRect().width ?? 0;
  const msAt = (clientX: number): number => {
    const at = alongTrack(trackRef.current, clientX);
    return at ? sliderAt(at.f, { min: win.from, max: win.to, ...spanMap(win) }) : win.from;
  };

  // Read as the pointer moves: the window may change under a scrub.
  // A time with no place on the ruler is never sought.
  const seekTo = useLatest((t: number): void => { if (Number.isFinite(t)) onSeek?.(t); });
  const scrubTo = useLatest((clientX: number): void => seekTo.current(msAt(clientX)));

  // `capture: false`: the session tracks the pointer off the ruler on its own,
  // and capture would retarget pointerup and kill the click on non-native
  // children of the scrubbed track.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!onSeek || !isPrimaryPress(e) || sessionRef.current?.active) return;
    const before = playhead;
    const at = msAt(e.clientX);
    const end = (): void => { sessionRef.current = null; };
    sessionRef.current = openPointerSession(e.currentTarget, e, {
      onMove: (ev) => { scrubTo.current(ev.clientX); },
      // A move missed for a release that came earlier carries no release point.
      onEnd: (ev) => {
        end();
        if (ev.type === 'pointerup') scrubTo.current(ev.clientX);
      },
      onCancel: (reason) => {
        end();
        if (reason === 'escape') seekTo.current(before);
      },
    }, { capture: false });
    // After the session opens, so an `onSeek` that unmounts the ruler ends it in the unmount's cleanup.
    seekTo.current(at);
  };

  // The arrows step a hundredth of the window (ten with Shift, as the Page keys do), and Home and End go to the bounds.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (!onSeek || e.altKey || e.ctrlKey || e.metaKey) return;
    const shape = { thumbs: [{ value: playhead }], index: 0, min: bounds.from, max: bounds.to, step: (win.to - win.from) / 100 };
    const to = sliderKey(e.key, e.shiftKey, shape);
    if (to === null) return;
    e.preventDefault();
    seekTo.current(to);
  };

  const onWheel = useLatest((e: WheelEvent): void => {
    if (!onWindowChange) return;
    const width = widthOf();
    const px = wheelPixels(e, { x: width, y: width });
    if (e.ctrlKey) {
      e.preventDefault();
      onWindowChange(spanZoom(win, msAt(e.clientX), Math.exp(px.y * ZOOM_STEP), bounds, MIN_SPAN_MS));
      return;
    }
    const perPx = width === 0 ? 0 : (win.to - win.from) / width;
    const delta = Math.abs(px.x) > Math.abs(px.y) ? px.x : px.y;
    const next = spanPan(win, delta * perPx, bounds);
    // At either end the wheel goes back to scrolling the page.
    if (next.from === win.from && next.to === win.to) return;
    e.preventDefault();
    onWindowChange(next);
  });
  // Not a React `onWheel`: React's wheel listeners are passive and cannot keep
  // the page from zooming or scrolling under the ruler.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const listener = (e: WheelEvent): void => onWheel.current(e);
    el.addEventListener('wheel', listener, { passive: false });
    return () => el.removeEventListener('wheel', listener);
  }, [onWheel]);

  return (
    <Ruler
      ref={trackRef}
      className={s.ruler}
      look="line"
      scale={scale}
      ticks={ticks}
      data-testid="timeline-ruler"
      onPointerDown={onPointerDown}
      {...(onSeek ? {
        role: 'slider', tabIndex: 0, 'aria-label': 'Playhead', 'aria-valuemin': bounds.from, 'aria-valuemax': bounds.to,
        'aria-valuenow': playhead, 'aria-valuetext': markTimeText(playhead, locale, markPlacesOf(win)), onKeyDown,
      } : {})}
    >
      <RulerMark at={playhead} cursor data-testid="timeline-playhead" />
    </Ruler>
  );
}
