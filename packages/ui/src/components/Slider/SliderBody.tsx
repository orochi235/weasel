import { useRef, type CSSProperties, type ReactElement } from 'react';
import { useRun } from '../Run';
import { useInlineDirection } from '../Along/useRowRun';
import { screenDirection } from '../Along/rowRun';
import { QuantityText } from '../QuantityText';
import { useFieldLocale } from '../../useFieldLocale';
import { ReadoutsAlong } from './ReadoutsAlong';
import { ReadoutsBelow } from './ReadoutsBelow';
import s from './Slider.module.css';
import { SliderBand } from './SliderBand';
import { useSliderRegions } from './SliderRegion';
import { SliderStopLabels, SliderTicks, labeledStopsOf } from './SliderMarks';
import { SliderThumb } from './SliderThumb';
import { READOUT } from './stops';
import { reachOf } from './thumbDragValues';
import { onThumbKeyDown } from './thumbKeys';
import type { SliderProps, Thumb } from './types';
import { useBoxes } from './useBoxes';
import { useSliderPointer } from './useSliderPointer';
import { trackCtxOf, useSliderGeometry } from './useSliderGeometry';
import { useCancelWhenHeld, useSliderHold } from './useSliderHold';
import { useScale, useSpan } from './useSpan';
import { useThumbDrags } from './useThumbDrags';

const length = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);

/** The custom properties the track and thumb metrics set on the root. */
function rootVarsOf({ trackHeight, thumbSize }: Pick<SliderProps, 'trackHeight' | 'thumbSize'>): CSSProperties | undefined {
  const vars: Record<string, string> = {};
  if (trackHeight !== undefined) vars['--rp-track-height'] = length(trackHeight);
  if (thumbSize !== undefined) vars['--rp-thumb-size'] = length(thumbSize);
  return Object.keys(vars).length > 0 ? (vars as CSSProperties) : undefined;
}

/** The slider proper, in track values: {@link Slider} maps an endless end's
 *  ±Infinity onto the end stop and back, and speaks it through `spokenAt`. */
export function SliderBody<T extends Thumb = Thumb>(
  props: SliderProps<T> & {
    spokenAt?: (v: number, thumb: T) => string | undefined;
    /** The finite range, where the track runs past it to an endless end's stop. */
    range?: readonly [number, number];
  },
): ReactElement {
  const { thumbs, step, constraint, className } = props;

  const span = useSpan(props);
  const { stopList, stops, min, max } = span;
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
  // The track, the rail and the painted layer, then each thumb, in their own px as the pointers are.
  const boxes = useBoxes(() => [trackRef.current, railRef.current, paintRef.current, ...thumbs.map((_, i) => thumbEls.current[i] ?? null)], { untransformed: true });
  const thumbLength = useBoxes(() => [thumbEls.current[0] ?? null], { untransformed: true })[0]?.width || 14;
  const shape = useRun().shape;
  const direction = useInlineDirection(trackRef);
  const { geometry, run } = useSliderGeometry({
    shape, thumbFit: props.thumbFit ?? 'inside', thumbLength, direction,
    rail: () => railRef.current, railFrame: () => railFrameRef.current, band: () => bandRef.current,
  });
  const scale = useScale(span, strict, step, { scale: props.scale, stopSnapPx: props.stopSnapPx, range: props.range });
  const { valueToFraction, valueAt } = scale;
  const drags = useThumbDrags<T>({ props, span, scale, geometry });
  const hold = useSliderHold(props);
  const regions = useSliderRegions<T>({ props: hold.refuses ? { ...props, regionDrag: false } : props, min, max, scale, geometry, direction, busy: drags.held });
  useCancelWhenHeld(hold.refuses, drags.cancel, regions.cancel);
  // One press owns the slider: a second finger starts neither a thumb drag nor a region drag.
  const busy = () => drags.held() || regions.held();
  const pointer = hold.pointer(useSliderPointer<T>({ thumbs, props, min, max, trackRef, geometry, valueAt, valueToFraction, onInput: drags.onInput, onChange: drags.onChange, drags: { ...drags, held: busy } }));
  const keyDown = hold.keys(onThumbKeyDown<T>({ thumbs, stops, min, max, step, constraint, keyStep: props.keyStep, range: props.range, onInput: drags.onInput, onChange: drags.onChange, direction: run ? screenDirection(run) : direction, busy }));

  const placement = props.readoutPlacement ?? 'none';
  const { renderReadout, display } = props;
  const locale = useFieldLocale();
  const readoutOf = (t: T, i: number) => (renderReadout ? renderReadout(t, i) : <QuantityText value={t.value} display={display ?? READOUT} locale={locale} mute />);

  const labeled = labeledStopsOf(stopList, props.stopLabels ?? 'all');
  const curved = geometry.curved && shape !== undefined;
  const rootClass = [s.root, props.thumbFit === 'overhang' && s.overhang, labeled.length > 0 && s.withStopLabels, strict && s.strict, curved && s.curved, className].filter(Boolean).join(' ');
  const painted = props.renderTrack?.(trackCtxOf(run, boxes[0], boxes[2], boxes[1], valueToFraction, direction));

  const marks = (
    <>
      {(props.showStops ?? true) && stops.length > 0 && <SliderTicks stops={stops} valueToFraction={valueToFraction} geometry={geometry} />}
      {labeled.length > 0 && (
        <SliderStopLabels labeled={labeled} selected={thumbs.map(t => t.value)} valueToFraction={valueToFraction} geometry={geometry} />
      )}
      {/* One keyed list, so a region keeps its element, and its focus, as thumbs come and go after it. */}
      {[...thumbs.flatMap((thumb, i) => [
        regions.at(i),
        <SliderThumb<T>
          key={`thumb-${i}`}
          thumb={thumb} first={i === 0}
          shape={thumb.shape ?? props.thumbShape}
          fraction={valueToFraction(thumb.value)}
          geometry={geometry}
          limits={reachOf(thumbs, i, { min, max, step, ordered: constraint === 'ordered' })}
          own={props}
          hold={hold.thumb}
          display={display}
          locale={locale}
          spoken={props.spokenAt?.(thumb.value, thumb)}
          active={drags.dragged === i}
          box={{ width: boxes[i + 3]?.width ?? 0, height: boxes[i + 3]?.height ?? 0 }}
          elRef={(el) => { thumbEls.current[i] = el; }}
          onPointerDown={pointer.onThumbPointerDown(i)}
          onKeyDown={keyDown(i)}
          onContextMenu={pointer.onThumbContextMenu(i)}
        />,
      ]), regions.at(thumbs.length)]}
    </>
  );

  // On a curve there is no row beside the track, so 'inline-after' is drawn as 'below-thumb'.
  if (curved) {
    return hold.wrap(
      <div className={rootClass} style={rootVarsOf(props)} ref={trackRef} data-shape={shape.kind} data-held={hold.held}>
        <SliderBand shape={shape} faceRef={bandRef} onPointerDown={pointer.onTrackPointerDown} />
        {props.renderTrack && <div className={s.paintLayer} ref={paintRef}>{painted}</div>}
        {marks}
        {run && placement !== 'none' && (
          <ReadoutsAlong readouts={thumbs.map((t, i) => ({ g: valueToFraction(t.value), content: readoutOf(t, i) }))} place={geometry.place} length={run.length} />
        )}
      </div>,
    );
  }

  return hold.wrap(
    <div className={rootClass} style={rootVarsOf(props)} data-held={hold.held}>
      <div className={s.row}>
      <div className={s.track} ref={trackRef} onPointerDown={pointer.onTrackPointerDown} data-slider-track>
        {props.renderTrack && <div className={s.trackInner} ref={paintRef}>{painted}</div>}
        <div className={s.rail} ref={railRef} data-slider-rail>
          <svg className={s.railFrame} ref={railFrameRef} aria-hidden="true" />
          {marks}
        </div>
      </div>
      {placement === 'inline-after' && (
        <span data-readout="inline" className={s.readoutInline}>
          {thumbs.map((t, i) => (
            <span key={i}>{i > 0 ? ' / ' : ''}{readoutOf(t, i)}</span>
          ))}
        </span>
      )}
      </div>
      {placement === 'below-thumb' && (
        <ReadoutsBelow readouts={thumbs.map((t, i) => ({ fraction: valueToFraction(t.value), content: readoutOf(t, i) }))} place={geometry.place} />
      )}
    </div>,
  );
}
