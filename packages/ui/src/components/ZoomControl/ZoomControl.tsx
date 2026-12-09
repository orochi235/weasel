import { clamp, normalizeZoom } from '@weasel-js/geom';
import { NumberField } from '../NumberField';
import { Slider } from '../Slider';
import { useFieldLocale } from '../../useFieldLocale';
import s from './ZoomControl.module.css';

/** Props for `<ZoomControl>`. */
export interface ZoomControlProps {
  /** Current zoom as a scale factor: 1 is actual size. */
  zoom: number;
  /** `onZoomInput` and `onZoomChange` are the kit's edit protocol's `onInput` and `onChange`
   *  (`docs/conventions.md`, "Edit callbacks"): a drag and a typed zoom are each one edit. Either may be left out. */
  onZoomInput?: (zoom: number) => void;
  onZoomChange?: (zoom: number) => void;
  /** The protocol's `onCancel`: a slider drag was abandoned, after `onZoomInput` was handed the zoom it began from. */
  onZoomCancel?: () => void;
  /** Smallest selectable zoom. Defaults to 0.1 (10%). */
  min?: number;
  /** Largest selectable zoom. Defaults to 8 (800%). */
  max?: number;
  className?: string;
}

// Zoom is perceptually geometric — halving is as big a step as doubling — so
// the slider runs on log2 and 100% lands mid-track for a symmetric range.
const toTrack = (zoom: number): number => Math.log2(zoom);
const fromTrack = (v: number): number => 2 ** v;

const PERCENT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };

/** Detents at the octaves around actual size, 25/50/100/200/400%, so they are reachable by drag rather than only by
 *  typing, and at the range's ends, so an arrow key from past the outermost octave moves on to the end. */
function zoomStops(min: number, max: number): number[] {
  const lo = toTrack(min);
  const hi = toTrack(max);
  return [...new Set([lo, ...[-2, -1, 0, 1, 2].filter((octave) => octave > lo && octave < hi), hi])];
}

/** Zoom as a log-scaled slider with an editable percentage beside it. Pair it
 *  with zoom-in / zoom-out buttons in a `<Bar.Group>`; this component owns
 *  only the continuous part. */
export function ZoomControl({
  zoom,
  onZoomInput,
  onZoomChange,
  onZoomCancel,
  min: minProp = 0.1,
  max: maxProp = 8,
  className,
}: ZoomControlProps) {
  const min = normalizeZoom(minProp);
  const max = normalizeZoom(maxProp);
  const zoomAt = (track: number): number => clamp(fromTrack(track), min, max);
  const locale = useFieldLocale();
  // A zoom past a range that narrowed shows at the range's end, in the field as on the slider.
  const shown = clamp(zoom, min, max);
  // The track runs on log2, so the slider speaks the percentage the field shows rather than its coordinate.
  const percent = new Intl.NumberFormat(locale, PERCENT).format(shown);

  return (
    <div className={className ? `${s.zoom} ${className}` : s.zoom}>
      <Slider
        className={s.slider}
        aria-label="Zoom"
        thumbShape="dot"
        trackHeight="var(--wzl-slider-track-h)"
        thumbSize="var(--wzl-slider-thumb-size)"
        min={toTrack(min)}
        max={toTrack(max)}
        stops={zoomStops(min, max)}
        thumbs={[{ value: toTrack(shown), valueText: percent }]}
        onInput={onZoomInput && ((next) => onZoomInput(zoomAt(next[0].value)))}
        onChange={(next) => onZoomChange?.(zoomAt(next[0].value))}
        onCancel={onZoomCancel}
        readoutPlacement="none"
      />
      {/* `style: 'percent'` formats a fraction, so the field carries the scale
          factor itself and renders 0.5 as "50%". */}
      <NumberField
        className={s.field}
        width="fit"
        aria-label="Zoom"
        value={shown}
        minValue={min}
        maxValue={max}
        step={0.01}
        hideSteppers
        ghost
        formatOptions={PERCENT}
        onChange={(next) => {
          if (!Number.isFinite(next)) return;
          // A typed zoom is one edit, previewed and committed at once, as a stepped number field's is.
          const typed = clamp(next, min, max);
          onZoomInput?.(typed);
          onZoomChange?.(typed);
        }}
      />
    </div>
  );
}
