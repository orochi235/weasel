import { forwardRef, type ReactElement, useMemo, useRef, type MouseEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from 'react';
import {
  ComboBox as RACComboBox,
  ComboBoxStateContext,
  Label,
  ListBox as RACListBox,
  ListBoxItem as RACListBoxItem,
  Text,
  type ComboBoxProps as RACComboBoxProps,
  type ListBoxItemProps as RACListBoxItemProps,
  type Key,
} from 'react-aria-components';
import { Popover } from '../Popover';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import { FitSizer, optionCells, textValueOf } from '../Select/optionLabels';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import type { ComboBoxOption, RowSource, ListSelection, ListItemText } from '../listOption';
import { assertDistinctValues, elementKeyFor, type OptionKey } from '../../optionKey';
import { useRacField } from '../Field/racField';
import { shows } from '../Field/fieldSemantics';
import f from '../Field/Field.module.css';
import listbox from '../Select/listbox.module.css';
import { heldItemProps, StateProbe, useHeldAriaRef } from '../heldItem';
import { ComboBoxFrame, picksOption, rowKeyAt, type ComboBoxState } from './comboBoxFrame';
import s from './ComboBox.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

/**
 * How the typed text narrows the options.
 *
 * `'contains'` is a locale-aware substring match over each option's text.
 * `'none'` shows every option given — what a list a server already filtered
 * and ranked needs, since a second pass would drop rows that do not contain
 * the query and reorder whatever survived.
 */
export type ComboBoxFilter = 'contains' | 'none' | ((textValue: string, inputValue: string) => boolean);

/** What the user committed: an option they picked, or text they typed. */
export type ComboBoxCommit<T extends OptionKey = string> =
  | { source: 'option'; key: T }
  | { source: 'text'; text: string };

const admitEverything = () => true;

/**
 * React Aria's props a {@link ComboBox} gives its own names to, or cannot honor: its collection props, since rows come
 * from `options` or `children` and `children` is no row renderer; its value props, which `selectedKey` and
 * `onSelectionChange` cover and which would override them; and its hold and validity flags, which `disabled`,
 * `readOnly`, `invalid` and `required` cover.
 */
export type ComboBoxRACOwned =
  | 'children' | 'className' | 'items' | 'defaultItems' | 'selectedKey' | 'defaultSelectedKey' | 'onSelectionChange'
  | 'value' | 'defaultValue' | 'onChange' | 'selectionMode' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired';

/** A {@link ComboBox}'s selected keys, and the callbacks that receive a change and a commit. */
export type ComboBoxSelection<T extends OptionKey> = ListSelection<T> & {
  /**
   * Fires when the user commits — Enter or Tab on the highlighted option, a
   * click on one, or, when `allowsCustomValue` is set, Enter with no option
   * highlighted, or Tab with none highlighted while the list is open. Those last
   * two are text commits even when the text is an option's own label. Empty text
   * commits nothing.
   */
  onCommit?: (commit: ComboBoxCommit<T>) => void;
};

/**
 * Props for {@link ComboBox}, on top of React Aria's `ComboBox` props, with
 * the selection key narrowed to the option value type.
 */
export type ComboBoxProps<T extends OptionKey = string> = Omit<RACComboBoxProps<object>, ComboBoxRACOwned> & FieldSlotProps & FieldStateProps & HoldProps & {
  placeholder?: string;
  emptyLabel?: ReactNode;
  /** Shown in place of `emptyLabel` while `loadError` is set. */
  errorLabel?: ReactNode;
  /**
   * How typed text narrows `options`. Defaults to `'contains'`, or to React Aria's `defaultFilter` when that is
   * given and this is not. `'none'` enables `allowsEmptyCollection` by default for server results. With
   * `allowsEmptyCollection={false}`, an empty result closes the popover and hides `emptyLabel`.
   */
  filter?: ComboBoxFilter;
  /** Marks the options as out of date while the next set is being fetched, and holds back `emptyLabel` until it lands. */
  loading?: boolean;
  /**
   * A failed load, shown as `errorLabel` above whatever options are left, and in place of `emptyLabel`. While it is
   * set the popover stays open on an empty collection, whatever the `filter` or `allowsEmptyCollection`.
   */
  loadError?: unknown | null;
  /** Receives the text `<input>`, to move focus to it. */
  ref?: Ref<HTMLInputElement>;
  /**
   * `'fill'` (the default) takes the width of whatever row the combo box sits
   * in. `'fit'` sizes the input to the widest text an option puts in it (its
   * `textValue`, else its label), so it neither swallows a toolbar's slack nor
   * cuts a selection off once one is made.
   */
  width?: 'fill' | 'fit';
  className?: string;
} & OverlayPortalProps & (
  | (Extract<RowSource<ComboBoxOption<T>>, { options: unknown }> & ComboBoxSelection<T>)
  | (Extract<RowSource<ComboBoxOption<T>>, { options?: undefined }> & ComboBoxSelection<OptionKey>)
);

function ComboBoxInner<T extends OptionKey>(props: ComboBoxProps<T>, ref: Ref<HTMLInputElement>) {
  const overlayMark = useOverlayMark();
  const hold = useRacHold(props);
  const {
    label,
    orientation,
    description,
    errorMessage,
    placeholder,
    options,
    children,
    selectedKey,
    defaultSelectedKey,
    onSelectionChange,
    emptyLabel = 'No matches',
    errorLabel = "Couldn't load options",
    filter,
    loading,
    loadError = null,
    onCommit,
    width = 'fill',
    className,
    portalContainer,
    ref: _ref,
    invalid,
    required,
    ...given
  } = hold.rest;
  // Dropped at run time too, for a caller the types do not reach.
  const {
    items: _items, defaultItems: _defaultItems, value: _value, defaultValue: _defaultValue, onChange: _onChange,
    selectionMode: _mode, isDisabled: _disabled, isReadOnly: _readOnly, isInvalid: _invalid, isRequired: _required, ...rest
  } = given as typeof given & Partial<Pick<RACComboBoxProps<object>, ComboBoxRACOwned>>;

  const rows = useOptionRows(options);
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const field = useRacField({ id: rest.id, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required, labeled: shows(label) });
  // Read-only, or disabled with or without a reason: the list shuts, and every change is dropped.
  const held = hold.access.state !== 'enabled';
  const missingTextRef = useRef<string | undefined>(undefined);
  const userInputRef = useRef(false);
  const dismissedRef = useRef(false);
  const { stateRef, pickRef, repickRef, pressing, selectionChanged } = useComboBoxPick(
    held, selectedKey === undefined, onSelectionChange as ComboBoxSelection<T>['onSelectionChange'], onCommit, dismissedRef,
  );

  return hold.wrap(
    <RACComboBox
      {...rest}
      {...hold.rac}
      {...field}
      // A disabled control submits nothing, as a native one does; read-only still submits.
      name={hold.access.state === 'disabled' ? undefined : rest.name}
      // 'contains' leaves this unset so React Aria uses its own locale-aware
      // match rather than a reimplementation of it.
      defaultFilter={filter === undefined ? rest.defaultFilter : filter === 'none' ? admitEverything : filter === 'contains' ? undefined : filter}
      allowsEmptyCollection={loadError !== null || (rest.allowsEmptyCollection ?? filter === 'none')}
      onInputChange={(text) => {
        const typed = userInputRef.current;
        userInputRef.current = false;
        rest.onInputChange?.(rest.inputValue !== undefined && text === '' && !typed ? missingTextRef.current ?? text : text);
      }}
      onOpenChange={(open, trigger) => {
        if (open) dismissedRef.current = false;
        rest.onOpenChange?.(open, trigger);
      }}
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectionChange={selectionChanged}
      className={fieldRootClass({ orientation, width, fit: s.fit, className })}
    >
      {anchor}
      <StateProbe context={ComboBoxStateContext} intoRef={stateRef} />
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <ComboBoxFrame
        inputRef={ref}
        placeholder={placeholder}
        controlledInput={rest.inputValue !== undefined}
        missingTextRef={missingTextRef}
        userInputRef={userInputRef}
        dismissedRef={dismissedRef}
        loading={loading}
        pickRef={pickRef}
        repickRef={repickRef}
        held={held}
        failed={loadError !== null}
        manual={rest.menuTrigger === 'manual'}
        holdAttrs={hold.focus}
        onCommitOption={onCommit ? (key) => onCommit({ source: 'option', key: key as T }) : undefined}
        onCommitText={onCommit && rest.allowsCustomValue ? (text) => onCommit({ source: 'text', text }) : undefined}
      >
        {width === 'fit' ? (kept) => (
          <FitSizer className={s.sizer} hints={[placeholder, kept].filter((text) => text !== undefined)} options={options} texts>{children}</FitSizer>
        ) : undefined}
      </ComboBoxFrame>
      <FieldFoot description={description} errorMessage={errorMessage} />
      {ready && provide(
        <Popover className={s.popover} {...overlayMark}>
          <div className={`${listbox.panel} ${s.panel}`}>
            {loadError !== null && <div className={s.error} role="alert">{errorLabel}</div>}
            <RACListBox
              className={`${listbox.list} ${s.list}`}
              onPointerUpCapture={pressing}
              onMouseUpCapture={pressing}
              onClickCapture={pressing}
              renderEmptyState={() => (loadError !== null || loading ? null : <div className={s.empty}>{emptyLabel}</div>)}
            >
              {rows ?? children}
            </RACListBox>
          </div>
        </Popover>
      )}
    </RACComboBox>,
  );
}

function useComboBoxPick<T extends OptionKey>(
  held: boolean,
  uncontrolled: boolean,
  onSelectionChange: ComboBoxSelection<T>['onSelectionChange'],
  onCommit: ComboBoxSelection<T>['onCommit'],
  dismissedRef: RefObject<boolean>,
) {
  const stateRef = useRef<ComboBoxState | null>(null);
  // Set while the user picks an option, so only the selection change that pick makes commits: React Aria also reports
  // a revert and a form reset as selection changes, which nobody picked.
  const pickRef = useRef(false);
  const repickRef = useRef<Key | null>(null);
  // Set while a press follows a link row, which React Aria reports as a selection change though it selects nothing.
  const followRef = useRef(false);
  // A press selects on its release or its click, within that event's dispatch; it picks only on a row choosing picks.
  const pressing = (e: PointerEvent | MouseEvent) => {
    const key = rowKeyAt(stateRef.current, e.target);
    followRef.current = key !== null && stateRef.current?.selectionManager.isLink(key) === true;
    pickRef.current = !followRef.current && picksOption(stateRef.current, held, key);
    setTimeout(() => {
      pickRef.current = false;
      followRef.current = false;
    }, 0);
  };

  const selectionChanged = (k: Key | null) => {
    const picked = pickRef.current;
    pickRef.current = false;
    repickRef.current = null;
    if (followRef.current) return;
    if (held) {
      // Put an uncontrolled key back. The state's key is still the one before this change, which React Aria then
      // reports to nobody, since it is the key it shows.
      const state = stateRef.current;
      if (uncontrolled && state && state.selectedKey !== k) state.setSelectedKey(state.selectedKey);
      return;
    }
    onSelectionChange?.(k as T | null);
    if (k !== null && picked) {
      dismissedRef.current = true;
      onCommit?.({ source: 'option', key: k as T });
    }
  };
  return { stateRef, pickRef, repickRef, pressing, selectionChanged };
}

/**
 * Filterable single-select wrapping React Aria's ComboBox. The user can
 * type to filter; selection commits to `onSelectionChange`. When no value
 * is in the input, selection clears (key becomes null).
 *
 * Its rows come from `options` or from `children` of `<ComboBoxItem>`, never both. Two options whose values read the
 * same as text, as `1` and `'1'` do, throw a `RangeError`.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the
 * field's label, description and error. `ref` reaches the text `<input>`.
 */
export const ComboBox = forwardRef(ComboBoxInner) as {
  <T extends OptionKey = string>(props: Extract<ComboBoxProps<T>, { options: unknown }>): ReactElement;
  (props: Extract<ComboBoxProps, { options?: undefined }>): ReactElement;
  <T extends OptionKey = string>(props: ComboBoxProps<T>): ReactElement;
};

/** `options` drawn as rows, or undefined for none, so the children are drawn. */
function useOptionRows<T extends OptionKey>(options: ReadonlyArray<ComboBoxOption<T>> | undefined): ReactNode[] | undefined {
  return useMemo(() => {
    if (options === undefined) return undefined;
    assertDistinctValues('ComboBox', options.map((o) => o.value));
    return options.map((o) => (
      <ComboBoxItem
        key={elementKeyFor(o.value)} id={o.value} textValue={textValueOf(o.label, o.textValue) ?? ''} disabled={o.disabled} icon={o.icon}
        description={o.description} disabledReason={o.disabledReason} href={o.href}
      >
        {o.label}
      </ComboBoxItem>
    ));
  }, [options]);
}

/**
 * Props for {@link ComboBoxItem}, on top of React Aria's `ListBoxItem` props. The row's text is what the input shows
 * once it is chosen and what typing matches: string or number `children` are that text, and any other children have
 * to give it as `textValue`.
 */
export type ComboBoxItemProps = Omit<RACListBoxItemProps, 'className' | 'isDisabled' | 'children' | 'textValue'> & ComboBoxItemText & {
  className?: string;
  /** The row cannot be chosen. */
  disabled?: boolean;
  /** A glyph drawn before the label. */
  icon?: ReactNode;
  /** A line under the label, and the row's accessible description. */
  description?: string;
  /** Why the row is disabled, in place of `description` while `disabled`. */
  disabledReason?: string;
};

/** A {@link ComboBoxItem}'s label and the text it reads as. */
export type ComboBoxItemText = ListItemText;

/** One row in a {@link ComboBox}'s filtered list. */
export function ComboBoxItem({ className, disabled, icon, description, disabledReason, children, textValue, ...rest }: ComboBoxItemProps) {
  const note = (disabled && disabledReason) || description;
  const row = useHeldAriaRef(disabled);
  return (
    <RACListBoxItem
      {...rest}
      ref={row}
      {...heldItemProps(disabled)}
      textValue={textValueOf(children, textValue)}
      className={[listbox.option, className].filter(Boolean).join(' ')}
    >
      {note ? (
        <span className={listbox.optionBody}>
          <span className={listbox.optionLine}>{optionCells(icon, <Text slot="label">{children}</Text>)}</span>
          <Text slot="description" className={listbox.note}>{note}</Text>
        </span>
      ) : <span className={listbox.optionLine}>{optionCells(icon, children)}</span>}
    </RACListBoxItem>
  );
}
