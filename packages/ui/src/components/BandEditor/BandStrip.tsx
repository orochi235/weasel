import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactElement, ReactNode } from 'react';
import { bandBounds, qty, type Band, type Display, type Quantity } from '@weasel-js/quantity';
import { Slider, type BoundsCtx, type Thumb } from '../Slider';
import { useFieldLocale } from '../../useFieldLocale';
import type { ContinuousScaleFactory } from '@weasel-js/scale';
import s from './BandEditor.module.css';
import { bandName } from './retag';
import { KEY_STEP, pct } from './track';
import type { ControlHold } from '../Disabled/controlHold';

import { SeamHit } from './SeamHit';

export interface BandStripProps<T, F extends Quantity> {
  /** The bands as drawn right now, mid-drag or not. */
  bands: Band<T>[];
  /** The same, with each `from` in the shape the consumer gave it. */
  shown: Band<T, F>[];
  /** The range's ends as drawn: the strip runs between them, and they bound the first and last seam. */
  lo: number;
  hi: number;
  /** Places a value along the strip, `lo` to `hi`. */
  scale: ContinuousScaleFactory;
  /** A value's place on the whole drawn axis, which an edge pulled past the track stretches, and back. */
  toUnit: (value: number) => number;
  fromUnit: (unit: number) => number;
  /** Values a dragged seam snaps to within `snapPx`; alt defeats it. */
  snapTo: number[] | undefined;
  snapPx: number;
  display: Display;
  selectedIndex: number | null | undefined;
  renderBand: ((band: Band<T, F>, index: number) => ReactNode) | undefined;
  bandLabel: ((band: Band<T, F>, index: number) => string) | undefined;
  onBandPointerDown: (index: number) => (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onBandFocus: (index: number) => () => void;
  onBandClick: (index: number) => () => void;
  onBandContextMenu: (index: number) => (e: ReactMouseEvent<HTMLButtonElement>) => void;
  /** The seams' values, live during a drag. */
  onInput: (seams: number[]) => void;
  /** The seams' values at the end of a drag or on a keystroke. */
  onChange: (seams: number[]) => void;
  onCancel: () => void;
  /** The editor's hold: a held strip moves no seam and locks nothing, and a disabled one selects nothing. */
  hold: ControlHold;
}

const values = (thumbs: readonly Thumb[]): number[] => thumbs.map((t) => t.value);

/**
 * The bands as a `Slider`: each seam is a thumb held between its neighbors,
 * and each band is the region between two seams, which a drag moves whole.
 */
export function BandStrip<T, F extends Quantity>(props: BandStripProps<T, F>): ReactElement {
  const { bands, shown, lo, hi, scale, display, selectedIndex, hold } = props;
  const locale = useFieldLocale();
  const selects = hold.access.state !== 'disabled';
  const { toUnit, fromUnit } = props;
  // A seam stops a key step short of its neighbor, as a range end does, so no band closes to nothing; a band given
  // narrower than that is not widened, only kept from narrowing further.
  const neighbors = ({ thumbs, index }: BoundsCtx): [number, number] => {
    const own = thumbs[index]!.value;
    const below = fromUnit(toUnit(thumbs[index - 1]?.value ?? lo) + KEY_STEP);
    const above = fromUnit(toUnit(thumbs[index + 1]?.value ?? hi) - KEY_STEP);
    return [Math.min(own, below), Math.max(own, above)];
  };
  const thumbs: Thumb[] = bands.slice(1).map((band, k) => {
    const at = toUnit(band.from);
    const left = at - toUnit(bands[k]!.from);
    const right = toUnit(bands[k + 2]?.from ?? hi) - at;
    return {
      value: band.from,
      label: `Seam ${k + 1}`,
      valueText: qty(shown[k + 1]!.from, display, { locale }).spoken,
      bounds: neighbors,
      shape: { render: () => <SeamHit left={left} right={right} /> },
    };
  });

  const renderRegion = ({ index: i }: { index: number }): ReactNode => {
    // With no bands the slider still asks for the region after its last thumb.
    if (bands[i] === undefined) return null;
    const [from, to] = bandBounds(bands, i, lo, hi);
    const isSelected = selectedIndex === i;
    const pinned = i === 0 || i === bands.length - 1;
    return (
      <div data-band-slot={i} onFocus={selects ? props.onBandFocus(i) : undefined}>
        <button
          type="button"
          className={[s.band, isSelected && s.selected, bands[i]!.locked && s.locked, pinned && s.pinned].filter(Boolean).join(' ')}
          aria-label={bandName(shown, i, from, to, display, locale, props.bandLabel?.(shown[i]!, i))}
          aria-pressed={isSelected}
          data-band-index={i}
          tabIndex={hold.tabIndex(0)}
          {...hold.focus}
          {...hold.button(false)}
          onPointerDown={selects ? props.onBandPointerDown(i) : undefined}
          onClick={selects ? props.onBandClick(i) : undefined}
          onContextMenu={hold.gate(props.onBandContextMenu(i))}
        />
        {props.renderBand && (
          <div className={s.bandContent} data-slider-region-content="" inert={hold.refuses || undefined}>
            {props.renderBand(shown[i]!, i)}
          </div>
        )}
      </div>
    );
  };

  // Narrower than the axis only while an end is pulled inward, which leaves the track it vacated empty.
  const box = { '--be-from': pct(toUnit(lo)), '--be-to': pct(toUnit(hi)) } as CSSProperties;
  return (
    <div className={s.stripBox} style={box} data-band-strip="">
      {/* The editor tells the reason once, for every part of it: the seams take its hold and point at its description. */}
      {hold.scope(
        <Slider
          className={s.strip}
          thumbs={thumbs}
          min={lo}
          max={hi}
          scale={scale}
          stops={props.snapTo}
          showStops={false}
          stopSnapPx={props.snapPx}
          keyStep={(thumb, steps) => fromUnit(toUnit(thumb.value) + steps * KEY_STEP)}
          trackClick="none"
          thumbFit="overhang"
          renderRegion={renderRegion}
          regionDrag
          onInput={(next) => props.onInput(values(next))}
          onChange={(next) => props.onChange(values(next))}
          onCancel={props.onCancel}
        />,
      )}
    </div>
  );
}
