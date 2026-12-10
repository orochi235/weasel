import { useMemo, type ReactElement } from 'react';
import { endlessTrack, qty, type Quantity } from '@weasel-js/quantity';
import { QuantityText } from '../QuantityText';
import { useFieldLocale } from '../../useFieldLocale';
import { SliderBody } from './SliderBody';
import { READOUT } from './stops';
import { retagThumb, sameThumbValues, thumbDisplay, untagThumb, type PlainThumb } from './tagged';
import type { SliderProps, Thumb } from './types';
import { useSpan } from './useSpan';
import { useEditDraft } from '../../useEditDraft';

export type { BoundsCtx, SliderProps, SliderRegionCtx, SliderStop, Thumb, ThumbRenderCtx, ThumbShape, TrackCtx } from './types';

/** A thumb given ±Infinity, sat on the end stop that stands for it. */
const onTrack = (t: PlainThumb, lo: number, hi: number): PlainThumb =>
  (t.value === Infinity ? { ...t, value: hi } : t.value === -Infinity ? { ...t, value: lo } : t);

/**
 * Multi-thumb slider over a shared track. The thumb list is controlled, and every change arrives as a whole new
 * array through the edit protocol (`docs/conventions.md`, "Edit callbacks"). Thumbs are draggable, and
 * arrow/Home/End move the focused thumb.
 *
 * It lies along a curve when given a `shape` or placed inside an `Along`: thumbs, ticks, stop labels and
 * readouts follow the shape, and values run along it, min at its start, so a counterclockwise arc reads as a
 * counterclockwise dial. `aria-orientation` is left off on a curve.
 *
 * Under a computed `direction` of `rtl`, straight or curved, its values run from the other end. ArrowRight moves a
 * thumb right on screen: where values run right to left, it steps down and ArrowLeft up, as a native range input's do.
 *
 * A thumb's `value` may be tagged: it is placed by its amount, shown and
 * spoken through its own display where it carries one, and handed back with
 * its unit and display around the new number.
 */
export function Slider<T extends Thumb<Quantity>>(props: SliderProps<T>): ReactElement;
// Last, so `Parameters<typeof Slider>` and `ComponentProps` read the props of a slider of bare numbers.
export function Slider<T extends Thumb = Thumb>(props: SliderProps<T>): ReactElement;
export function Slider<T extends Thumb<Quantity> = Thumb>(props: SliderProps<T>): ReactElement {
  const { endless, display, renderReadout, renderRegion, keyStep, onAddThumb, scale } = props;
  const edit = useEditDraft<T[]>(props.thumbs as T[], props, sameThumbValues);
  const { onInput, onChange, onCancel } = edit;
  const span = useSpan(props);
  const locale = useFieldLocale();
  const { stopList } = span;
  // Evenly spaced stops are a stop apart whatever their values, so the added
  // one takes the last gap; a linear track takes a step, and one under a `scale`
  // a twentieth of the track, as a step before a log track's min can be zero.
  const unit = useMemo(
    () => (endless !== undefined && scale && !span.even ? scale({ domain: [span.min, span.max], range: [0, 1] }) : undefined),
    [endless, scale, span.even, span.min, span.max],
  );
  const gap = (a: number, b: number, sign: 1 | -1) =>
    span.even ? Math.abs(stopList[a].value - stopList[b].value)
    : unit ? Math.abs(unit.invert(sign > 0 ? 21 / 20 : -1 / 20) - (sign > 0 ? span.max : span.min))
    : props.step;
  const last = stopList.length - 1;
  const lower = endlessTrack(span.min, span.max, gap(0, Math.min(1, last), -1), endless);
  const upper = endlessTrack(span.min, span.max, gap(last, Math.max(0, last - 1), 1), endless);
  const track = { min: lower.min, max: upper.max };
  const fromTrack = (v: number) => (v > span.max ? upper.fromTrack(v) : lower.fromTrack(v));
  const tagged = edit.shown.some(t => typeof t.value !== 'number');
  const thumbs = useMemo(() => edit.shown.map(t => onTrack(untagThumb(t), track.min, track.max)), [edit.shown, track.min, track.max]);
  // The infinity stops join whatever stops there are, so arrow keys and a
  // strict drag can land on them; they are labeled only among labeled stops.
  const stops = useMemo(() => {
    if (stopList.length === 0) return undefined;
    const labeled = span.even || stopList.some(stop => stop.label !== undefined);
    const end = (value: number, sign: number) => (labeled ? { value, label: qty(sign * Infinity, display ?? READOUT, { locale }).text } : { value });
    return [
      ...(track.min < span.min ? [end(track.min, -1)] : []),
      ...stopList,
      ...(track.max > span.max ? [end(track.max, 1)] : []),
    ];
  }, [span.even, stopList, track.min, track.max, span.min, span.max, display, locale]);
  const plain = props as unknown as SliderProps<PlainThumb>;
  const handlers = { onInput, onChange, onCancel } as unknown as Pick<SliderProps<PlainThumb>, 'onInput' | 'onChange' | 'onCancel'>;
  if (endless === undefined && !tagged && !onAddThumb) return <SliderBody {...plain} {...handlers} thumbs={thumbs} />;
  const shown = (t: PlainThumb): T => retagThumb<T>(endless === undefined ? t : { ...t, value: fromTrack(t.value) });
  const outward = (next: PlainThumb[]) => next.map(shown);
  return (
    <SliderBody<PlainThumb>
      {...plain}
      onCancel={onCancel}
      {...(endless === undefined ? {} : { min: track.min, max: track.max, stops, range: [span.min, span.max] as const })}
      thumbs={thumbs}
      onInput={next => onInput(outward(next))}
      onChange={next => onChange(outward(next))}
      keyStep={keyStep && ((t, steps, i) => {
        const next = keyStep(shown(t), steps, i);
        if (Number.isFinite(next) || endless === undefined) return next;
        if (t.value === track.min && track.min < span.min && steps > 0) return span.min;
        if (t.value === track.max && track.max > span.max && steps < 0) return span.max;
        return next;
      })}
      onAddThumb={onAddThumb && (at => {
        const made = onAddThumb(endless === undefined ? at : fromTrack(at));
        return made && onTrack(untagThumb(made), track.min, track.max);
      })}
      renderRegion={renderRegion && endless !== undefined ? (r => renderRegion({ ...r, from: fromTrack(r.from), to: fromTrack(r.to) })) : renderRegion}
      renderReadout={(t, i) => (renderReadout ? renderReadout(shown(t), i) : <QuantityText value={shown(t).value} display={display ?? READOUT} locale={locale} mute />)}
      spokenAt={(v, t) => {
        const at = endless === undefined ? v : fromTrack(v);
        const own = thumbDisplay(t);
        if (own !== undefined) return qty(at, own, { locale }).spoken;
        return Number.isFinite(at) ? undefined : qty(at, display ?? READOUT, { locale }).spoken;
      }}
    />
  );
}
