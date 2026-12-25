import { clamp, normalizeZoom } from '@weasel-js/geom';
import { percent as percentDisplay } from '@weasel-js/quantity';
import type { EditPart } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import { UnitField } from '../NumberField';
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
  /** The protocol's `onCancel`: a drag or typed edit was abandoned. A drag restores its exact starting zoom,
   *  even outside the displayed range, before this callback. */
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

/** The slider's part of an edit, over the range it opened with. Ending where it began gives back the exact starting
 *  zoom, even one outside the range: that track position is taken once, at the start, so a range that narrows
 *  mid-edit cannot move it onto the new end and turn a release there into the old zoom. */
function trackPart(min: number, max: number): EditPart<number, number> {
  let start: { zoom: number; track: number } | undefined;
  const trackAt = (zoom: number) => toTrack(clamp(zoom, min, max));
  return {
    read: (zoom) => {
      start ??= { zoom, track: trackAt(zoom) };
      return trackAt(zoom);
    },
    write: (_, track) => start !== undefined && track === start.track ? start.zoom : clamp(fromTrack(track), min, max),
  };
}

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
  const { shown: draft, edits } = useControlEdits(zoom, { onInput: onZoomInput, onChange: onZoomChange, onCancel: onZoomCancel });
  const track = edits.nested(edits, () => edits.begin(trackPart(min, max)));
  const locale = useFieldLocale();
  // A zoom past a range that narrowed shows at the range's end, in the field as on the slider.
  const shown = clamp(draft, min, max);
  // The track runs on log2, so the slider speaks the percentage the field shows rather than its coordinate.
  const percent = new Intl.NumberFormat(locale, PERCENT).format(shown);
  // The range as this render has it: a drag whose range narrows under it commits inside the range now shown.
  const lo = toTrack(min);
  const hi = toTrack(max);
  const inRange = (track: number): number => clamp(track, lo, hi);

  return (
    <div className={className ? `${s.zoom} ${className}` : s.zoom}>
      <Slider
        className={s.slider}
        aria-label="Zoom"
        thumbShape="dot"
        trackHeight="var(--wzl-slider-track-h)"
        thumbSize="var(--wzl-slider-thumb-size)"
        min={lo}
        max={hi}
        stops={zoomStops(min, max)}
        thumbs={[{ value: toTrack(shown), valueText: percent }]}
        onInput={(next) => track.onInput(inRange(next[0].value))}
        onChange={(next) => track.onChange(inRange(next[0].value))}
        onCancel={track.onCancel}
        readoutPlacement="none"
      />
      <UnitField
        className={s.field}
        width="fit"
        aria-label="Zoom"
        value={shown}
        minValue={min}
        maxValue={max}
        ghost
        display={percentDisplay()}
        step={0.01}
        settleWhenIdle={false}
        onChange={(next) => edits.step(next)}
        onCancel={onZoomCancel}
      />
    </div>
  );
}
