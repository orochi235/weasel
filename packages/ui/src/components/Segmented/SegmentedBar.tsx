import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import {
  createSelectionModel,
  createEachSelectionModel,
  refilling,
  soloFrom,
  stepsOf,
  SWEEP_CAP,
  type MultipleSelection,
  type OwnSelection,
  type SelectionModel,
  type SingleSelection,
  type Sweep,
} from '@weasel-js/ui-input';
import { SWEEP_INDEX_ATTR, useSegmentSweepDrags, useSweepDraft, useSweepGuard, type SegmentSweep } from './segmentSweep';
import s from './segmentedControl.module.css';
import { SegmentCell, SLOT_ATTR } from './segmentCell';
import { SegmentedRow, segmentClassName, segmentPlaceProps, useCurvedRun, useSegmentedTiling, type SegmentedGridProps, type SegmentState } from './segmentedRow';
import type { SegmentedVariant } from './segmentedVariant';
import { tilingRoving } from '../../tiling';
import { selectionRoving } from '../../selectionRoving';
import { useControlSize, type ControlSize } from '../ControlSize';
import { useRovingTabIndex, type UseRovingTabIndexOptions } from '../../useRovingTabIndex';
import { FitScope, useFitScope } from '../FitLabel/FitLabel';
import { ButtonTooltip, useButtonAccess, type TooltipFields } from '../Tooltip/buttonTooltip';
import { holdScope, type DisableableProps, type ReadOnlyProps } from '../Disabled';
import { useRun, type Orientation } from '../Run';
import { useFieldControl } from '../Field/fieldSemantics';
import { elementKeyFor } from '../../optionKey';

/** What a press on a {@link SegmentedBar}'s segment does: choose one value (`'single'`), flip one of a list of
 *  values (`'multiple'`), flip a segment that owns its own state (`'each'`), or fire and select nothing
 *  (`'momentary'`). */
export type SegmentedMode = 'single' | 'multiple' | 'each' | 'momentary';

/** One segment of a {@link SegmentedBar}, identified by its `value`. */
export type SegmentedBarItem<V extends string | number = string> = {
  value: V;
  label?: ReactNode;
  ariaLabel?: string;
  /** Drawn inside the segment's cell beside its button, one control size below the bar: a nested bar, a badge. The
   *  bar never hides it, so a consumer showing it only while the segment is on says so. A press inside it is its own
   *  and never presses the segment. An item that names `after`, even as `false`, draws in a cell, so its button stays
   *  mounted as the slot comes and goes. */
  after?: ReactNode;
} & TooltipFields & DisableableProps;

/** A segment of an `'each'` bar: it carries its own on/off state and its own `onChange`. */
export type SegmentedEachItem<V extends string | number = string> = SegmentedBarItem<V> & OwnSelection;

/** A segment of a `'momentary'` bar. Its `onAction` fires on a press, in place of the bar's. */
export type SegmentedMomentaryItem<V extends string | number = string> = SegmentedBarItem<V> & { onAction?: () => void };

/** Where a bar's segments come from: a list of items, or every step of a `Sweep`, labeled by it. */
export type SegmentedSource<V extends string | number, I> =
  | { items: readonly I[]; steps?: never; cap?: never }
  | {
      /** One segment per step, walked by `stepsOf` as `Sequence` walks it. */
      steps: Sweep<V>;
      /** Steps taken from a sweep that has not ended by then. Default `SWEEP_CAP`; a bar cut short by the default
       *  warns, and one given a `cap` takes the cut as meant. */
      cap?: number;
      items?: never;
    };

/** What a {@link SegmentedBar} takes in every mode. `disabled` holds every segment; in a mode that shows a value,
 *  `readOnly` and a `ReadOnly` scope hold them too, and a momentary bar's action buttons ignore read-only. */
export type SegmentedBarCommonProps = SegmentedGridProps & DisableableProps & {
  /** Names the bar. Without it or `aria-labelledby`, the bar takes the name, description and error of a `Field`
   *  around it. */
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  className?: string;
  height?: number;
  /** Size variant. `sm` is ~60% of the default height with reduced padding and font size, for dense surfaces like
   *  lab control panels. Default: the nearest `ControlSizeScope`'s, else `md`. */
  size?: ControlSize;
  /** Which way the segments run. Defaults to the way the row the bar sits in runs; a vertical bar keeps its labels upright. */
  orientation?: Orientation;
  /** `minimal` strips the pill track and glass treatment, and selection becomes a flat accent. */
  variant?: SegmentedVariant;
};

/** What a {@link SegmentedBar} mode that sets several segments takes. */
export interface SegmentedSweepProps<V> {
  /** A drag across the segments sets every one it reaches to what the press set the pressed one to; pressed with Alt,
   *  it turns on the segments it reaches and every other one off. It is one edit (docs/conventions.md, "Edit
   *  callbacks"): each step goes to `onInput`, or is drawn by the bar where there is none, the release commits through
   *  `onChange`, and Escape or a lost pointer abandons it through `onCancel`, which a caller holding mixed values
   *  restores them on. In `'each'` mode every segment it reached reports through its own callbacks. `true` sweeps from
   *  any segment; a function decides per press. A segment that runs a drag of its own takes the press instead. */
  sweep?: SegmentSweep<NoInfer<V>>;
  /** Turning off the last segment on turns every one on instead, whether a click, a key or a sweep did it; a sweep
   *  that leaves none on does so as it ends. For a filter, where nothing on shows nothing. Default false. */
  refill?: boolean;
}

/**
 * Props for {@link SegmentedBar}, discriminated on `mode`:
 *
 * - `'single'` (the default): one value or `null`; see `SingleSelection`.
 * - `'multiple'`: a list of values; see `MultipleSelection`.
 * - `'each'`: items that each own a boolean, for unrelated on/off options.
 * - `'momentary'`: buttons that fire and stay unselected: each item's `onAction`, else the bar's.
 */
export type SegmentedBarProps<V extends string | number = string> =
  | (SegmentedBarCommonProps & SegmentedSource<V, SegmentedBarItem<V>> & SingleSelection<V> & ReadOnlyProps)
  | (SegmentedBarCommonProps & SegmentedSource<V, SegmentedBarItem<V>> & MultipleSelection<V> & SegmentedSweepProps<V> & ReadOnlyProps)
  | (SegmentedBarCommonProps & { mode: 'each'; items: readonly SegmentedEachItem<V>[] } & SegmentedSweepProps<V> & ReadOnlyProps)
  | (SegmentedBarCommonProps & SegmentedSource<V, SegmentedMomentaryItem<V>> & {
      mode: 'momentary';
      /** Called with the pressed segment's value, unless the item has an `onAction` of its own. */
      onAction?: (value: V) => void;
    });

/** The items `props` lists, or one per step of its `steps`, and whether those stopped at the cap. */
function itemsOf<V extends string | number>(props: SegmentedBarProps<V>): { items: readonly SegmentedMomentaryItem<V>[]; capped: boolean } {
  if (props.items) return { items: props.items, capped: false };
  const { steps: sweep, cap } = props as { steps: Sweep<V>; cap?: number };
  const walked = stepsOf(sweep, cap);
  return { items: walked.steps.map((value) => ({ value, label: sweep.label(value) })), capped: walked.capped && cap === undefined };
}

/** Warns once when a bar's steps stopped at the default cap, which drops every step past it unseen. */
function useWarnCapped(capped: boolean, label: string | undefined): void {
  const warned = useRef(false);
  useEffect(() => {
    if (!capped || warned.current) return;
    warned.current = true;
    console.warn(`weasel: SegmentedBar${label ? ` "${label}"` : ''} draws only the first ${SWEEP_CAP} steps of its \`steps\`, a sweep that does not end by then. Give it a sweep that ends, or pass \`cap\` if cutting it short is meant.`);
  });
}

/** How a bar's mode reads in its markup and its keys. */
interface Behavior {
  role: string;
  /** The ARIA a segment in `state` wears. */
  aria(state: SegmentState): Record<string, string | boolean | undefined>;
  press(index: number): void;
  keys: Pick<UseRovingTabIndexOptions, 'tabStopIndex' | 'onNavigate' | 'onAction'>;
  /** The selection, for a mode that has one. */
  model?: SelectionModel;
}

/** The model a bar with no selection drafts over: nothing on, and nothing to edit. */
const NO_MODEL: SelectionModel = createSelectionModel<never>({ value: null, onChange: () => {} }, []);

function behaviorOf<V extends string | number>(
  props: SegmentedBarProps<V>,
  items: readonly SegmentedMomentaryItem<V>[],
  usable: (index: number) => boolean,
): Behavior {
  if (props.mode === 'momentary') {
    const fire = (i: number): void => {
      const item = items[i];
      if (item === undefined || !usable(i)) return;
      if (item.onAction) item.onAction();
      else props.onAction?.(item.value);
    };
    return { role: 'toolbar', aria: () => ({}), press: fire, keys: { onAction: fire } };
  }
  // Each segment is known by its value, so a sweep's cancel puts each back by value after the items move.
  const values = items.map((it) => it.value);
  const plain = props.mode === 'each' ? createEachSelectionModel(props.items, values) : createSelectionModel<V>(props, values);
  const model = (props.mode === 'each' || props.mode === 'multiple') && props.refill ? refilling(plain, items.length, usable) : plain;
  const keys = selectionRoving(model, items.length, usable);
  const press = (i: number): void => model.press(i);
  // Radios choose as the arrows move; segments that only take focus are toggle buttons. A radio has no mixed state, so
  // a mixed one says so in its description.
  if (model.mode === 'single' && model.followsFocus) {
    const aria = (state: SegmentState) => ({ role: 'radio', 'aria-checked': state === 'on', 'aria-description': state === 'mixed' ? 'mixed' : undefined });
    return { role: 'radiogroup', aria, press, keys, model };
  }
  return { role: 'group', aria: (state) => ({ 'aria-pressed': state === 'mixed' ? 'mixed' : state === 'on' }), press, keys, model };
}

/**
 * A segmented row of buttons in one pill-shaped well, whose `mode` says what a press does (see
 * {@link SegmentedBarProps}). Its segments come from `items` or from the steps of a `Sweep`.
 *
 * In `'single'` mode a click on the segment that is on does nothing unless `allowDeselect` is set, and the arrow keys
 * move the selection with the focus, as a radio group's do; `followsFocus: false` makes its segments toggle buttons
 * whose arrows only move focus, as in `'multiple'` and `'each'`, with Space and Enter pressing the focused one.
 * In `'multiple'` and `'each'`, an Alt-click, Alt+Space or Alt+Enter solos a segment: it on and every other one off,
 * or, when that already holds, every one on.
 * A `'momentary'` bar is a toolbar of plain buttons; for buttons driven by the kit's actions registry, use
 * `ActionBar`.
 *
 * Bound to a setting of how a view looks, a `'single'` bar should outlive a reload: declare an enum pref and spread
 * `usePrefChoice(store, path)` (`@weasel-js/prefs/react`) onto it rather than holding the state yourself.
 */
export function SegmentedBar<V extends string | number = string>(props: SegmentedBarProps<V>): ReactElement {
  const { className, height, size, variant } = props;
  // The way the row runs, as it draws and announces it.
  const enclosing = useRun();
  const curved = useCurvedRun() !== undefined;
  const orientation = props.orientation ?? enclosing.orientation;
  const naming = useFieldControl({ 'aria-label': props['aria-label'], 'aria-labelledby': props['aria-labelledby'], 'aria-describedby': props['aria-describedby'] });
  const { items, capped } = itemsOf(props);
  useWarnCapped(capped, props['aria-label']);
  const holdsValue = props.mode !== 'momentary';
  const access = useButtonAccess({ ...props, holdsValue }).state;
  const held = access !== 'enabled';
  const usable = (i: number): boolean => !held && items[i] !== undefined && !items[i].disabled;
  const plainBehavior = behaviorOf(props, items, usable);
  // A sweep's steps the caller does not preview itself are drawn as a draft over the selection.
  const draft = useSweepDraft(plainBehavior.model ?? NO_MODEL);
  const behavior = plainBehavior.model ? { ...plainBehavior, model: draft.model } : plainBehavior;
  const tiles = useSegmentedTiling(props);
  const resolved = useControlSize(size);
  // One cell in a row makes every segment a cell, so the row's first and last stay the same kind of element.
  const cells = items.some((item) => 'after' in item);
  // A straight, untiled toolbar runs one way and leaves the cross-axis arrows to the page; a radiogroup answers all four,
  // a tiled bar walks by its columns, and a curved row has no one axis.
  const oneAxis = props.mode === 'momentary' && !tiles && !curved;
  const roving = useRovingTabIndex({ itemSelector: `button.${s.segment}, .${s.cellButton}`, orientation: oneAxis ? orientation : 'both', ...(tiles ? tilingRoving(tiles) : {}), ...behavior.keys });
  // Segment labels drawn as `FitLabel`s shorten together when the bar is squeezed or will not fit where it sits.
  const fit = useFitScope(roving.rootRef);

  const sweep = props.mode === 'multiple' || props.mode === 'each' ? props.sweep : undefined;
  const guard = useSweepGuard(roving.rootRef);
  // The sweep's drag is offered a press ahead of a curved row's scroll, so a press it declines scrolls the row. Only a
  // bar some segment of which a sweep can change now keeps touches from panning what it sits in.
  const sweepDrags = useSegmentSweepDrags(roving.rootRef, sweep && behavior.model
    ? { rootRef: roving.rootRef, values: items.map((it) => it.value), sweepable: usable, model: behavior.model, sweep, refill: 'refill' in props && props.refill, onDraft: draft.onDraft, swept: guard.swept, started: guard.started, held }
    : null);
  const sweeps = sweepDrags.length > 0 && items.some((_, i) => usable(i));
  // A curved row too long for its run scrolls from a drag, except one a slot's control owns.
  const ownsPress = (target: Element): boolean => {
    const slot = target.closest(`[${SLOT_ATTR}]`);
    return slot !== null && roving.rootRef.current?.contains(slot) === true;
  };
  const press = (i: number, click: { altKey: boolean; detail: number }): void => {
    if (!usable(i) || guard.sweeping(click)) return;
    if (click.altKey && behavior.model) soloFrom(behavior.model, i, items.length, usable);
    else behavior.press(i);
  };

  const row = (
    <SegmentedRow
      roving={{
        ...roving,
        onKeyDown: (event, direction) => {
          if (!guard.refusesKey(event, `button.${s.segment}, .${s.cellButton}`, behavior.model?.followsFocus)) {
            roving.onKeyDown(event, direction);
          }
        },
      }}
      role={behavior.role}
      naming={naming}
      className={className}
      tiling={tiles}
      height={height}
      size={size}
      variant={variant}
      orientation={orientation}
      sweeps={sweeps}
      drags={sweepDrags}
      ownsPress={ownsPress}
      wrap={(segments) => <FitScope value={fit}>{segments}</FitScope>}
      segments={items.map((item, i) => {
        const state = behavior.model?.stateOf(i) ?? 'off';
        return {
          key: elementKeyFor(item.value),
          state,
          disabled: access === 'disabled' || item.disabled === true,
          draw: (place) => {
            const button = (
              <ButtonTooltip tip={item} disabled={item.disabled} disabledReason={item.disabledReason} holdsValue={holdsValue}>
                <button
                  type="button"
                  {...behavior.aria(state)}
                  aria-label={item.ariaLabel}
                  disabled={item.disabled}
                  className={cells ? s.cellButton : segmentClassName(state, place)}
                  {...(cells ? {} : segmentPlaceProps(place))}
                  {...(sweep ? { [SWEEP_INDEX_ATTR]: i } : {})}
                  onClick={(event) => press(i, event)}
                >
                  {item.label}
                </button>
              </ButtonTooltip>
            );
            if (!cells) return button;
            return <SegmentCell state={state} place={place} disabled={access === 'disabled' || item.disabled} after={item.after} size={resolved}>{button}</SegmentCell>;
          },
        };
      })}
    />
  );
  // The same tree whether or not the bar sweeps, so turning `sweep` on or off keeps the row and its focus.
  return holdScope(props, row);
}
