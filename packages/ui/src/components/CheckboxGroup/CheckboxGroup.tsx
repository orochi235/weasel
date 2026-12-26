import { useRef, type ReactElement, type ReactNode } from 'react';
import { createSelectionModel, refilling, soloFrom, type MultipleSelection } from '@weasel-js/ui-input';
import { SegmentSweeper, SWEEP_INDEX_ATTR, useSweepDraft, useSweepGuard } from '../Segmented/segmentSweep';
import type { SegmentedSweepProps } from '../Segmented/SegmentedBar';
import { Checkbox } from '../Checkbox/Checkbox';
import { Switch } from '../Switch/Switch';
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
  const guard = useSweepGuard();
  const root = useRef<HTMLDivElement>(null);
  const Box = control === 'switch' ? Switch : Checkbox;
  // The click a box's change comes from, which the guard reads to tell a pointer's click from a key's.
  const click = useRef({ detail: 0 });
  const change = (i: number, keys: ToggleModifiers): void => {
    if (!usable(i) || guard.sweeping(click.current)) return;
    if (keys.alt) soloFrom(model, i, items.length, usable);
    else model.press(i);
  };

  const set = (
    <div ref={root} role="group" {...naming} className={[s.root, className].filter(Boolean).join(' ')} data-orientation={orientation}>
      {/* The group takes the field's name, description and error; its boxes take none of them. */}
      <FieldScope value={null}>{items.map((item, i) => {
        const state = model.stateOf(i);
        return (
          <div key={elementKeyFor(item.value)} className={s.item} {...(props.sweep ? { [SWEEP_INDEX_ATTR]: i } : {})} onClickCapture={(e) => { click.current = { detail: e.detail }; }}>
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
          </div>
        );
      })}</FieldScope>
    </div>
  );
  // One tree whether or not the set sweeps, so turning `sweep` on or off keeps its focus.
  return (
    <>
      {holdScope(props, set)}
      {props.sweep && <SegmentSweeper rootRef={root} values={values} sweepable={usable} model={model} sweep={props.sweep} refill={props.refill} onDraft={draft.onDraft} swept={guard.swept} />}
    </>
  );
}
