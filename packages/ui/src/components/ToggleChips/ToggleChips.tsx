import { type ReactElement, type ReactNode } from 'react';
import { createSelectionModel, refilling, soloFrom, type MultipleSelection } from '@weasel-js/ui-input';
import { SegmentSweeper, SWEEP_INDEX_ATTR, useSweepDraft, useSweepGuard } from '../Segmented/segmentSweep';
import type { SegmentedSweepProps } from '../Segmented/SegmentedBar';
import { selectionRoving } from '../../selectionRoving';
import { useRovingTabIndex } from '../../useRovingTabIndex';
import { ButtonTooltip, useButtonAccess, type TooltipFields } from '../Tooltip/buttonTooltip';
import { holdScope, type DisableableProps, type ReadOnlyProps } from '../Disabled';
import { useFieldControl } from '../Field/fieldSemantics';
import { elementKeyFor } from '../../optionKey';
import s from './ToggleChips.module.css';

/** One chip of a {@link ToggleChips}, identified by its `value`. Its `label` is drawn as given: text, a `Badge`, anything. */
export type ToggleChipsItem<V extends string | number = string> = {
  value: V;
  label: ReactNode;
  ariaLabel?: string;
} & TooltipFields & DisableableProps;

/** Props for {@link ToggleChips}: a `'multiple'` selection over its items, which may sweep. */
export type ToggleChipsProps<V extends string | number = string> = Omit<MultipleSelection<V>, 'mode'> & SegmentedSweepProps<V>
  & DisableableProps & ReadOnlyProps & {
    items: readonly ToggleChipsItem<V>[];
    /** Names the set. Without it or `aria-labelledby`, the set takes the name, description and error of a `Field`
     *  around it. */
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
    className?: string;
  };

/**
 * A set of toggle chips that wraps onto as many lines as it needs, each chip on or off, the selection held as the
 * list of values that are on. A chip that is off is drawn dimmed. It is `SegmentedBar`'s `'multiple'` mode in a
 * different layout: the same selection, the same keys (the arrows move focus, Space and Enter flip the focused chip),
 * and with `sweep` the same drag, which sets every chip it reaches to what the press set the first one to.
 * Alt-clicking a chip, or Alt+Space or Alt+Enter, solos it: it on and every other chip off, or, when that already
 * holds, every chip on. An Alt-drag solos the chips it reaches.
 */
export function ToggleChips<V extends string | number = string>(props: ToggleChipsProps<V>): ReactElement {
  const { items, className } = props;
  const naming = useFieldControl({ 'aria-label': props['aria-label'], 'aria-labelledby': props['aria-labelledby'], 'aria-describedby': props['aria-describedby'] });
  const held = useButtonAccess({ ...props, holdsValue: true }).state !== 'enabled';
  const usable = (i: number): boolean => !held && items[i] !== undefined && !items[i].disabled;
  const values = items.map((it) => it.value);
  const plain = createSelectionModel<V>({ ...props, mode: 'multiple' }, values);
  const refilled = props.refill ? refilling(plain, values.length, usable) : plain;
  // A sweep's steps the caller does not preview itself are drawn as a draft over the selection.
  const draft = useSweepDraft(refilled);
  const model = draft.model;
  // Only a set a sweep can change keeps touches from scrolling what it sits in.
  const sweeps = Boolean(props.sweep) && items.some((_, i) => usable(i));
  const roving = useRovingTabIndex({ itemSelector: `.${s.chip}`, ...selectionRoving(model, items.length, usable) });
  const guard = useSweepGuard(roving.rootRef);

  const set = (
    <div ref={roving.rootRef} onKeyDown={(event) => { if (!guard.refusesKey(event, `.${s.chip}`)) roving.onKeyDown(event); }} role="group" {...naming} className={[s.root, className].filter(Boolean).join(' ')} data-sweeps={sweeps ? '' : undefined}>
      {items.map((item, i) => {
        const state = model.stateOf(i);
        return (
          <ButtonTooltip key={elementKeyFor(item.value)} tip={item} disabled={item.disabled} disabledReason={item.disabledReason} holdsValue>
            <button
              type="button"
              aria-pressed={state === 'mixed' ? 'mixed' : state === 'on'}
              aria-label={item.ariaLabel}
              disabled={item.disabled}
              className={s.chip}
              data-state={state}
              {...(props.sweep && usable(i) ? { [SWEEP_INDEX_ATTR]: i } : {})}
              onClick={(event) => {
                if (!usable(i) || guard.sweeping(event)) return;
                if (event.altKey) soloFrom(model, i, items.length, usable);
                else model.press(i);
              }}
            >
              {item.label}
            </button>
          </ButtonTooltip>
        );
      })}
    </div>
  );
  // One tree whether or not the set sweeps, so turning `sweep` on or off keeps its focus.
  return (
    <>
      {holdScope(props, set)}
      {props.sweep && <SegmentSweeper rootRef={roving.rootRef} values={values} sweepable={usable} model={model} sweep={props.sweep} refill={props.refill} onDraft={draft.onDraft} swept={guard.swept} started={guard.started} held={held} />}
    </>
  );
}
