import { holdEndOf, nextReading, readingAt, type Reading, type ReadingOptions } from '@weasel-js/clock';
import { nextChangeFor, tag, type Display, type Unit } from '@weasel-js/quantity';
import { useVisibleRaf, watchResize } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFieldLocale } from '../../useFieldLocale';
import { QuantityText } from '../QuantityText';
import s from './LiveQuantity.module.css';

/** Props for {@link LiveQuantity}. */
export interface LiveQuantityProps extends ReadingOptions {
  /** The measurement, which runs on at its rate until the next one replaces it. */
  reading: Reading;
  /** How the value shows: a `duration`, `bytes`, `relative`, any display kind. */
  display?: Display;
  /** The unit the reading's value counts, which a time kind reads: `'ms'` for milliseconds. */
  unit?: Unit;
  /** BCP 47 locale. Default the number fields' locale. */
  locale?: string;
  /** Draw no copy for a screen reader, as {@link QuantityText}'s `mute`. */
  mute?: boolean;
  className?: string;
}

/** The reading followed, the one it was made from, and the host time the readout is drawn at. */
interface Followed {
  from: Reading;
  shown: Reading;
  now: number;
}

/** `r`'s line, re-anchored at host time `t`. */
function lineAt(r: Reading, t: number): Reading {
  return { value: r.value + r.rate * (t - r.at), at: t, rate: r.rate };
}

/** `s` moved on to `reading`, weighed against what `s` last drew rather than at the time `reading` was measured. */
function followed(s: Followed, reading: Reading, maxHold: number | undefined): Followed {
  const now = Math.max(s.now, reading.at);
  return { from: reading, shown: nextReading(s.shown, lineAt(reading, now), { maxHold }), now };
}

/** Host ms until `r`'s text under `display` next changes, counted from `now`. */
function wakeFor(r: Reading, now: number, display: Display | undefined, unit: Unit | undefined, locale: string): number {
  const options = { locale };
  const end = holdEndOf(r);
  if (end > now && r.hold !== undefined) return end - now + nextChangeFor(tag(r.hold, undefined, unit), r.rate, display, options);
  return nextChangeFor(tag(readingAt(r, now), undefined, unit), r.rate, display, options);
}

/**
 * A quantity that keeps moving between updates: an elapsed time, a countdown, a byte count, how long
 * ago something happened. Each `reading` re-anchors it; between them it runs on at the reading's
 * rate, and one that lands behind what is shown holds rather than counting back (`nextReading`).
 * It redraws only when its text changes, sleeping until then, and not at all while the page is
 * hidden or it is out of view. The figures sit at the end of a box that never shrinks, so a digit
 * gained moves what follows it only the first time the readout reaches that width.
 */
export function LiveQuantity({ reading, display, unit, locale: localeProp, mute, className, maxHold }: LiveQuantityProps) {
  const locale = useFieldLocale(localeProp);
  const box = useRef<HTMLSpanElement>(null);
  // Drawn as of the host's time, which a reading measured a while ago lags.
  const [state, setState] = useState<Followed>(() => ({ from: reading, shown: reading, now: Math.max(reading.at, performance.now()) }));
  let current = state;
  if (state.from !== reading) {
    current = followed(state, reading, maxHold);
    setState(current);
  }
  const { shown, now } = current;

  // Rendering cannot read the clock, so a replacement drawn as of the last draw is brought up to now before the paint.
  const drawn = useRef(reading);
  useLayoutEffect(() => {
    if (drawn.current === reading) return;
    drawn.current = reading;
    const t = performance.now();
    setState((s) => (t > s.now ? { ...s, now: t } : s));
  }, [reading]);

  const loop = useVisibleRaf(() => {
    const t = performance.now();
    setState((s) => (t > s.now ? { ...s, now: t } : s));
  }, { target: box });

  useEffect(() => {
    // Drawn as of `now`; time has gone by since, and the wait counts from what was drawn.
    const since = performance.now() - now;
    return after(Math.max(0, wakeFor(shown, now, display, unit, locale) - since), loop.request);
  }, [shown, now, display, unit, locale, loop]);

  const widest = useRef(0);
  const widen = useCallback(() => {
    const el = box.current;
    if (!el) return;
    // Its layout width: a bounding box carries an ancestor's transform, which a scale would feed back.
    const width = parseFloat(getComputedStyle(el).width);
    if (!(width > widest.current)) return;
    widest.current = width;
    // The one value no stylesheet can know: how wide the readout has been.
    el.style.setProperty('--live-quantity-widest', `${width}px`);
  }, []);
  useLayoutEffect(widen);
  // A reveal or a font load widens it with no commit.
  useEffect(() => watchResize(box.current, widen), [widen]);

  return (
    <span ref={box} className={[s.live, className].filter(Boolean).join(' ')}>
      <QuantityText value={tag(readingAt(shown, now), undefined, unit)} display={display} locale={locale} mute={mute} />
    </span>
  );
}
