import { getOwn } from '@weasel-js/registry';
import { isByAxis, serializeTokenValue, textTypeOf, tokenValueFromText, type AxisDefs, type Varying } from '@weasel-js/theme';
import type { SemanticRule } from '@weasel-js/theme/engine';
import { Button } from '@weasel-js/ui/components/Button';
import { PropertyField, PropertyGroup, PropertyPanel, PropertyRow } from '@weasel-js/ui/components/Properties';
import { TokenField } from '@weasel-js/ui/components/TokenField';
import { useState } from 'react';
import styles from '../ThemeEditor.module.css';
import { ratioText } from '../theme/issues';
import { ruleProblemOf } from '../theme/model';
import { ruleKindOptions, writeLeaf, type RuleSearch, type Where } from '../theme/ruleSearch';
import { ruleKind, type SemanticRowView } from '../theme/semantics';

type Ramps = Readonly<Record<string, readonly string[]>>;
/** Each ramp's steps wherever a rule applies. */
type RampsWhere = (where: Where) => Ramps;

/** A variation Varies by turned off, and the branch whose rule took its place. */
interface Shelved {
  readonly variation: Varying<SemanticRule> & { by: string };
  readonly branch: string;
}

const plus = (where: Where, axis: string, value: string): Where => ({ ...where, ...Object.fromEntries([[axis, value]]) });

export interface SemanticDrawerProps {
  readonly name: string;
  readonly rule: Varying<SemanticRule>;
  readonly row: SemanticRowView;
  /** The draft's axes, which may be newer than the last derivation. */
  readonly axes: AxisDefs;
  /** Each ramp's steps the definition declares where the edited rule applies: at its branch's axis value, or at every
   *  selection for a flat rule. */
  readonly ramps: RampsWhere;
  readonly semantics: readonly string[];
  /** What each rule kind starts on where the edited rule applies, and the steps a step rule can take there, as derive
   *  judges them. */
  readonly search: (where: Where) => RuleSearch;
  /** Described issues this semantic's rule raised, in any mode. */
  readonly issues: readonly string[];
  readonly onRule: (rule: Varying<SemanticRule>, key: string) => void;
  readonly onRevert: () => void;
  readonly onClose: () => void;
}

/**
 * `step` on `ramp`: every leaf the ramp has where that leaf applies stays, and one it lacks there moves to the ramp's
 * first step there.
 */
function stepOn(step: Varying<string>, ramp: string, where: Where, ramps: RampsWhere): Varying<string> {
  if (isByAxis(step)) {
    const by = step.by;
    return Object.fromEntries(Object.entries(step).map(([k, v]) => [k, k === 'by' ? v : stepOn(v, ramp, plus(where, by, k), ramps)])) as Varying<string>;
  }
  const steps = getOwn(ramps(where), ramp) ?? [];
  return steps.includes(step) ? step : (steps[0] ?? '');
}

/** A plain step on a ramp whose steps here are `steps`: kept where the ramp has it, else its first. */
const stepFor = (step: string, steps: readonly string[]) => (steps.includes(step) ? step : (steps[0] ?? ''));

/** A step field's choices: the ramp's steps where the rule applies, and the rule's own step, so the field never misreports it. */
const stepOptions = (steps: readonly string[], held: string) =>
  (steps.includes(held) || held === '' ? steps : [...steps, held]).map((s) => ({ value: s, label: s }));

const DIRECTIONS = [
  { value: 'lighter', label: 'Lighter' },
  { value: 'darker', label: 'Darker' },
  { value: 'away', label: 'Away' },
] as const;

function AgainstRow({ against, semantics, onChange }: {
  against: readonly string[];
  semantics: readonly string[];
  onChange: (against: string[]) => void;
}) {
  return (
    <PropertyRow label="Against" group>
      <TokenField
        aria-label="Against"
        reorder
        value={against}
        onChange={onChange}
        problem={(names, i) => (semantics.includes(names[i]!) ? undefined : 'No semantic by this name')}
      />
    </PropertyRow>
  );
}

function RuleFields({
  rule,
  where,
  ramps,
  search,
  semantics,
  onChange,
}: {
  rule: SemanticRule;
  where: Where;
  ramps: RampsWhere;
  search: RuleSearch;
  semantics: readonly string[];
  onChange: (next: SemanticRule, field: string) => void;
}) {
  const here = ramps(where);
  const rampOptions = Object.keys(here).map((r) => ({ value: r, label: r }));
  if ('ref' in rule) {
    return (
      <>
        <PropertyField kind="string" label="Reference" value={rule.ref} onChange={(ref) => onChange({ ...rule, ref }, 'ref')} />
        <PropertyField kind="number" label="Alpha" value={rule.alpha ?? null} min={0} max={1} step={0.01} onChange={(alpha) => onChange({ ...rule, alpha }, 'alpha')} />
        {rule.alpha !== undefined && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              const { alpha: _alpha, ...opaque } = rule;
              onChange(opaque, 'alpha');
            }}
          >
            Clear alpha
          </Button>
        )}
      </>
    );
  }
  if ('contrast' in rule) {
    return (
      <>
        <PropertyField kind="enum" label="Ramp" value={rule.ramp} options={rampOptions} onChange={(ramp) => onChange({ ...rule, ramp }, 'ramp')} />
        <PropertyField
          kind="number"
          label="Minimum"
          value={rule.contrast.min}
          min={1}
          max={21}
          step={0.1}
          onChange={(min) => onChange({ ...rule, contrast: { ...rule.contrast, min } }, 'contrast.min')}
        />
        <AgainstRow
          against={rule.contrast.against}
          semantics={semantics}
          onChange={(against) => onChange({ ...rule, contrast: { ...rule.contrast, against } }, 'contrast.against')}
        />
      </>
    );
  }
  if ('offset' in rule) {
    return (
      <>
        <PropertyField
          kind="enum"
          label="From"
          value={rule.from}
          options={semantics.map((s) => ({ value: s, label: s }))}
          onChange={(from) => onChange({ ...rule, from }, 'from')}
        />
        <PropertyField kind="number" label="Offset" value={rule.offset} min={0} step={1} onChange={(offset) => onChange({ ...rule, offset }, 'offset')} />
        <PropertyField kind="enum" control="toggle" label="Direction" value={rule.dir} options={DIRECTIONS} onChange={(dir) => onChange({ ...rule, dir }, 'dir')} />
      </>
    );
  }
  if ('step' in rule) {
    return (
      <>
        <PropertyField
          kind="enum"
          label="Ramp"
          value={rule.ramp}
          options={rampOptions}
          onChange={(ramp) => onChange({ ...rule, ramp, step: isByAxis(rule.step) ? stepOn(rule.step, ramp, where, ramps) : stepFor(rule.step, search.steps(ramp)) }, 'ramp')}
        />
        {isByAxis(rule.step) ? (
          <p className={styles.paramNote}>The step varies by {rule.step.by}; edit it in the definition file.</p>
        ) : (
          <PropertyField
            kind="enum"
            label="Step"
            value={rule.step}
            options={stepOptions(search.steps(rule.ramp), rule.step)}
            onChange={(step) => onChange({ ...rule, step }, 'step')}
          />
        )}
      </>
    );
  }
  return (
    <PropertyField
      kind="string"
      label="Value"
      value={serializeTokenValue(textTypeOf(rule.type, rule.value), rule.value)}
      onChange={(text) => onChange({ ...rule, value: tokenValueFromText(rule.type, text, rule.value) }, 'value')}
    />
  );
}

export function SemanticDrawer({ name, rule, row, axes, ramps, semantics, search, issues, onRule, onRevert, onClose }: SemanticDrawerProps) {
  const modeValues = Object.keys(axes.mode?.values ?? {});
  const varies = isByAxis(rule);
  // The variations Varies by turned off, newest last, each with the branch kept in its place, so turning them on again
  // in turn restores each one whole.
  const [shelf, setShelf] = useState<readonly Shelved[]>([]);
  const top = shelf.at(-1);
  const values = varies ? Object.keys(getOwn(axes, rule.by)?.values ?? rule).filter((k) => k !== 'by') : modeValues;
  // A pick the rule's axis no longer offers (Varies by turned off and on again) falls back to a branch it has.
  const [picked, setBranch] = useState<string>();
  const branch =
    picked !== undefined && values.includes(picked) ? picked : ((varies ? values.find((v) => Object.hasOwn(rule, v)) : undefined) ?? values[0] ?? '');
  const current = (varies ? getOwn(rule as unknown as Record<string, unknown>, branch) : rule) as Varying<SemanticRule> | undefined;
  const others = semantics.filter((n) => n !== name);
  // Where the rule edited applies: its branch's axis value, or every selection for a flat rule.
  const where: Where = varies ? plus({}, rule.by, branch) : {};
  const found = search(where);
  const presentEntry = varies ? Object.entries(rule).find(([k]) => k !== 'by') : undefined;
  const present = presentEntry?.[1];

  const write = (next: SemanticRule, field: string) => onRule(writeLeaf(rule, where, next), `semantics.${name}.${varies ? `${branch}.` : ''}${field}`);
  // Turning a variation on puts the rule as it stands back in the branch the newest shelved one kept.
  const vary = () => {
    const restored = top
      ? { ...top.variation, ...Object.fromEntries([[top.branch, rule]]) }
      : { by: 'mode', ...Object.fromEntries(modeValues.map((m) => [m, rule])) };
    if (top) setShelf(shelf.slice(0, -1));
    onRule(restored as Varying<SemanticRule>, `semantics.${name}.by`);
  };
  // Turning one off keeps the branch being edited, flat or varying itself, and shelves the rest.
  const flatten = () => {
    const keep = current ?? (present as Varying<SemanticRule> | undefined);
    if (!keep || !varies) return;
    setShelf([...shelf, { variation: rule, branch: current !== undefined ? branch : presentEntry![0] }]);
    onRule(keep, `semantics.${name}.by`);
  };

  return (
    <aside className={styles.drawer} aria-label={`${name} rule`}>
      <header className={styles.rampHeader}>
        <h3 className={styles.rampTitle}>{name}</h3>
        <span className={styles.rampActions}>
          {row.ownPin && (
            <Button size="sm" onClick={onRevert}>
              Revert pin
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </span>
      </header>
      {issues.length > 0 && (
        <div role="status" className={styles.status}>
          <ul className={styles.issues}>
            {issues.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <PropertyPanel title="Rule">
        <PropertyGroup title="Kind">
          {varies && <PropertyField kind="boolean" label={`Varies by ${rule.by}`} value onChange={(on) => !on && flatten()} />}
          {(top !== undefined || (!varies && modeValues.length > 1)) && (
            <PropertyField kind="boolean" label={`Varies by ${top?.variation.by ?? 'mode'}`} value={false} onChange={(on) => on && vary()} />
          )}
          {varies && <PropertyField kind="enum" control="toggle" label="Editing" value={branch} options={values.map((v) => ({ value: v, label: v }))} onChange={setBranch} />}
          {current !== undefined && !isByAxis(current) && ruleProblemOf(current) === undefined && (
            <PropertyField kind="enum" label="Rule" value={ruleKind(current)} options={ruleKindOptions(found)} onChange={(kind) => {
              const next = found.start(kind);
              if (next) write(next, 'kind');
            }} />
          )}
        </PropertyGroup>
        <PropertyGroup title="Fields">
          {current === undefined ? (
            <>
              <p className={styles.paramNote}>This rule has no {branch} branch.</p>
              {present !== undefined && (
                <Button size="sm" onClick={() => onRule({ ...(rule as object), [branch]: present } as Varying<SemanticRule>, `semantics.${name}.${branch}`)}>
                  Add a {branch} branch
                </Button>
              )}
            </>
          ) : isByAxis(current) ? (
            <p className={styles.paramNote}>This branch varies by {current.by}; edit it in the definition file.</p>
          ) : ruleProblemOf(current) !== undefined ? (
            <p className={styles.paramNote}>This rule cannot be read ({ruleProblemOf(current)}); fix it in the definition file.</p>
          ) : (
            <RuleFields rule={current} where={where} ramps={ramps} search={found} semantics={others} onChange={write} />
          )}
        </PropertyGroup>
      </PropertyPanel>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Mode</th>
              <th scope="col">Rule produced</th>
              <th scope="col">Pin</th>
              <th scope="col">Contrast</th>
            </tr>
          </thead>
          <tbody>
            {row.cells.map((c) => (
              <tr key={c.mode ?? 'value'}>
                <th scope="row">{c.mode ?? 'value'}</th>
                <td>{c.produced !== undefined ? <code>{c.produced}</code> : '—'}</td>
                <td>{c.pin !== undefined ? <code>{c.pin}</code> : '—'}</td>
                <td className={styles.num}>
                  {c.checks.length === 0
                    ? '—'
                    : c.checks.map((k) => `${k.against} ${k.ratio === null ? 'n/a' : ratioText(k.ratio, k.min)} of ${k.min}`).join('; ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
