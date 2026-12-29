import { useState, type ReactElement } from 'react';
import { multiplier, qty } from '@weasel-js/quantity';
import { QuantityText } from '../QuantityText';
import { useFieldLocale } from '../../useFieldLocale';
import { Slider, useDetents } from '../Slider';
import { SliderDragState } from '../Slider/sliderDragState';
import s from './Transport.module.css';

// Fifteen significant digits preserve decimal rates without exposing floating-point noise.
const RATE = multiplier({ symbol: 'x', figures: 15 });

/** `offered`, with `rate` given a detent of its own when it is off them: the handle's scale is whatever anything
 *  holding it set, and `useDetents` would otherwise round it to the nearest and label the thumb with a rate the
 *  timeline is not running at. */
function detentRates(offered: readonly number[], rate: number): readonly number[] {
  return offered.includes(rate) ? offered : [...offered, rate].sort((a, b) => a - b);
}

/** The rate slider and its readout. The rates its detents stand for are held from a drag's press to its end.
 *  An outside rate change is shown and spoken throughout the drag, and gains its own detent once the drag ends. */
export function TransportRate({ rate, offered, formatRate, onRateChange }: {
  rate: number;
  offered: readonly number[];
  formatRate?: (rate: number) => string;
  onRateChange: (rate: number) => void;
}): ReactElement {
  const locale = useFieldLocale();
  const rateText = formatRate ?? ((r: number) => qty(r, RATE, { locale }).text);
  const rateSpoken = formatRate ?? ((r: number) => qty(r, RATE, { locale }).spoken);
  const rateDrawn = (r: number) => (formatRate ? formatRate(r) : <QuantityText value={r} display={RATE} mute />);
  const [held, setHeld] = useState<readonly number[] | null>(null);
  const rates = held ?? detentRates(offered, rate);
  const offList = !rates.includes(rate);
  const detents = useDetents({
    items: rates.map((r) => ({ value: r, ariaLabel: rateSpoken(r) })),
    value: rate,
    onInput: (next) => onRateChange(next),
    formatLabel: rateText,
  });

  return (
    <div className={s.rate}>
      Rate
      <SliderDragState.Provider value={(dragging) => setHeld((was) => dragging ? was ?? rates : null)}>
        <Slider
          {...detents}
          thumbs={offList ? detents.thumbs.map((thumb) => ({ ...thumb, valueText: rateSpoken(rate) })) : detents.thumbs}
          aria-label="Rate"
          stopLabels="none"
          trackHeight={8}
          className={s.rateSlider}
        />
      </SliderDragState.Provider>
      <span className={s.rateReadout}>
        <span>{rateDrawn(rate)}</span>
        <span className={s.sizer} aria-hidden="true">
          {(offList ? [...rates, rate] : rates).map((r) => <span key={r}>{rateDrawn(r)}</span>)}
        </span>
      </span>
    </div>
  );
}
