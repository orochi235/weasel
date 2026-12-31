import { memo, useMemo, type CSSProperties } from 'react';
import { maxOf } from '@weasel-js/geom';
import { SegmentedBar, type SegmentedBarItem } from '../Segmented';
import { AmountField } from './AmountField';
import { amountGrid } from './amountGrid';
import { resetTokens } from './items';
import { Reset, shortName, stepLabels, tipOf } from './parts';
import { sameGroup } from './sameDrawn';
import { ScaleSlider } from './ScaleSlider';
import { groupMark } from './useStillSections';
import type { ScaleDragCallbacks } from './useScaleEdits';
import s from './TokenPanel.module.css';
import {
  type OnTokenChange,
  refitScale,
  splitUnit,
  standingAmounts,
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
        <AmountField label={`${group} base`} value={scale.base} onChange={(base) => onScaleChange({ ...scale, base })} />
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
          <AmountField
            label={`${group} ${param.key}`}
            value={param.value}
            onChange={(value) => onScaleChange({ ...scale, rule: { kind: param.key, [param.key]: value } as TokenScaleRule })}
          />
        </span>
      ) : null}
    </div>
  );
}

/** The width a step's cell keeps for the longest of `units` beside its field. */
const unitRoom = (units: ReadonlySet<string>) =>
  ({ '--tp-unit-room': `calc(${maxOf([...units], (u) => u.length)}ch + var(--wzl-space-1))` }) as CSSProperties;

/** A group of sizes: its name on the rail, a slider with a thumb per step under it and a field per step under that,
 *  and its base and rule beside the name when it is generated. */
export const Scale = memo(function Scale({
  group,
  tokens,
  panelTokens,
  generator,
  prefix,
  onChange,
  onScaleChange,
  drag,
}: {
  group: string;
  tokens: readonly TokenEntry[];
  /** The group's tokens across the panel, some of which another section may draw, or none: what the group's rule and reset cover. */
  panelTokens: readonly TokenEntry[];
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
  const steps = tokens.map((t) => splitUnit(t.value)?.amount ?? 0);
  const grid = steps.every((n) => n > 0) ? amountGrid(steps) : null;
  const overridden = resetTokens('scale', tokens, panelTokens, generator);
  return (
    <div className={s.scale} role="group" aria-label={group} {...groupMark(group)}>
      <span className={s.name} title={group}>
        {shortName(group, prefix)}
        {unit ? <span className={s.unit}> {unit}</span> : null}
      </span>
      {overridden.length > 0 ? (
        <Reset name={group} onPress={() => onChange(overridden.map(({ name }) => ({ name, value: null })))} />
      ) : null}
      <div className={s.scaleBody}>
        {generator && onScaleChange ? (
          <ScaleRuleControls
            group={group}
            scale={generator}
            amounts={standingAmounts(generator, panelTokens)}
            onScaleChange={(next) => onScaleChange(group, next)}
          />
        ) : null}
        {unit !== null && grid ? (
          <ScaleSlider
            group={group}
            tokens={tokens}
            panelTokens={panelTokens}
            amounts={steps}
            grid={grid}
            labels={labels}
            unit={unit}
            generator={generator}
            onChange={onChange}
            onScaleChange={onScaleChange}
            drag={drag}
          />
        ) : null}
        {/* A typed step is a token edit, where a dragged one may refit the rule's factors. */}
        <div className={s.steps} style={unit === null ? unitRoom(units) : undefined}>
          {tokens.map((t, i) => (
            <ScaleStep key={t.name} token={t} label={labels[i] ?? t.name} showUnit={unit === null} onChange={onChange} />
          ))}
        </div>
      </div>
    </div>
  );
}, sameGroup);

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
        <AmountField label={`${token.name} value`} value={split.amount} onChange={(amount) => onChange([{ name: token.name, value: `${amount}${split.unit}` }])} />
        {showUnit && split.unit ? <span className={s.unit}>{split.unit}</span> : null}
        {token.overridden ? <Reset name={token.name} onPress={() => onChange([{ name: token.name, value: null }])} /> : null}
      </span>
    </div>
  );
}
