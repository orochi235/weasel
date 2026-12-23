import { decimalPlaces } from '@weasel-js/quantity';
import { maxOf, minOf } from '@weasel-js/geom';
import { Slider } from '../Slider';
import own from './Scale.module.css';
import { type OnTokenChange, splitUnit, type TokenEntry, type TokenScale } from './tokenTypes';
import type { ScaleDragCallbacks } from './useScaleEdits';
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
  panelTokens,
  labels,
  unit,
  generator,
  onChange,
  onScaleChange,
  drag,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  /** The group's tokens across the panel, which a rule's edit regenerates with these. */
  panelTokens: readonly TokenEntry[];
  labels: readonly string[];
  unit: string;
  generator?: TokenScale;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
  drag?: ScaleDragCallbacks;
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
  const { amounts: drawn, range: [min, max], ...edits } = useScaleEdits({
    group, tokens, panelTokens, amounts, unit, round, finest, generator, onChange, onScaleChange, range: fit, ...drag,
  });

  const thumbs: StepThumb[] = tokens.map((t, i) => ({
    id: t.name,
    value: Math.log2(drawn[i]!),
    label: t.name,
    shape: BARE,
    valueText: `${drawn[i]}${unit}`,
  }));

  return (
    <div className={own.gesture}>
      <Slider<StepThumb>
        className={own.slider}
        thumbs={thumbs}
        min={min}
        max={max}
        step={0.001}
        keyStep={edits.keyStep}
        thumbShape="dot" trackHeight="var(--wzl-slider-track-h)" thumbSize="var(--wzl-slider-thumb-size)"
        readoutPlacement="below-thumb"
        renderReadout={(_, i) => (
          <span className={own.readout} data-overridden={tokens[i]?.overridden ? '' : undefined}>
            <span className={own.label}>{labels[i]}</span>
            <span className={own.amount}>{drawn[i]}</span>
          </span>
        )}
        onInput={edits.onInput}
        onChange={edits.onChange}
        onCancel={edits.onCancel}
      />
    </div>
  );
}
