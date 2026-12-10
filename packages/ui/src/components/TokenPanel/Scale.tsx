import { useMemo } from 'react';
import { NumberField } from '../NumberField';
import { SegmentedBar, type SegmentedBarItem } from '../Segmented';
import { Reset, shortName, stepLabels, tipOf } from './parts';
import { ScaleSlider } from './ScaleSlider';
import type { ScaleDragCallbacks } from './useScaleEdits';
import s from './TokenPanel.module.css';
import {
  generatedAmounts,
  NUMBER_FORMAT,
  type OnTokenChange,
  refitScale,
  shownAlike,
  splitUnit,
  type TokenEntry,
  type TokenScale,
  type TokenScaleRule,
} from './tokenTypes';

const RULES: readonly SegmentedBarItem<TokenScaleRule['kind']>[] = [
  { value: 'factors', label: 'each', ariaLabel: 'factors' },
  { value: 'ratio', label: 'ratio' },
  { value: 'step', label: 'step' },
];

function ScaleRuleControls({
  group,
  scale,
  amounts,
  onScaleChange,
}: {
  group: string;
  scale: TokenScale;
  amounts: readonly number[];
  onScaleChange: (scale: TokenScale) => void;
}) {
  const { rule } = scale;
  const param =
    rule.kind === 'ratio'
      ? { key: 'ratio' as const, value: rule.ratio }
      : rule.kind === 'step'
        ? { key: 'step' as const, value: rule.step }
        : null;
  return (
    <div className={s.rule}>
      <span className={s.stepEdit}>
        <span className={s.ruleLabel}>base</span>
        <NumberField
          className={s.number}
          aria-label={`${group} base`}
          value={scale.base}
          hideSteppers
          formatOptions={NUMBER_FORMAT}
          onChange={(base) => {
            if (Number.isFinite(base) && !shownAlike(base, scale.base)) onScaleChange({ ...scale, base });
          }}
        />
      </span>
      <SegmentedBar
        aria-label={`${group} rule`}
        size="sm"
        items={RULES}
        value={rule.kind}
        onChange={(kind) => {
          if (kind && kind !== rule.kind) onScaleChange(refitScale(scale, kind, amounts));
        }}
      />
      {param ? (
        <span className={s.stepEdit}>
          {param.key === 'ratio' ? <span className={s.op}>×</span> : <span className={s.op}>+</span>}
          <NumberField
            className={s.number}
            aria-label={`${group} ${param.key}`}
            value={param.value}
            hideSteppers
            formatOptions={NUMBER_FORMAT}
            onChange={(value) => {
              if (Number.isFinite(value) && !shownAlike(value, param.value)) onScaleChange({ ...scale, rule: { kind: param.key, [param.key]: value } as TokenScaleRule });
            }}
          />
        </span>
      ) : null}
    </div>
  );
}

/** A group of sizes: its name on the rail, a slider with a thumb per step under it and a field per step under that,
 *  and its base and rule beside the name when it is generated. */
export function Scale({
  group,
  tokens,
  panelTokens = tokens,
  generator,
  prefix,
  onChange,
  onScaleChange,
  drag,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  /** The group's tokens across the panel, which a rule switch fits to, though another section draws some. Default
   *  `tokens`. */
  panelTokens?: readonly TokenEntry[];
  generator?: TokenScale;
  prefix: string;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
  drag?: ScaleDragCallbacks;
}) {
  const labels = useMemo(() => stepLabels(tokens.map((t) => shortName(t.name, prefix))), [tokens, prefix]);
  // CSS units are case-insensitive, so 4PX and 8px share one.
  const units = new Set(tokens.map((t) => (splitUnit(t.value)?.unit ?? '').toLowerCase()));
  const unit = units.size === 1 ? [...units][0]! : null;
  const overridden = tokens.filter((t) => t.overridden);
  // A step the panel leaves out, as a filter does, refits from what the rule gives it.
  const generated = generator ? generatedAmounts(generator) : [];
  return (
    <div className={s.scale} role="group" aria-label={group}>
      <span className={s.name} title={group}>
        {shortName(group, prefix)}
        {unit ? <span className={s.unit}> {unit}</span> : null}
      </span>
      {overridden.length > 0 ? (
        <Reset
          name={group}
          onPress={() => {
            for (const t of overridden) onChange(t.name, null);
          }}
        />
      ) : null}
      <div className={s.scaleBody}>
        {generator && onScaleChange ? (
          <ScaleRuleControls
            group={group}
            scale={generator}
            amounts={generator.tokens.map(
              (name, i) => splitUnit(panelTokens.find((t) => t.name === name)?.value ?? '')?.amount ?? generated[i] ?? generator.base,
            )}
            onScaleChange={(next) => onScaleChange(group, next)}
          />
        ) : null}
        {unit !== null && tokens.every((t) => (splitUnit(t.value)?.amount ?? 0) > 0) ? (
          <ScaleSlider
            group={group}
            tokens={tokens}
            labels={labels}
            unit={unit}
            generator={generator}
            onChange={onChange}
            onScaleChange={onScaleChange}
            drag={drag}
          />
        ) : null}
        {/* A typed step is a token edit, where a dragged one may refit the rule's factors. */}
        <div className={s.steps}>
          {tokens.map((t, i) => (
            <ScaleStep key={t.name} token={t} label={labels[i] ?? t.name} showUnit={unit === null} onChange={onChange} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** One step as a number, its exact value typed in, with a reset while it is overridden. */
function ScaleStep({
  token,
  label,
  showUnit,
  onChange,
}: {
  token: TokenEntry;
  label: string;
  showUnit: boolean;
  onChange: OnTokenChange;
}) {
  const split = splitUnit(token.value);
  if (!split) return null;
  return (
    <div className={s.step} role="group" aria-label={token.name} title={tipOf(token)} data-overridden={token.overridden ? '' : undefined}>
      <span className={s.stepLabel}>{label}</span>
      <span className={s.stepEdit}>
        <NumberField
          className={s.number}
          aria-label={`${token.name} value`}
          value={split.amount}
          hideSteppers
          formatOptions={NUMBER_FORMAT}
          onChange={(amount) => {
            if (Number.isFinite(amount) && !shownAlike(amount, split.amount)) onChange(token.name, `${amount}${split.unit}`);
          }}
        />
        {showUnit && split.unit ? <span className={s.unit}>{split.unit}</span> : null}
        {token.overridden ? <Reset name={token.name} onPress={() => onChange(token.name, null)} /> : null}
      </span>
    </div>
  );
}
