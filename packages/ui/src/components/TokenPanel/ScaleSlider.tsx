import { useEffect, useRef, useState } from 'react';
import { isPrimaryPress } from '@weasel-js/gestures';
import { decimalPlaces } from '@weasel-js/quantity';
import { maxOf, minOf } from '@weasel-js/geom';
import { Slider, type Thumb } from '../Slider';
import own from './Scale.module.css';
import {
  generatedAmounts,
  type OnTokenChange,
  roundFit,
  shownAlike,
  splitUnit,
  type TokenEntry,
  type TokenScale,
} from './tokenTypes';

/** Room past the outermost steps, as a factor, so an end thumb can still be dragged outward. */
const MARGIN = 1.5;

/** A plain thumb: the token's name labels it for a screen reader, and its readout shows the step. */
const BARE = { render: () => null };

interface StepThumb extends Thumb {
  token: string;
}

/** A gesture's start: each step as it stood, by name, and what the gesture has written since. */
interface Gesture {
  steps: Map<string, { entry: TokenEntry; thumb: number; amount: number }>;
  generator?: TokenScale;
  /** Whether every shown step stood where the generator puts it. */
  generated: boolean;
  /** The steps it has moved, and of those the ones it wrote as token edits. */
  moved: Set<string>;
  touched: Set<string>;
  refit: boolean;
}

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

  const factors = generator?.rule.kind === 'factors' && onScaleChange ? generator.rule.factors : null;
  const thumbs: StepThumb[] = tokens.map((t, i) => ({
    token: t.name,
    value: Math.log2(amounts[i]!),
    label: t.name,
    shape: BARE,
    valueText: `${amounts[i]}${unit}`,
  }));

  // What the gesture began from, so Escape can put back each step it wrote and the rule it refit.
  const pressed = useRef<Gesture | null>(null);
  const begin = (): Gesture => ({
    steps: new Map(tokens.map((t, i) => [t.name, { entry: t, thumb: thumbs[i]!.value, amount: amounts[i]! }])),
    generator,
    // A factor drag regenerates every step, so it is the way only while each shown step is the one its rule gives.
    generated:
      generator !== undefined &&
      generatedAmounts(generator).every((made, i) => {
        const at = tokens.findIndex((t) => t.name === generator.tokens[i]);
        return at < 0 || (made !== undefined && shownAlike(amounts[at]!, made));
      }),
    moved: new Set(),
    touched: new Set(),
    refit: false,
  });
  const commit = (next: StepThumb[]) => {
    const was = (pressed.current ??= begin());
    let fitted = was.generated ? factors : null;
    for (const thumb of next) {
      // A thumb the gesture has not moved comes back as it was at the press, though the host may have moved or
      // reordered its step since; and its amount may not survive `round`.
      const from = was.steps.get(thumb.token);
      if (!from || (thumb.value === from.thumb && !was.moved.has(thumb.token))) continue;
      was.moved.add(thumb.token);
      const i = tokens.findIndex((t) => t.name === thumb.token);
      const amount = round(2 ** thumb.value);
      if (i < 0 || amount === amounts[i] || amount <= 0) continue;
      const at = generator ? generator.tokens.indexOf(thumb.token) : -1;
      const factor = generator && generator.base > 0 ? roundFit(amount / generator.base) : 0;
      // A factor reaches the dragged amount only from a positive base, only for a step it has an entry for, and only
      // when it does not round away to nothing.
      if (fitted && factor > 0 && at >= 0 && at < fitted.length) {
        fitted = fitted.map((f, j) => (j === at ? factor : f));
      } else if (thumb.value === from.thumb || amount === from.amount) {
        // Back where it began: the step it wrote goes back to what it was, override or none.
        if (was.touched.delete(thumb.token)) onChange(thumb.token, from.entry.overridden ? from.entry.value : null);
      } else {
        was.touched.add(thumb.token);
        onChange(thumb.token, `${amount}${unit}`);
      }
    }
    if (fitted !== factors && fitted && generator) {
      was.refit = true;
      onScaleChange?.(group, { ...generator, rule: { kind: 'factors', factors: fitted } });
    }
  };
  const cancel = () => {
    const was = pressed.current;
    pressed.current = null;
    if (!was) return;
    for (const [name, { entry }] of was.steps) if (was.touched.has(name)) onChange(name, entry.overridden ? entry.value : null);
    if (was.refit && was.generator) onScaleChange?.(group, was.generator);
  };

  return (
    // A drag that ends where it began commits nothing, so a press, not a commit, starts a gesture afresh, from the
    // steps the Slider's drag starts from.
    <div className={own.gesture} onPointerDownCapture={(e) => {
        // The Slider ignores a press that is not primary, and one while another pointer holds its drag.
        if (!isPrimaryPress(e) || (pointer.current !== null && pointer.current !== e.pointerId)) return;
        pointer.current = e.pointerId;
        pressed.current = begin();
        setHeld([min, max]);
      }}>
      <Slider<StepThumb>
        className={own.slider}
        thumbs={thumbs}
        min={min}
        max={max}
        step={0.001}
        keyStep={(thumb, steps) => Math.log2(Math.max(finest, round(2 ** thumb.value + steps * finest)))}
        thumbShape="dot" trackHeight="var(--wzl-slider-track-h)" thumbSize="var(--wzl-slider-thumb-size)"
        readoutPlacement="below-thumb"
        renderReadout={(_, i) => (
          <span className={own.readout} data-overridden={tokens[i]?.overridden ? '' : undefined}>
            <span className={own.label}>{labels[i]}</span>
            <span className={own.amount}>{amounts[i]}</span>
          </span>
        )}
        onInput={commit}
        // Every end of the Slider's drag lets go of the range, a blur or a release it inferred included; the window's
        // pointerup and pointercancel still let go after a press that moved nothing.
        onChange={() => {
          pressed.current = null;
          letGo();
        }}
        onCancel={() => {
          cancel();
          letGo();
        }}
      />
    </div>
  );
}
