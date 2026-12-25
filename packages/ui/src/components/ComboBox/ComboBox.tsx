import { useContext, useLayoutEffect, useMemo, useRef, type ContextType, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref, type RefObject } from 'react';
import {
  ComboBox as RACComboBox,
  ComboBoxStateContext,
  Label,
  Input as RACInput,
  Button as RACButton,
  ListBox as RACListBox,
  ListBoxItem as RACListBoxItem,
  Text,
  type ComboBoxProps as RACComboBoxProps,
  type ListBoxItemProps as RACListBoxItemProps,
  type Key,
} from 'react-aria-components';
import { imeKey } from '@weasel-js/ui-input';
import { Popover } from '../Popover';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import { Caret } from '../Caret';
import { FitSizer, optionCells, textValueOf } from '../Select/optionLabels';
import type { HoldProps } from '../Disabled';
import { useRacHold, type RacHold } from '../Disabled/racHold';
import type { ComboBoxOption, RowSource } from '../listOption';
import { assertDistinctValues, elementKeyFor, type OptionKey } from '../../optionKey';
import { useRacField } from '../Field/racField';
import { shows } from '../Field/fieldSemantics';
import f from '../Field/Field.module.css';
import listbox from '../Select/listbox.module.css';
import { heldItemProps, isHeldKey, keyIn, StateProbe, useHeldAriaRef } from '../heldItem';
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
type RACComboBoxOwned =
  | 'children' | 'className' | 'items' | 'defaultItems' | 'selectedKey' | 'defaultSelectedKey' | 'onSelectionChange'
  | 'value' | 'defaultValue' | 'onChange' | 'selectionMode' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired';

/**
 * Props for {@link ComboBox}, on top of React Aria's `ComboBox` props, with
 * the selection key narrowed to the option value type.
 */
export type ComboBoxProps<T extends OptionKey = string> = Omit<RACComboBoxProps<object>, RACComboBoxOwned> & FieldSlotProps & FieldStateProps & HoldProps & {
  placeholder?: string;
  selectedKey?: T | null;
  defaultSelectedKey?: T;
  onSelectionChange?: (key: T | null) => void;
  emptyLabel?: ReactNode;
  /** Shown in place of `emptyLabel` while `loadError` is set. */
  errorLabel?: ReactNode;
  /**
   * How typed text narrows `options`. Defaults to `'contains'`, or to React Aria's `defaultFilter` when that is
   * given and this is not. `'none'` also
   * keeps the popover open on an empty collection: a list the kit does not
   * filter can arrive empty from a server mid-query, and without that the
   * popover closes and `emptyLabel` is never seen.
   */
  filter?: ComboBoxFilter;
  /** Marks the options as out of date while the next set is being fetched, and holds back `emptyLabel` until it lands. */
  loading?: boolean;
  /**
   * A failed load, shown as `errorLabel` above whatever options are left, and in place of `emptyLabel`. While it is
   * set the popover stays open on an empty collection, whatever the `filter` or `allowsEmptyCollection`.
   */
  loadError?: unknown | null;
  /**
   * Fires when the user commits — Enter or Tab on the highlighted option, a
   * click on one, or, when `allowsCustomValue` is set, Enter with no option
   * highlighted, or Tab with none highlighted while the list is open. Those last
   * two are text commits even when the text is an option's own label. Empty text
   * commits nothing.
   */
  onCommit?: (commit: ComboBoxCommit<T>) => void;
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
} & RowSource<ComboBoxOption<T>> & OverlayPortalProps;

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
export function ComboBox<T extends OptionKey = string>(props: ComboBoxProps<T>) {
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
    ref,
    invalid,
    required,
    ...given
  } = hold.rest;
  // Dropped at run time too, for a caller the types do not reach.
  const {
    items: _items, defaultItems: _defaultItems, value: _value, defaultValue: _defaultValue, onChange: _onChange,
    selectionMode: _mode, isDisabled: _disabled, isReadOnly: _readOnly, isInvalid: _invalid, isRequired: _required, ...rest
  } = given as typeof given & Partial<Pick<RACComboBoxProps<object>, RACComboBoxOwned>>;

  const rows = useMemo(() => {
    if (options === undefined) return undefined;
    assertDistinctValues('ComboBox', options.map((o) => o.value));
    return options.map((o) => (
      <ComboBoxItem
        key={elementKeyFor(o.value)} id={o.value} textValue={textValueOf(o.label, o.textValue) ?? ''} disabled={o.disabled} icon={o.icon}
        description={o.description} disabledReason={o.disabledReason}
      >
        {o.label}
      </ComboBoxItem>
    ));
  }, [options]);
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const field = useRacField({ id: rest.id, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required, labeled: shows(label) });
  // Read-only, or disabled with or without a reason: the list shuts, and every change is dropped.
  const held = hold.access.state !== 'enabled';
  const stateRef = useRef<ComboBoxState | null>(null);
  // Set while the user picks an option, so only the selection change that pick makes commits: React Aria also reports
  // a revert and a form reset as selection changes, which nobody picked.
  const pickRef = useRef(false);
  const repickRef = useRef<Key | null>(null);
  // A press selects on its release or its click, within that event's dispatch; it picks only on a row choosing picks.
  const pressing = (e: PointerEvent | MouseEvent) => {
    pickRef.current = picksOption(stateRef.current, held, rowKeyAt(stateRef.current, e.target));
    setTimeout(() => {
      pickRef.current = false;
    }, 0);
  };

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
      selectedKey={selectedKey}
      defaultSelectedKey={defaultSelectedKey}
      onSelectionChange={(k) => {
        const picked = pickRef.current;
        pickRef.current = false;
        repickRef.current = null;
        if (held) {
          // Put an uncontrolled key back. The state's key is still the one before this change, which React Aria then
          // reports to nobody, since it is the key it shows.
          const state = stateRef.current;
          if (selectedKey === undefined && state && state.selectedKey !== k) state.setSelectedKey(state.selectedKey);
          return;
        }
        onSelectionChange?.(k as T | null);
        if (k !== null && picked) onCommit?.({ source: 'option', key: k as T });
      }}
      className={fieldRootClass({ orientation, width, fit: s.fit, className })}
    >
      {anchor}
      <StateProbe context={ComboBoxStateContext} intoRef={stateRef} />
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <ComboBoxFrame
        inputRef={ref}
        placeholder={placeholder}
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
        {width === 'fit' && <FitSizer className={s.sizer} hints={placeholder === undefined ? [] : [placeholder]} options={options} texts>{children}</FitSizer>}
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

/**
 * The input and its trigger. Split out so it can read `ComboBoxStateContext`,
 * which only exists below `RACComboBox`.
 */
function ComboBoxFrame({
  inputRef,
  placeholder,
  loading,
  pickRef,
  repickRef,
  held,
  failed,
  manual,
  holdAttrs,
  onCommitOption,
  onCommitText,
  children,
}: {
  inputRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  loading?: boolean;
  /** Set from an Enter or Tab on a highlighted option until React Aria's handler has run. */
  pickRef: RefObject<boolean>;
  /** The selected option an Enter or Tab chose again. React Aria reports that only when both `selectedKey` and `inputValue`
   *  are controlled, and clears this when it does; still set after its handler, the commit is ours to make. */
  repickRef: RefObject<Key | null>;
  /** Read-only, or disabled for a reason: React Aria refuses every change, so the kit commits nothing either. */
  held: boolean;
  /** A load has failed: the list may stand open on an empty collection, to show the error. */
  failed: boolean;
  /** `menuTrigger='manual'`: the list opens only from the button or the arrows. */
  manual: boolean;
  /** What the input says of its hold. */
  holdAttrs: RacHold<object>['focus'];
  onCommitOption?: (key: Key) => void;
  onCommitText?: (text: string) => void;
  children?: ReactNode;
}) {
  const state = useContext(ComboBoxStateContext);
  // A hold arriving with the list open shuts it, by a toggle rather than React Aria's close, which would commit the
  // selection or the typed text. Nothing reopens it when the hold lifts.
  useLayoutEffect(() => {
    if (held && state?.isOpen) state.toggle(null, 'manual');
  });
  // React Aria puts the selected row's text back into the input on a blur, or as the rows change, and finds none once
  // a replaced `options` drops that row, emptying the field while the key stays selected. The text last seen for the
  // selected key goes back instead.
  const known = useRef<{ key: Key; text: string } | null>(null);
  useLayoutEffect(() => {
    if (!state) return;
    const key = state.selectedKey;
    if (key != null && state.selectedItem) {
      known.current = { key, text: state.selectedItem.textValue };
      return;
    }
    const kept = known.current;
    if (key != null && kept?.key === key && kept.text !== '' && !state.isFocused && state.inputValue === '') {
      state.setInputValue(kept.text);
    }
  });
  // React Aria opens the list only as the text changes or a non-empty collection lands, so a load failing after the
  // user stops typing would show its error at the next keystroke. Its arrival opens the list instead.
  const wasFailed = useRef(failed);
  useLayoutEffect(() => {
    const arrived = failed && !wasFailed.current;
    wasFailed.current = failed;
    if (arrived && !held && !manual && state?.isFocused && !state.isOpen) state.open(null, 'input');
  });

  // Capture, not bubble: React Aria's own Enter handler runs on the way up and
  // clears the focused key, so by then there is no way to tell an option
  // commit from a text one.
  const onKeyDownCapture = (e: KeyboardEvent<HTMLInputElement>) => {
    pickRef.current = false;
    if (imeKey(e.nativeEvent)) {
      // Safari ends a composition with an Enter whose isComposing is false, which React Aria would take as a commit.
      if (e.key === 'Enter') e.stopPropagation();
      return;
    }
    // React Aria commits on Tab as it does on Enter, and only on a plain press of either, never a repeat.
    if ((e.key !== 'Enter' && e.key !== 'Tab') || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (held) return;
    const open = state?.isOpen ? state : null;
    const focused = open?.selectionManager.focusedKey ?? null;
    if (open && focused != null) {
      // React Aria's commit would select a held option, or clear the selection and close the list. Tab still moves on.
      if (isHeldKey(open.collection, focused)) {
        if (e.key === 'Enter') e.preventDefault();
        e.stopPropagation();
        return;
      }
      // A row that runs an action or follows a link: React Aria does that and selects nothing.
      if (!picksOption(open, held, focused)) return;
      pickRef.current = true;
      if (open.selectionManager.isSelected(focused)) repickRef.current = focused;
      return;
    }
    // React Aria commits on a Tab only while the list is open.
    if (e.key === 'Tab' && !open) return;
    const text = e.currentTarget.value;
    if (text !== '') onCommitText?.(text);
  };
  const settled = () => {
    pickRef.current = false;
    const repick = repickRef.current;
    repickRef.current = null;
    if (repick != null) onCommitOption?.(repick);
  };

  return (
    <div className={`${f.frame} ${s.frame}`}>
      <RACInput
        ref={inputRef}
        {...holdAttrs}
        placeholder={placeholder}
        aria-busy={loading || undefined}
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={settled}
      />
      {children}
      <RACButton className={s.openButton} aria-label="Show options">
        <Caret />
      </RACButton>
    </div>
  );
}

/** React Aria's state for a combo box, as its context hands it out. */
type ComboBoxState = NonNullable<ContextType<typeof ComboBoxStateContext>>;

/**
 * Whether choosing the row at `key` picks an option: the control is not held, and the row is not held, an action or a
 * link. Both the keyboard's commit and a press in the list ask it.
 */
function picksOption(state: ComboBoxState | null, held: boolean, key: Key | null): boolean {
  if (held || state === null || key === null || isHeldKey(state.collection, key)) return false;
  const row = state.collection.getItem(key)?.props as { onAction?: unknown; href?: unknown } | undefined;
  return !row?.onAction && !row?.href;
}

/** The key of the list row `target` is in, or null. */
function rowKeyAt(state: ComboBoxState | null, target: EventTarget | null): Key | null {
  const key = target instanceof Element ? target.closest('[data-key]')?.getAttribute('data-key') : null;
  return key == null || state === null ? null : keyIn(state.collection, key);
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
type ComboBoxItemText =
  | {
    children?: string | number;
    /** What the input shows for the row, and what typing matches, in place of `children`. */
    textValue?: string;
  }
  | {
    children: ReactNode;
    /** What the input shows for the row, and what typing matches: children built from elements have no text to read. */
    textValue: string;
  };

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
