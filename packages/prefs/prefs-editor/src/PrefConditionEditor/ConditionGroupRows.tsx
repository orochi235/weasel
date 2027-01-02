import { type ReactNode, useState } from 'react';
import type { PrefCondition } from '@weasel-js/prefs';
import { Button, CLOSE_BUTTON_PROPS, Select } from '@weasel-js/ui';
import { ConditionRow, type ConditionScope, rowLeaf } from './ConditionRow';
import {
  clausesOf, type ConditionGroup, EMPTY_HOLDS, groupCondition, groupOf, leafKey, nestedQuantifier,
  type Quantifier, QUANTIFIER_LABEL, rowAt, rowCondition, testRowOf,
} from '@weasel-js/prefs/edit';
import s from './PrefConditionEditor.module.css';

let nextRowKey = 0;
const rowKeys = (count: number): number[] => Array.from({ length: count }, () => nextRowKey++);

/**
 * A key for each of `count` rows that stays with its row when one before it is removed, so a control's draft and
 * focus stay with their condition. `drop(i)` is called as row `i` is asked to be removed: its key goes only once the
 * count falls by one, so a parent that turns the removal down keeps every key where it was. Any other change in count
 * keeps the first keys and mints the rest.
 */
function useRowKeys(count: number): { keys: readonly number[]; drop(i: number): void } {
  const [keys, setKeys] = useState(() => rowKeys(count));
  const [dropping, setDropping] = useState<{ index: number; of: readonly number[] } | null>(null);
  const drop = (i: number): void => setDropping({ index: i, of: keys });
  if (keys.length !== count) {
    const next = dropping && dropping.of === keys && count === keys.length - 1
      ? keys.filter((_, j) => j !== dropping.index)
      : keys.length > count ? keys.slice(0, count) : [...keys, ...rowKeys(count - keys.length)];
    setKeys(next);
    if (dropping) setDropping(null);
    return { keys: next, drop: () => {} };
  }
  // The count held, so a removal asked for was turned down.
  if (dropping && dropping.of !== keys) setDropping(null);
  return { keys, drop };
}

const QUANTIFIERS = (Object.keys(QUANTIFIER_LABEL) as Quantifier[]).map((value) => ({ value, label: QUANTIFIER_LABEL[value] }));

export interface ConditionGroupRowsProps {
  /** Names the group's controls, for a group inside another: `Condition 2`. Unset for the editor's own. */
  name?: string;
  group: ConditionGroup;
  scope: ConditionScope;
  onChange(next: ConditionGroup): void;
  /** Removes the group from the one it is in. */
  onRemove?(): void;
  /** Drawn at the end of the group's first line, which is then drawn whatever the group holds. */
  tools?: ReactNode;
}

/**
 * The rows of one group under its quantifier, and the controls that add to them. A row is a test, or a group
 * drawn the same way inside this one: a combinator, and any `not` no single comparison says.
 */
export function ConditionGroupRows({ name, group, scope, onChange, onRemove, tools }: ConditionGroupRowsProps) {
  const { quantifier, parts } = group;
  const of = name === undefined ? '' : ` of ${name.toLowerCase()}`;
  const to = name === undefined ? '' : ` to ${name.toLowerCase()}`;
  // A group added here starts at the quantifier this one is not, which is the one worth nesting.
  const inner = QUANTIFIER_LABEL[nestedQuantifier(quantifier)];
  const write = (next: readonly PrefCondition[]) => onChange({ quantifier, parts: next });
  const replace = (i: number, next: PrefCondition) => write(parts.map((p, j) => (j === i ? next : p)));
  const { keys, drop } = useRowKeys(parts.length);
  const remove = (i: number) => { drop(i); write(parts.filter((_, j) => j !== i)); };
  // One row under all of is that row, with no quantifier worth showing.
  const quantified = name !== undefined || parts.length > 1 || quantifier !== 'all';
  return (
    <>
      {(quantified || tools) && (
        <div className={s.head}>
          {quantified && <Select className={s.quantifier} aria-label={`Which rows${of} must hold`} options={QUANTIFIERS} selectedKey={quantifier}
            onSelectionChange={(next) => { if (next !== quantifier) onChange({ quantifier: next as Quantifier, parts }); }} />}
          {tools}
          {onRemove && name && <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove ${name.toLowerCase()}`} onClick={onRemove} />}
        </div>
      )}
      {name !== undefined && parts.length === 0 && (
        <p className={s.empty}>No rows, which {EMPTY_HOLDS[quantifier] ? 'always' : 'never'} holds.</p>
      )}
      {parts.map((part, i) => {
        const rowName = name === undefined ? `Condition ${i + 1}` : `${name}.${i + 1}`;
        const row = testRowOf(part);
        const read = row && rowLeaf(scope, row.test);
        const leaf = read?.found?.leaf;
        // A `not` no comparison says is none of the one test it wraps.
        if (row && (!row.negated || !leaf || clausesOf({ ...row, test: read!.read }, leaf))) {
          return <ConditionRow key={keys[i]} name={rowName} row={row} scope={scope} onChange={(next) => replace(i, next)} onRemove={() => remove(i)} />;
        }
        return (
          <div key={keys[i]} className={s.group} role="group" aria-label={rowName}>
            <ConditionGroupRows name={rowName} group={groupOf(part)} scope={scope}
              onChange={(next) => replace(i, groupCondition(next))} onRemove={() => remove(i)} />
          </div>
        );
      })}
      <div className={s.foot}>
        <Select className={s.add} aria-label={`Add a condition${to}`} placeholder="Add a condition on…" selectedKey={null} options={scope.prefOptions}
          disabled={scope.prefOptions.length === 0}
          onSelectionChange={(key) => {
            const found = scope.leaves.find((l) => leafKey(l) === key);
            if (found) write([...parts, rowCondition(rowAt(found))]);
          }} />
        <Button variant="ghost" size="sm" aria-label={`Add ${inner.toLowerCase()} rows${to}`}
          onClick={() => write([...parts, groupCondition({ quantifier: nestedQuantifier(quantifier), parts: [] })])}>
          {inner}…
        </Button>
      </div>
    </>
  );
}
