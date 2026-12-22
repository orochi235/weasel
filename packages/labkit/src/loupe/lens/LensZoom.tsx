import { multiplier, qty } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { isPrimaryPress, openPointerSession, type PointerSession } from '@weasel-js/routing';
import { Along } from '@weasel-js/ui/components/Along';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { LoupeShape } from '../lite/types';
import { FACTOR_MAX, FACTOR_MIN, FACTOR_STOPS } from './lensActionDefs';
import { settingsOf } from './lensScene';
import type { LensScene } from './lensTypes';
import { zoomTrackOf } from './lensZoomTrack';
import { createZoomWrites } from './zoomWrites';

const times = (factor: number): string => qty(factor, multiplier()).text;
const STOPS = FACTOR_STOPS.map((value) => ({ value, label: times(value) }));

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
 * writes the factor as those keys do, so the reticle resizes with it. A whole drag is one undo entry, and canceling restores the
 * starting factor while preserving other scene edits.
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
  const [writes] = useState(createZoomWrites);
  const releaseRef = useLatest(onRelease);
  const press = useRef<PointerSession | null>(null);
  // Whether a press has ended ahead of the slider's edit, which hears the same release after it.
  const owed = useRef(false);
  useEffect(() => () => press.current?.cancel(), []);
  const handBack = () => {
    owed.current = writes.open;
    if (!owed.current) releaseRef.current?.();
  };
  const watchPress = (down: ReactPointerEvent) => {
    // A second pointer leaves the first in charge.
    if (!isPrimaryPress(down) || press.current?.active) return;
    // The slider runs the drag and takes its Escape: this only hears the press end, which a press that moved nothing
    // tells the slider's callbacks nothing of.
    press.current = openPointerSession(
      down.currentTarget,
      down,
      {
        onEnd: handBack,
        onCancel: (reason) => {
          if (reason !== 'aborted' && reason !== 'superseded') handBack();
        },
      },
      { capture: false, escape: false },
    );
  };
  const thumbs = useMemo<Thumb[]>(() => [{ value: factor, valueText: times(factor) }], [factor]);
  const write = ([thumb]: Thumb[]) => {
    if (thumb === undefined || thumb.value === settingsOf(scene, lensId)?.factor) return;
    onFocus?.(lensId);
    writes.write(scene, lensId, thumb.value);
  };
  const over = () => {
    if (owed.current) handBack();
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
      onInput={write}
      onChange={(next) => {
        write(next);
        writes.settle();
        over();
      }}
      onCancel={() => {
        writes.cancel();
        over();
      }}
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
