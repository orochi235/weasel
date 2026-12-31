import { useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { useListenOn } from '@weasel-js/react';
import { watchStyled } from '../../watchStyled';
import { useRun } from '../Run';
import { useInlineDirection } from '../Along/useRowRun';
import { screenDirection } from '../Along/rowRun';
import { QuantityText } from '../QuantityText';
import { useFieldLocale } from '../../useFieldLocale';
import { ReadoutsAlong } from './ReadoutsAlong';
import { ReadoutsBelow } from './ReadoutsBelow';
import { ReadoutsInline } from './ReadoutsInline';
import s from './Slider.module.css';
import { SliderBand } from './SliderBand';
import { SliderStopLabels, SliderTicks, labeledStopsOf } from './SliderMarks';
import { SliderThumb } from './SliderThumb';
import { READOUT, type BoundsView } from './stops';
import { trackTakesPress } from './sliderDrags';
import { dragSpanOf } from './thumbDrags';
import { reachOf } from './thumbDragValues';
import { thumbKey } from './thumbKey';
import { thumbBoxOf, type PlainSliderProps, type SliderProps, type SliderStop, type Thumb } from './types';
import { nodeText } from '../../nodeText';
import { useBoxes } from './useBoxes';
import { trackCtxOf, useSliderGeometry } from './useSliderGeometry';
import { useScale, useSpan } from './useSpan';
import { useSliderEdits } from './useSliderEdits';
import { useSliderInput } from './useSliderInput';

const length = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);

/** A thumb's `valueText`, called with the value it shows where it is a function. */
function valueTextOf<T extends Thumb>(thumb: T, valueOut: ((thumb: T) => unknown) | undefined): string | undefined {
  const { valueText } = thumb;
  if (typeof valueText !== 'function') return valueText;
  // `valueOut` hands back the value in the caller's own type, which may be tagged rather than the number `T` declares.
  return (valueText as (value: unknown) => string)(valueOut ? valueOut(thumb) : thumb.value);
}

/** The text of the label of the stop at `value`, from every stop, drawn or not: a label hidden for room still names its
 *  stop. Undefined between stops, or for a label with no text. */
function stopTextOf(stopList: readonly SliderStop[], value: number): string | undefined {
  const label = stopList.find(stop => stop.value === value)?.label;
  return (label === undefined ? '' : nodeText(label).trim()) || undefined;
}

/** The custom properties the track and thumb metrics, and the tallest shown stop label's measured height, set on the root.
 *  The metrics go to the root's own properties, which a slider nested in this one does not inherit. */
function rootVarsOf({ trackHeight, thumbSize }: Pick<SliderProps, 'trackHeight' | 'thumbSize'>, stopLabelsH: number | null): CSSProperties | undefined {
  const vars: Record<string, string> = {};
  if (trackHeight !== undefined) vars['--_rp-track-height'] = length(trackHeight);
  if (thumbSize !== undefined) vars['--_rp-thumb-size'] = length(thumbSize);
  if (stopLabelsH !== null) vars['--rp-stop-labels-h'] = `${stopLabelsH}px`;
  if (stopLabelsH === 0) vars['--_rp-stop-gap'] = '0px';
  return Object.keys(vars).length > 0 ? (vars as CSSProperties) : undefined;
}

function stretchInVerticalFlow(track: HTMLElement): () => void {
  const root = track.closest(`.${s.root}`)!;
  const sync = (): void => {
    const parent = root.parentElement;
    const mode = parent && getComputedStyle(parent).writingMode;
    root.toggleAttribute('data-vertical-host', !!mode && mode !== 'horizontal-tb');
  };
  sync();
  const stop = watchStyled(track, sync);
  return () => {
    stop();
    root.removeAttribute('data-vertical-host');
  };
}

/** The slider proper, in track values: {@link Slider} maps an endless end's
 *  ±Infinity onto the end stop and back, and speaks it through `spokenAt`. */
export function SliderBody<T extends Thumb = Thumb>(
  given: PlainSliderProps<T> & {
    spokenAt?: (v: number, thumb: T) => string | undefined;
    /** A thumb's value in the terms the caller gave it, for a `valueText` function. Default: its track value. */
    valueOut?: (thumb: T) => unknown;
    /** The finite range, where the track runs past it to an endless end's stop. */
    range?: readonly [number, number];
    /** How a `bounds` function sees the thumbs: as the consumer gave them, an endless end's at ±Infinity. */
    boundsView?: BoundsView;
  },
): ReactElement {
  const { props, hold, refuses, edits } = useSliderEdits<T, typeof given>(given);
  const { thumbs, step, className, renderReadout, display } = props;
  const span = useSpan(props);
  const { stopList, stops } = span;
  const strict = props.snap === 'strict' && stops.length > 0;

  // The track on a line, the root on a curve: what holds the thumbs.
  const trackRef = useRef<HTMLDivElement | null>(null);
  // The value span on a line. Every pointer is measured against it, and thumbs, ticks
  // and stop labels are laid out inside it, so they agree by construction.
  const railRef = useRef<HTMLDivElement | null>(null);
  const railFrameRef = useRef<SVGSVGElement | null>(null);
  const paintRef = useRef<HTMLDivElement | null>(null);
  const bandRef = useRef<SVGPathElement | null>(null);
  const thumbEls = useRef<(HTMLDivElement | null)[]>([]);
  // On a curve, a hidden box as wide as `--rp-thumb-size`: the thumb length the span is inset by, with no thumb mounted too.
  const thumbProbeRef = useRef<HTMLSpanElement | null>(null);
  // The track, the rail and the painted layer, then each thumb, in their own px as the pointers are.
  const boxes = useBoxes(() => [trackRef.current, railRef.current, paintRef.current, ...thumbs.map((_, i) => thumbEls.current[i] ?? null)], { untransformed: true });
  // 14 only where nothing is laid out (jsdom), as the stylesheet's own default.
  const thumbLength = useBoxes(() => [thumbProbeRef.current], { untransformed: true })[0]?.width || 14;
  const shape = useRun().shape;
  const direction = useInlineDirection(trackRef);
  const ticked = (props.showStops ?? true) && stops.length > 0;
  const { geometry, run } = useSliderGeometry({
    shape, thumbFit: props.thumbFit ?? 'inside', thumbLength, direction, ticked,
    rail: () => railRef.current, railFrame: () => railFrameRef.current, band: () => bandRef.current,
  });
  const scale = useScale(span, strict, step, { scale: props.scale, stopSnapPx: props.stopSnapPx, range: props.range });
  const { valueToFraction } = scale;
  const dragSpan = dragSpanOf({ props, span, scale });
  const { dragged, regions, onThumbPointerDown, onThumbContextMenu, keyDown } = useSliderInput<T>({ props, edits, refuses, span, scale, geometry, trackRef, thumbAt: (i) => thumbEls.current[i] ?? null, direction, keyDirection: run ? screenDirection(run) : direction });

  const placement = props.readoutPlacement ?? 'none';
  const locale = useFieldLocale();
  const readoutOf = (t: T, i: number) => (renderReadout ? renderReadout(t, i) : <QuantityText value={t.value} display={display ?? READOUT} locale={locale} mute />);
  const readouts = placement === 'none' ? [] : thumbs.map((t, i) => ({ key: thumbKey(t, i), fraction: valueToFraction(t.value), content: readoutOf(t, i) }));

  const labeled = labeledStopsOf(stopList, props.stopLabels ?? 'all');
  const curved = geometry.curved && shape !== undefined;
  useListenOn(trackRef, curved ? null : stretchInVerticalFlow);
  const dots = thumbs.some((t) => thumbBoxOf(t.shape ?? props.thumbShape) === 'dot');
  const rootClass = [s.root, props.thumbFit === 'overhang' && s.overhang, labeled.length > 0 && s.withStopLabels, dots && s.dotThumbs, strict && s.strict, !trackTakesPress(props, refuses) && s.inertTrack, curved && s.curved, className].filter(Boolean).join(' ');
  const painted = props.renderTrack?.(trackCtxOf(run, boxes[0], boxes[2], boxes[1], valueToFraction, direction));

  // The tallest shown stop label's height, for the space below the track and the curved readouts to clear. Held as state, so
  // a label resizing on its own renders the readouts again and they restack where it moved them.
  const [stopLabelsH, reserveStopLabels] = useState<number | null>(null);
  const stopLabelsRef = useRef<HTMLDivElement | null>(null);

  const marks = (
    <>
      {ticked && <SliderTicks stops={stops} valueToFraction={valueToFraction} geometry={geometry} />}
      {labeled.length > 0 && (
        <SliderStopLabels labeled={labeled} selected={thumbs.map(t => t.value)} valueToFraction={valueToFraction} geometry={geometry} reserve={reserveStopLabels} layer={stopLabelsRef} />
      )}
      {/* One keyed list, so a region keeps its element, and its focus, as thumbs come and go after it. */}
      {[...thumbs.flatMap((thumb, i) => [
        regions.at(i),
        <SliderThumb<T>
          key={thumbKey(thumb, i)}
          thumb={thumb} first={i === 0}
          shape={thumb.shape ?? props.thumbShape}
          fraction={valueToFraction(thumb.value)}
          geometry={geometry}
          limits={reachOf(thumbs, i, dragSpan)}
          own={props}
          hold={hold.thumb}
          display={display}
          locale={locale}
          valueText={valueTextOf(thumb, props.valueOut)}
          spoken={props.spokenAt?.(thumb.value, thumb)}
          stopText={stopTextOf(stopList, thumb.value)}
          active={dragged === i}
          box={{ width: boxes[i + 3]?.width ?? 0, height: boxes[i + 3]?.height ?? 0 }}
          elRef={(el) => { thumbEls.current[i] = el; }}
          onPointerDown={onThumbPointerDown}
          onKeyDown={keyDown(i)}
          onContextMenu={onThumbContextMenu(i)}
        />,
      ]), regions.at(thumbs.length)]}
    </>
  );

  // On a curve there is no row beside the track, so 'inline-after' is drawn as 'below-thumb'.
  if (curved) {
    return hold.wrap(
      <div className={rootClass} style={rootVarsOf(props, stopLabelsH)} ref={trackRef} data-shape={shape.kind} data-held={hold.held}>
        <SliderBand shape={shape} faceRef={bandRef} ticked={ticked} />
        <span className={s.thumbProbe} ref={thumbProbeRef} aria-hidden="true" data-slider-thumb-probe="" />
        {props.renderTrack && <div className={s.paintLayer} ref={paintRef}>{painted}</div>}
        {marks}
        {run && placement !== 'none' && (
          <ReadoutsAlong run={run} band={bandRef} readouts={readouts} stopLabels={stopLabelsRef} thumbAt={(i) => thumbEls.current[i] ?? null} place={geometry.place} />
        )}
      </div>,
    );
  }

  return hold.wrap(
    <div className={rootClass} style={rootVarsOf(props, stopLabelsH)} data-held={hold.held}>
      <div className={s.row}>
      <div className={s.track} ref={trackRef} data-slider-track>
        {props.renderTrack && <div className={s.trackInner} ref={paintRef}>{painted}</div>}
        <div className={s.rail} ref={railRef} data-slider-rail>
          <svg className={s.railFrame} ref={railFrameRef} aria-hidden="true" />
          {marks}
        </div>
      </div>
      {placement === 'inline-after' && <ReadoutsInline readouts={readouts} />}
      </div>
      {placement === 'below-thumb' && <ReadoutsBelow readouts={readouts} place={geometry.place} />}
    </div>,
  );
}
