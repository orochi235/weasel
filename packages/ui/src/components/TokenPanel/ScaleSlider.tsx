import { useEffect, useRef, useState } from 'react';
import { isPrimaryPress } from '@weasel-js/gestures';
import { decimalPlaces } from '@weasel-js/quantity';
import { maxOf, minOf } from '@weasel-js/geom';
import { Slider } from '../Slider';
import own from './Scale.module.css';
import { type OnTokenChange, splitUnit, type TokenEntry, type TokenScale } from './tokenTypes';
import { type StepThumb, useScaleEdits } from './useScaleEdits';

/** Room past the outermost steps, as a factor, so an end thumb can still be dragged outward. */
const MARGIN = 1.5;

/** A plain thumb: the token's name labels it for a screen reader, and its readout shows the step. */
const BARE = { render: () => null };

/**
 * A scale's steps as thumbs on one track. The track is logarithmic: a scale grows by ratios, so equal ratios
 * sit an equal distance apart and the small end does not crowd together.
 */
export function ScaleSlider({
  group,
  tokens,
  labels,
  unit,
  generator,
  onChange,
  onScaleChange,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  labels: readonly string[];
  unit: string;
  generator?: TokenScale;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
}) {
  const amounts = tokens.map((t) => splitUnit(t.value)?.amount ?? 0);
  // Fine enough to move the smallest step by a third of itself or less, however round the amounts are now.
  const places = Math.min(4, Math.max(0, maxOf(amounts, decimalPlaces), Math.ceil(Math.log10(3 / minOf(amounts)))));
  const round = (n: number) => Number(n.toFixed(places));
  // A key press moves a step by this much: a log track's own step is smaller than the scale can write.
  const finest = 10 ** -places;
  // The track starts no lower than the least amount the slider can write, unless a step already sits below it.
  const lowest = minOf(amounts);
  const fit = [Math.log2(Math.min(lowest, Math.max(finest, lowest / MARGIN))), Math.log2(maxOf(amounts) * MARGIN)] as const;
  // Held from a press to its release: a range that followed the thumbs would move the track under the pointer.
  const [held, setHeld] = useState<readonly [number, number] | null>(null);
  // The pointer whose press holds it, so another finger's press or release leaves it be.
  const pointer = useRef<number | null>(null);
  const letGo = () => {
    pointer.current = null;
    setHeld(null);
  };
  // A drag cannot take its thumb off the held range, so it grows only to keep a step the host moved on the track.
  const [min, max] = held ? [Math.min(held[0], Math.log2(minOf(amounts))), Math.max(held[1], Math.log2(maxOf(amounts)))] : fit;
  useEffect(() => {
    if (!held) return;
    const release = (e: PointerEvent) => {
      if (pointer.current !== null && e.pointerId !== pointer.current) return;
      pointer.current = null;
      setHeld(null);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [held]);

  const thumbs: StepThumb[] = tokens.map((t, i) => ({
    token: t.name,
    value: Math.log2(amounts[i]!),
    label: t.name,
    shape: BARE,
    valueText: `${amounts[i]}${unit}`,
  }));

  const edits = useScaleEdits({ group, tokens, amounts, thumbs, unit, round, generator, onChange, onScaleChange });

  return (
    // A drag that ends where it began commits nothing, so a press, not a commit, starts a gesture afresh, from the
    // steps the Slider's drag starts from.
    <div className={own.gesture} onPointerDownCapture={(e) => {
        // The Slider ignores a press that is not primary, and one while another pointer holds its drag.
        if (!isPrimaryPress(e) || (pointer.current !== null && pointer.current !== e.pointerId)) return;
        pointer.current = e.pointerId;
        edits.begin();
        setHeld([min, max]);
      }}>
      <Slider<StepThumb>
        className={own.slider}
        thumbs={thumbs}
        min={min}
        max={max}
        step={0.001}
        keyStep={(thumb, steps) => {
          const now = 2 ** thumb.value;
          const amount = round(now + steps * finest);
          // A step finer than the slider writes stays put rather than round the wrong way.
          return amount > 0 && Math.sign(amount - now) === Math.sign(steps) ? Math.log2(amount) : thumb.value;
        }}
        thumbShape="dot" trackHeight="var(--wzl-slider-track-h)" thumbSize="var(--wzl-slider-thumb-size)"
        readoutPlacement="below-thumb"
        renderReadout={(_, i) => (
          <span className={own.readout} data-overridden={tokens[i]?.overridden ? '' : undefined}>
            <span className={own.label}>{labels[i]}</span>
            <span className={own.amount}>{amounts[i]}</span>
          </span>
        )}
        onInput={edits.commit}
        // Every end of the Slider's drag lets go of the range, a blur or a release it inferred included; the window's
        // pointerup and pointercancel still let go after a press that moved nothing.
        onChange={() => {
          edits.end();
          letGo();
        }}
        onCancel={() => {
          edits.cancel();
          letGo();
        }}
      />
    </div>
  );
}
