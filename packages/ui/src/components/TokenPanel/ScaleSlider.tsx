import { useMemo } from 'react';
import { useFieldLocale } from '../../useFieldLocale';
import { Slider } from '../Slider';
import type { AmountGrid } from './amountGrid';
import own from './Scale.module.css';
import { NUMBER_FORMAT, type OnTokenChange, type TokenEntry, type TokenScale } from './tokenTypes';
import type { ScaleDragCallbacks } from './useScaleEdits';
import { type StepThumb, useScaleEdits } from './useScaleEdits';

/** A plain dot: the token's name labels it for a screen reader, and its readout shows the step. */
const BARE = { render: () => null, box: 'dot' } as const;

/**
 * A scale's steps as thumbs on one track. The track is logarithmic: a scale grows by ratios, so equal ratios
 * sit an equal distance apart and the small end does not crowd together.
 */
export function ScaleSlider({
  group,
  tokens,
  panelTokens,
  amounts,
  grid,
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
  /** Each token's amount, all positive, and the amounts the slider writes for them. */
  amounts: readonly number[];
  grid: AmountGrid;
  labels: readonly string[];
  unit: string;
  generator?: TokenScale;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
  drag?: ScaleDragCallbacks;
}) {
  const { amounts: drawn, range: [min, max], ...edits } = useScaleEdits({
    group, tokens, panelTokens, amounts, unit, grid, generator, onChange, onScaleChange, ...drag,
  });

  // As the steps' number fields write them.
  const locale = useFieldLocale();
  const format = useMemo(() => new Intl.NumberFormat(locale, NUMBER_FORMAT), [locale]);
  const shown = drawn.map((n) => format.format(n));

  const thumbs: StepThumb[] = tokens.map((t, i) => ({
    id: t.name,
    value: Math.log2(drawn[i]!),
    label: t.name,
    shape: BARE,
    valueText: `${shown[i]}${unit}`,
  }));

  return (
    <div className={own.gesture}>
      <Slider<StepThumb>
        className={own.slider}
        thumbs={thumbs}
        min={min}
        max={max}
        keyStep={edits.keyStep}
        trackHeight="var(--wzl-slider-track-h)" thumbSize="var(--wzl-slider-thumb-size)"
        readoutPlacement="below-thumb"
        renderReadout={(_, i) => (
          <span className={own.readout} data-overridden={tokens[i]?.overridden ? '' : undefined}>
            <span className={own.label}>{labels[i]}</span>
            <span className={own.amount}>{shown[i]}</span>
          </span>
        )}
        onInput={edits.onInput}
        onChange={edits.onChange}
        onCancel={edits.onCancel}
      />
    </div>
  );
}
