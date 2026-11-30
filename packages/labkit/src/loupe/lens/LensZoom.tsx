import { multiplier, qty } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { Along } from '@weasel-js/ui/components/Along';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef } from 'react';
import type { LoupeShape } from '../lite/types';
import { FACTOR_MAX, FACTOR_MIN, FACTOR_STOPS } from './lensActionDefs';
import { applyLensOps, setLensOps, settingsOf } from './lensScene';
import type { LensScene } from './lensTypes';
import { zoomTrackOf } from './lensZoomTrack';

const times = (factor: number): string => qty(factor, multiplier()).text;
const STOPS = FACTOR_STOPS.map((value) => ({ value, label: times(value) }));

/** Runs `fn` once `e`, being dispatched now, has reached its last listener: its bubble to `view`, or, if a listener
 *  stopped it short of there, the next task. */
function afterDispatch(view: Window, e: Event, fn: () => void): void {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    view.removeEventListener(e.type, onBubble);
    fn();
  };
  const onBubble = (ev: Event) => {
    if (ev === e) finish();
  };
  view.addEventListener(e.type, onBubble);
  view.setTimeout(finish, 0);
}

/** Props for `<LensZoom>`. */
export interface LensZoomProps<C> {
  scene: LensScene<C>;
  lensId: string;
  factor: number;
  shape: LoupeShape;
  /** The body's interior, in px. */
  size: { width: number; height: number };
  /** Called with this lens's id as the zoom writes, so the lens actions land on it after. */
  onFocus?: (lensId: string) => void;
  /** Called when a press on the zoom ends, to hand the keys back to the lens canvas: the zoom sits outside it. */
  onRelease?: () => void;
}

/**
 * A lens body's zoom: a slider across the bottom of its rim, stopping at the factors the zoom keys step through. It
 * writes the factor as those keys do, so the reticle resizes with it, and a whole drag folds into one undo entry.
 * Only its band and thumb take presses; a press anywhere else on the body reaches the body. A press reaches neither the
 * lens canvas's input element nor its dispatcher, so `onRelease` hands both back when it ends; the arrow keys on a
 * thumb reached by Tab keep it.
 */
export function LensZoom<C>({
  scene,
  lensId,
  factor,
  shape,
  size,
  onFocus,
  onRelease,
}: LensZoomProps<C>) {
  const gesture = useRef(0);
  const releaseRef = useLatest(onRelease);
  const press = useRef<(() => void) | null>(null);
  useEffect(() => () => press.current?.(), []);
  const watchPress = (down: ReactPointerEvent) => {
    press.current?.();
    const view = down.currentTarget.ownerDocument.defaultView ?? window;
    const end = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      stop();
      // After every listener of this event, the slider's included, so its commit lands in the press's undo entry
      // first. A browser runs microtasks between listeners, so a microtask here would come before the slider's.
      afterDispatch(view, e, () => {
        gesture.current += 1;
        releaseRef.current?.();
      });
    };
    const stop = () => {
      view.removeEventListener('pointerup', end, true);
      view.removeEventListener('pointercancel', end, true);
      press.current = null;
    };
    view.addEventListener('pointerup', end, true);
    view.addEventListener('pointercancel', end, true);
    press.current = stop;
  };
  const thumbs = useMemo<Thumb[]>(() => [{ value: factor, valueText: times(factor) }], [factor]);
  const write = (next: Thumb[], done: boolean) => {
    const value = next[0]?.value;
    if (value !== undefined && value !== settingsOf(scene, lensId)?.factor) {
      onFocus?.(lensId);
      scene.batch(
        'zoom lens',
        () => applyLensOps(scene, setLensOps(scene, lensId, { factor: value })),
        {
          coalesceKey: `lens-zoom:${lensId}:${gesture.current}`,
        },
      );
    }
    if (done && !press.current) gesture.current += 1;
  };
  const slider = (
    <Slider
      aria-label="Zoom"
      min={FACTOR_MIN}
      max={FACTOR_MAX}
      stops={STOPS}
      spacing="even"
      snap="strict"
      thumbShape="dot"
      trackHeight="var(--wzl-slider-track-h)"
      thumbSize="var(--wzl-slider-thumb-size)"
      thumbs={thumbs}
      onInput={(next) => write(next, false)}
      onChange={(next) => write(next, true)}
    />
  );
  const track = zoomTrackOf(shape, size);
  return (
    <div className="lk-lens-zoom" data-track={track.kind} onPointerDownCapture={watchPress}>
      {track.kind === 'arc' ? (
        <Along arc={track.arc}>{slider}</Along>
      ) : (
        <Along shape={track.shape}>{slider}</Along>
      )}
    </div>
  );
}
