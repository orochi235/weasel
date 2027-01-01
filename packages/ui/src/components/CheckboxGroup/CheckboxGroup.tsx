import { useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { isNode } from '@weasel-js/gestures';
import { createSelectionModel, refilling, soloFrom, type MultipleSelection } from '@weasel-js/ui-input';
import { SegmentSweeper, SWEEP_INDEX_ATTR, useSweepDraft, useSweepGuard } from '../Segmented/segmentSweep';
import type { SegmentedSweepProps } from '../Segmented/SegmentedBar';
import { Checkbox } from '../Checkbox/Checkbox';
import { Switch } from '../Switch/Switch';
import { useFormResetJob, ToggleResetOwnerContext } from '../Checkbox/toggleFormReset';
import type { ToggleModifiers } from '../toggleModifiers';
import { useButtonAccess } from '../Tooltip/buttonTooltip';
import { holdScope, type DisableableProps, type ReadOnlyProps } from '../Disabled';
import { FieldScope, useFieldControl } from '../Field/fieldSemantics';
import { elementKeyFor } from '../../optionKey';
import type { Orientation } from '../Run';
import s from './CheckboxGroup.module.css';

/** One box of a {@link CheckboxGroup}, identified by its `value`. */
export type CheckboxGroupItem<V extends string | number = string> = {
  value: V;
  label: ReactNode;
  ariaLabel?: string;
} & DisableableProps;

/** Props for {@link CheckboxGroup}: a `'multiple'` selection over its items, which may sweep. */
export type CheckboxGroupProps<V extends string | number = string> = Omit<MultipleSelection<V>, 'mode'> & SegmentedSweepProps<V>
  & DisableableProps & ReadOnlyProps & {
    items: readonly CheckboxGroupItem<V>[];
    /** What each item is drawn as. Default `'checkbox'`. */
    control?: 'checkbox' | 'switch';
    /** `'vertical'` (the default) stacks the items; `'horizontal'` runs them in a row that wraps. */
    orientation?: Orientation;
    /** Names the group. Without it or `aria-labelledby`, the group takes the name, description and error of a
     *  `Field` around it. */
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    className?: string;
  };

/**
 * A list of `Checkbox`es or `Switch`es, each one on or off, the selection held as the list of values that are on:
 * `SegmentedBar`'s `'multiple'` mode drawn as labeled boxes. Each box keeps its own tab stop and keys. Alt-clicking
 * one, or Alt+Space, solos it: it on and every other one off, or, when that already holds, every one on. With
 * `sweep`, a drag from one box across the others sets each to what the press set the first, and an Alt-drag solos
 * the boxes it reaches.
 */
export function CheckboxGroup<V extends string | number = string>(props: CheckboxGroupProps<V>): ReactElement {
  const { items, className, control = 'checkbox', orientation = 'vertical' } = props;
  const naming = useFieldControl({ 'aria-label': props['aria-label'], 'aria-labelledby': props['aria-labelledby'], 'aria-describedby': props['aria-describedby'] });
  const held = useButtonAccess({ ...props, holdsValue: true }).state !== 'enabled';
  const usable = (i: number): boolean => !held && items[i] !== undefined && !items[i].disabled;
  const values = items.map((it) => it.value);
  const plain = createSelectionModel<V>({ ...props, mode: 'multiple' }, values);
  const refilled = props.refill ? refilling(plain, items.length, usable) : plain;
  // A sweep's steps the caller does not preview itself are drawn as a draft over the selection.
  const draft = useSweepDraft(refilled);
  const model = draft.model;
  const root = useRef<HTMLDivElement>(null);
  const guard = useSweepGuard(root);
  // Only a set a sweep can change keeps touches from scrolling what it sits in.
  const sweeps = Boolean(props.sweep) && items.some((_, i) => usable(i));
  // A form reset returns the group to its value at mount.
  const [initial] = useState(props.value);
  const Box = control === 'switch' ? Switch : Checkbox;
  // The click a box's change comes from, which the guard reads to tell a pointer's click from a key's.
  const click = useRef({ detail: 0 });
  const reset = useGroupFormReset(root, { ...props, initial, held });
  const change = (i: number, keys: ToggleModifiers): void => {
    if (!usable(i) || guard.sweeping(click.current)) return;
    reset.cancel();
    if (keys.alt) soloFrom(model, i, items.length, usable);
    else model.press(i);
  };

  const set = (
    <div ref={root} onKeyDownCapture={(event) => { guard.refusesKey(event, 'input, [role="switch"]'); }} role="group" {...naming} className={[s.root, className].filter(Boolean).join(' ')} data-orientation={orientation} data-sweeps={sweeps ? '' : undefined}>
      {/* The group takes the field's name, description and error; its boxes take none of them. */}
      <FieldScope value={null}>{items.map((item, i) => {
        const state = model.stateOf(i);
        return (
          <div key={elementKeyFor(item.value)} className={s.item} data-sweepable={sweeps && usable(i) ? '' : undefined} {...(props.sweep ? { [SWEEP_INDEX_ATTR]: i } : {})} onClickCapture={(e) => { click.current = { detail: e.detail }; }}>
            {/* A reset gives the box its state in the value at mount; held, or disabled, it keeps its own. */}
            <ItemReset target={held || item.disabled ? undefined : initial.includes(item.value)}>
              <Box
                isSelected={state === 'on'}
                indeterminate={state === 'mixed'}
                disabled={item.disabled}
                disabledReason={item.disabledReason}
                aria-label={item.ariaLabel}
                onChange={(_on: boolean, keys: ToggleModifiers) => change(i, keys)}
              >
                {item.label}
              </Box>
            </ItemReset>
          </div>
        );
      })}</FieldScope>
    </div>
  );
  // One tree whether or not the set sweeps, so turning `sweep` on or off keeps its focus.
  return (
    <>
      {holdScope(props, set)}
      {props.sweep && <SegmentSweeper rootRef={root} values={values} sweepable={usable} model={model} sweep={props.sweep} refill={props.refill} onDraft={draft.onDraft} swept={guard.swept} started={guard.started} held={held} />}
    </>
  );
}

/** Hands one box its reset's selection, `undefined` to keep its own, and takes the report of it for the group. */
function ItemReset({ target, children }: { target: boolean | undefined; children: ReactNode }): ReactElement {
  const value = useMemo(() => ({ target }), [target]);
  return <ToggleResetOwnerContext.Provider value={value}>{children}</ToggleResetOwnerContext.Provider>;
}

/**
 * The group's form reset, which it owns rather than its boxes, so one change reports the whole selection. Once a reset
 * has gone ahead, every item free to change takes its state in `initial`, and a disabled one keeps its own; nothing is
 * reported when that is already the selection, or while the group is held.
 */
function useGroupFormReset<V extends string | number>(
  root: { readonly current: HTMLElement | null },
  options: { items: readonly CheckboxGroupItem<V>[]; value: readonly V[]; onChange: (next: V[], mixed: V[]) => void; mixedValues?: readonly V[]; initial: readonly V[]; held: boolean },
) {
  return useFormResetJob(root, (el, target) => isNode(target) && target.contains(el), () => {
    const { items, value, onChange, initial, held, mixedValues = [] } = options;
    if (held) return;
    const next = new Set(value);
    const mixed = new Set(mixedValues);
    let changed = false;
    for (const item of items) {
      if (item.disabled) continue;
      if (mixed.delete(item.value)) changed = true;
      const selected = initial.includes(item.value);
      if (selected === next.has(item.value)) continue;
      changed = true;
      if (selected) next.add(item.value);
      else next.delete(item.value);
    }
    if (!changed) return;
    const visible = new Set(items.map((item) => item.value));
    const selected = items.filter((item) => next.has(item.value)).map((item) => item.value);
    onChange([...selected, ...value.filter((key) => !visible.has(key))], [...mixed]);
  });
}
