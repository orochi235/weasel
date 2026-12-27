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
import { originOptions, rampOptions, ruleKindOptions, writeLeaf, type RuleSearch, type Where } from '../theme/ruleSearch';
import { ruleKind, type SemanticRowView } from '../theme/semantics';

/** A variation Varies by turned off, and the branch whose rule took its place. */
export interface Shelved {
  readonly variation: Varying<SemanticRule> & { by: string };
  readonly branch: string;
}

const plus = (where: Where, axis: string, value: string): Where => ({ ...where, ...Object.fromEntries([[axis, value]]) });

export interface SemanticDrawerProps {
  readonly name: string;
  readonly rule: Varying<SemanticRule>;
  readonly row: SemanticRowView;
  /** Every mode shown, one the rule produced no token in included; undefined for a theme with none. */
  readonly modes: readonly (string | undefined)[];
  /** The draft's axes, which may be newer than the last derivation. */
  readonly axes: AxisDefs;
  /** What each rule kind starts on where the edited rule applies, and what a rule can point at there, as derive judges
   *  them. */
  readonly search: (where: Where) => RuleSearch;
  /** Described issues this semantic's rule raised, in any mode. */
  readonly issues: readonly string[];
  /** The variations Varies by turned off to leave `rule` as it is, newest last, each with the branch kept in its place, so
   *  turning them on again in turn restores each one whole. */
  readonly shelf: readonly Shelved[];
  /** Writes a rule, with the shelf that goes with it. */
  readonly onRule: (rule: Varying<SemanticRule>, key: string, shelf: readonly Shelved[]) => void;
  readonly onRevert: () => void;
  readonly onClose: () => void;
}

/** A step field's choices: the ramp's steps where the rule applies, and the rule's own step, so the field never misreports it. */
const stepOptions = (steps: readonly string[], held: string) =>
  (steps.includes(held) || held === '' ? steps : [...steps, held]).map((s) => ({ value: s, label: s }));

const DIRECTIONS = [
  { value: 'lighter', label: 'Lighter' },
  { value: 'darker', label: 'Darker' },
  { value: 'away', label: 'Away' },
] as const;

function AgainstRow({ against, knows, onChange }: {
  against: readonly string[];
  knows: (name: string) => boolean;
  onChange: (against: string[]) => void;
}) {
  return (
    <PropertyRow label="Against" group>
      <TokenField
        aria-label="Against"
        reorder
        value={against}
        onChange={onChange}
        problem={(names, i) => (knows(names[i]!) ? undefined : 'No token by this name')}
      />
    </PropertyRow>
  );
}

function RuleFields({
  rule,
  search,
  onChange,
}: {
  rule: SemanticRule;
  search: RuleSearch;
  onChange: (next: SemanticRule, field: string) => void;
}) {
  const moveTo = (ramp: string) => {
    const moved = search.onRamp(ramp);
    if (moved !== undefined) onChange(moved, 'ramp');
  };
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
        <PropertyField kind="enum" label="Ramp" value={rule.ramp} options={rampOptions(search, rule.ramp)} onChange={moveTo} />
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
          knows={search.knows}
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
          options={originOptions(search, rule.from)}
          onChange={(from) => onChange({ ...rule, from }, 'from')}
        />
        <PropertyField kind="number" label="Offset" value={rule.offset} min={0} step={1} onChange={(offset) => onChange({ ...rule, offset: Math.round(offset) }, 'offset')} />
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
          options={rampOptions(search, rule.ramp)}
          onChange={moveTo}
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

export function SemanticDrawer({ name, rule, row, modes, axes, search, issues, shelf, onRule, onRevert, onClose }: SemanticDrawerProps) {
  const modeValues = Object.keys(axes.mode?.values ?? {});
  const varies = isByAxis(rule);
  const top = shelf.at(-1);
  const values = varies ? Object.keys(getOwn(axes, rule.by)?.values ?? rule).filter((k) => k !== 'by') : modeValues;
  // A pick the rule's axis no longer offers (Varies by turned off and on again) falls back to a branch it has.
  const [picked, setBranch] = useState<string>();
  const branch =
    picked !== undefined && values.includes(picked) ? picked : ((varies ? values.find((v) => Object.hasOwn(rule, v)) : undefined) ?? values[0] ?? '');
  const current = (varies ? getOwn(rule as unknown as Record<string, unknown>, branch) : rule) as Varying<SemanticRule> | undefined;
  // Where the rule edited applies: its branch's axis value, or every selection for a flat rule.
  const where: Where = varies ? plus({}, rule.by, branch) : {};
  const found = search(where);
  const presentEntry = varies ? Object.entries(rule).find(([k]) => k !== 'by') : undefined;
  const present = presentEntry?.[1];

  const write = (next: SemanticRule, field: string) => onRule(writeLeaf(rule, where, next), `semantics.${name}.${varies ? `${branch}.` : ''}${field}`, shelf);
  // Turning a variation on puts the rule as it stands back in the branch the newest shelved one kept.
  const vary = () => {
    const restored = top
      ? { ...top.variation, ...Object.fromEntries([[top.branch, rule]]) }
      : { by: 'mode', ...Object.fromEntries(modeValues.map((m) => [m, rule])) };
    onRule(restored as Varying<SemanticRule>, `semantics.${name}.by`, shelf.slice(0, -1));
  };
  // Turning one off keeps the branch being edited, flat or varying itself, and shelves the rest. The rule written is a new
  // object: the branch itself may have been the whole rule before, with a shelf of its own.
  const flatten = () => {
    const keep = current ?? (present as Varying<SemanticRule> | undefined);
    if (!keep || !varies) return;
    const shelved = { variation: rule, branch: current !== undefined ? branch : presentEntry![0] };
    onRule({ ...keep }, `semantics.${name}.by`, [...shelf, shelved]);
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
                <Button size="sm" onClick={() => onRule({ ...(rule as object), [branch]: present } as Varying<SemanticRule>, `semantics.${name}.${branch}`, shelf)}>
                  Add a {branch} branch
                </Button>
              )}
            </>
          ) : isByAxis(current) ? (
            <p className={styles.paramNote}>This branch varies by {current.by}; edit it in the definition file.</p>
          ) : ruleProblemOf(current) !== undefined ? (
            <p className={styles.paramNote}>This rule cannot be read ({ruleProblemOf(current)}); fix it in the definition file.</p>
          ) : (
            <RuleFields rule={current} search={found} onChange={write} />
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
            {modes.map((mode) => {
              const cell = row.cells.find((c) => c.mode === mode);
              const checks = cell?.checks.map((k) => `${k.against} ${k.ratio === null ? 'n/a' : ratioText(k.ratio, k.min)} of ${k.min}`);
              return (
                <tr key={mode ?? 'value'}>
                  <th scope="row">{mode ?? 'value'}</th>
                  <td>{cell?.produced !== undefined ? <code>{cell.produced}</code> : '—'}</td>
                  <td>{cell?.pin !== undefined ? <code>{cell.pin}</code> : '—'}</td>
                  <td className={styles.num}>{checks?.join('; ') || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
