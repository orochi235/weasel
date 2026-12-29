import { forwardRef, type ReactElement, useContext, useLayoutEffect, useMemo, useState, type ReactNode, type Ref, type RefObject } from 'react';
import { useObjectRef } from 'react-aria';
import {
  Select as RACSelect,
  Label,
  SelectValue,
  ListBox as RACListBox,
  SelectStateContext,
  SelectValueContext,
  type SelectProps as RACSelectProps,
} from 'react-aria-components';
import { Popover } from '../Popover';
import { useHeldPick } from '../heldItem';
import { AlignOverTrigger, BELOW, NO_NUDGE, useTriggerPress, type Press } from './alignOverTrigger';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import { useRacField } from '../Field/racField';
import { shows, useFieldSemantics } from '../Field/fieldSemantics';
import f from '../Field/Field.module.css';
import listbox from './listbox.module.css';
import s from './Select.module.css';
import { TriggerTooltip, tooltipContent, type TooltipFields } from '../Tooltip/buttonTooltip';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import type { ControlSizeProps } from '../ControlSize';
import { useFieldSizeClass } from '../Field/fieldSize';
import type { ListOption, RowSource, ListSelection } from '../listOption';
import { Caret } from '../Caret';
import { FitSizer } from './optionLabels';
import { CollectionRows } from './collectionRows';
import { renderOption, SelectSection } from './selectItem';
import { NativeCheck } from './nativeControl';
import { useSelectKey } from './selectKey';
import { useSelectOpen } from './selectOpen';
import { TriggerValue, ValueButton } from './selectTrigger';

export { SelectItem, SelectSection, type SelectItemProps, type SelectSectionProps } from './selectItem';
import { MIXED_HINT } from '../Field/mixedHint';
import { assertDistinctValues, type OptionKey } from '../../optionKey';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** A titled group of options in a {@link Select}'s `options` list. */
export type SelectOptionGroup<T extends OptionKey = string> = {
  title: ReactNode;
  options: ReadonlyArray<ListOption<T>>;
};

function isGroup<T extends OptionKey>(
  entry: ListOption<T> | SelectOptionGroup<T>,
): entry is SelectOptionGroup<T> {
  return 'options' in entry;
}

/** How a {@link Select} trigger signals that it opens a list. */
export type SelectIndicator = 'chevron' | 'underline' | 'none';

/** Where a {@link Select}'s list opens relative to its trigger. */
export type SelectPopup = 'over' | 'below';

/**
 * Props for {@link Select}, on top of React Aria's `Select` props, with the
 * selection key narrowed to the option value type.
 */
export type SelectProps<T extends OptionKey = string> = Omit<RACSelectProps<object>, 'children' | 'className' | 'selectedKey' | 'defaultSelectedKey' | 'onSelectionChange' | 'value' | 'defaultValue' | 'onChange' | 'selectionMode' | 'isDisabled' | 'isOpen' | 'isInvalid' | 'isRequired'> & FieldSlotProps & FieldStateProps & HoldProps & ControlSizeProps & {
  /** Whether the list is open, controlled; pairs with `defaultOpen` and `onOpenChange`. */
  open?: boolean;
  placeholder?: string;
  /** The select stands for several values that differ: nothing is selected,
   *  and the trigger reads `Mixed` in place of `placeholder`. Given at all, even `false`, a `width='fit'` select
   *  keeps room for `Mixed`. */
  mixed?: boolean;
  /**
   * `'fill'` (the default) takes the width of whatever row the select sits in.
   * `'fit'` sizes the trigger to its widest option, so it neither swallows a
   * toolbar's slack nor changes width as the selection moves.
   */
  width?: 'fill' | 'fit';
  /** `'bare'` drops the box, for a select set in a row of other chrome such as a property row. */
  variant?: 'field' | 'bare';
  /**
   * How the trigger says it opens a list. `'chevron'` draws the caret beside
   * the value; `'underline'` marks the value itself, dotted at rest and solid
   * while it is pointed at or open; `'none'` says nothing. Unset takes the
   * variant's own: a boxed select shows the caret, a bare one — set in a row
   * where 10px of caret is a tenth of the value's width — underlines.
   */
  indicator?: SelectIndicator;
  /**
   * Where the list opens. `'over'` (the default) puts the selected row on the
   * trigger, its label in the trigger's own text column, so choosing what is
   * already chosen moves nothing; `'below'` hangs it under the trigger.
   */
  popup?: SelectPopup;
  /** Id for the trigger button, the select's focusable element, for a `<label htmlFor>` outside it. */
  id?: string;
  /** Receives the trigger `<button>`, to move focus to it. */
  ref?: Ref<HTMLButtonElement>;
  className?: string;
} & TooltipFields & OverlayPortalProps & (
  | (Extract<RowSource<ListOption<T> | SelectOptionGroup<T>>, { options: unknown }> & ListSelection<T>)
  | (Extract<RowSource<ListOption<T> | SelectOptionGroup<T>>, { options?: undefined }> & ListSelection<OptionKey>)
);

function SelectInner<T extends OptionKey>(props: SelectProps<T>, ref: Ref<HTMLButtonElement>) {
  const hold = useRacHold(props);
  // React Aria's Select has no read-only: a held one keeps its list shut and drops every change.
  const { isReadOnly: held, ...racHeld } = hold.rac;
  const {
    label,
    orientation,
    description,
    errorMessage,
    placeholder: placeholderProp,
    mixed,
    options,
    children,
    selectedKey,
    defaultSelectedKey,
    onSelectionChange,
    width = 'fill',
    variant = 'field',
    indicator = variant === 'bare' ? 'underline' : 'chevron',
    popup = 'over',
    id,
    className,
    portalContainer,
    ref: _ref,
    shortcut,
    tooltip,
    size,
    open,
    defaultOpen,
    onOpenChange,
    invalid,
    required,
    ...given
  } = hold.rest;
  // Dropped at run time too, for a caller the types do not reach.
  const {
    value: _value, defaultValue: _defaultValue, onChange: _onChange, selectionMode: _mode,
    isDisabled: _disabled, isOpen: _open, isInvalid: _invalid, isRequired: _required, ...rest
  } = given as typeof given & Partial<RACSelectProps<object>>;

  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const placeholder = mixed ? MIXED_HINT : placeholderProp;
  const triggerRef = useObjectRef(ref);
  const [pressRef, onPress] = useTriggerPress();
  const { probe, pick } = useHeldPick(SelectStateContext, triggerRef);
  // Disabled with no reason, React Aria takes the trigger out of reach but leaves an open list open and choosing.
  const shut = held || racHeld.isDisabled === true;
  // Uncontrolled, the key is held here rather than by React Aria, whose closed trigger changes it from the keyboard
  // whatever `isOpen` says; a shut select then drops the change with the rest.
  const selection = { selectedKey, defaultSelectedKey, onSelectionChange } as ListSelection<T>;
  const { drawnKey, onChange } = useSelectKey({
    triggerRef, selectedKey: selection.selectedKey, defaultSelectedKey: selection.defaultSelectedKey,
    onSelectionChange: selection.onSelectionChange, mixed, shut, pick,
  });
  const opened = useSelectOpen({ open, defaultOpen, onOpenChange, shut });
  const sized = useFieldSizeClass(size, className);
  // Named by nothing of its own, the select is named by its field, and so is its tooltip.
  const ownName = shows(label) || !!rest['aria-label'] || !!rest['aria-labelledby'];
  const fieldLabel = useFieldSemantics()?.label;
  const { id: triggerId, ...field } = useRacField({ id, 'aria-label': rest['aria-label'], 'aria-labelledby': rest['aria-labelledby'], 'aria-describedby': racHeld['aria-describedby'], invalid, required, labeled: shows(label) });

  return hold.wrap(
    <RACSelect
      {...rest}
      {...racHeld}
      {...field}
      // A disabled select submits nothing, as a native one does, held for a reason too; read-only still submits.
      name={hold.access.state === 'disabled' ? undefined : rest.name}
      isOpen={opened.isOpen}
      onOpenChange={opened.onOpenChange}
      selectedKey={drawnKey}
      onSelectionChange={onChange}
      className={selectClass({ orientation, width, variant, indicator, className: sized })}
    >
      {anchor}{probe}
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <TriggerTooltip
        content={tooltipContent({ tooltip, shortcut, ariaLabel: rest['aria-label'], label: ownName ? label : fieldLabel })}
        disabled={!hold.access.reachable || hold.access.reason !== undefined}
      >
        <ValueButton
          id={triggerId}
          ref={triggerRef}
          className={`${f.frame} ${s.trigger}`}
          {...hold.focus}
          onPointerDown={onPress}
        >
          <TriggerValue placeholder={placeholder} />
          {width === 'fit' && <FitSizer className={s.sizer} hints={fitHints(placeholderProp, mixed)} options={options} rows={options === undefined ? <CollectionRows /> : undefined}>{children}</FitSizer>}
          {indicator === 'chevron' && <Caret className={s.chevron} />}
        </ValueButton>
      </TriggerTooltip>
      <NativeCheck triggerRef={triggerRef} required={required} behavior={rest.validationBehavior} shut={shut} drawnKey={drawnKey} />
      <FieldFoot description={description} errorMessage={errorMessage} />
      {ready && provide(
        <SelectPopover popup={popup} triggerRef={triggerRef} pressRef={pressRef} options={options}>{children}</SelectPopover>,
      )}
    </RACSelect>,
  );
}

/**
 * Form select wrapping React Aria's Select. Pass either `options` for a
 * quick declarative render or `children` of `<SelectItem>` for control over
 * each row, never both; `<SelectSection>` (or an `options` entry with a `title` and `options` of its own) groups
 * rows under a heading.
 *
 * The selection key type is parameterized so consumers with a string-literal
 * union for `value` (e.g. `'r' | 'g' | 'b'`) get a typed `onSelectionChange`.
 *
 * `shortcut` puts a kit tooltip on the trigger reading `Name (⌘K)`, named by
 * `aria-label` or a string `label`, or a string label of the enclosing `Field`, as `Button` does; `tooltip` replaces that
 * text. Held disabled for a reason, or read-only, its trigger stays focusable and shows the reason, and its list
 * does not open.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the field's label, description and
 * error. `id` and `ref` reach the trigger `<button>`.
 */
export const Select = forwardRef(SelectInner) as {
  <T extends OptionKey = string>(props: Extract<SelectProps<T>, { options: unknown }>): ReactElement;
  (props: Extract<SelectProps, { options?: undefined }>): ReactElement;
  <T extends OptionKey = string>(props: SelectProps<T>): ReactElement;
};

/** A select's list in its popover, landed over the trigger for `popup='over'`, under it for `'below'`. */
function SelectPopover<T extends OptionKey>({ popup, triggerRef, pressRef, options, children }: Pick<SelectProps<T>, 'options' | 'children'> & {
  popup: SelectPopup;
  triggerRef: RefObject<HTMLButtonElement | null>;
  pressRef: RefObject<Press | null>;
}) {
  const overlayMark = useOverlayMark();
  const [nudge, setNudge] = useState(NO_NUDGE);
  // `data-weasel-overlay` marks DOM that belongs to this control but renders in a portal, outside the subtree the
  // trigger sits in. Any consumer reasoning about "did focus leave my component?" via `closest()` gets the wrong answer
  // without it — a text editor whose font menu lives here would end its session the moment the menu is clicked.
  return (
    <Popover
      className={s.popover}
      {...overlayMark}
      placement="bottom start"
      offset={popup === 'over' ? nudge.offset : undefined}
      crossOffset={popup === 'over' ? nudge.crossOffset : undefined}
      // With no selected row to land on the trigger, an 'over' list hangs below it and flips like one.
      shouldFlip={popup !== 'over' || nudge === BELOW}
    >
      <AsTriggerReads triggerRef={triggerRef}>
        {(dir) => (
          <>
            {popup === 'over' && dir && <AlignOverTrigger triggerRef={triggerRef} pressRef={pressRef} applied={nudge} onMeasure={setNudge} />}
            <SelectList options={options} dir={dir}>{children}</SelectList>
          </>
        )}
      </AsTriggerReads>
    </Popover>
  );
}

/** Draws its children in the trigger's text direction, where React Aria gives a popover its locale's.
 *  Undefined for the first of an opening's two passes, both ahead of its first paint. */
function AsTriggerReads({ triggerRef, children }: {
  triggerRef: RefObject<HTMLElement | null>;
  children: (dir: 'ltr' | 'rtl' | undefined) => ReactNode;
}) {
  const [dir, setDir] = useState<'ltr' | 'rtl'>();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read on every commit, as an ancestor's `dir` can change with any; the same string again renders nothing
  useLayoutEffect(() => {
    if (triggerRef.current) setDir(getComputedStyle(triggerRef.current).direction === 'rtl' ? 'rtl' : 'ltr');
  });
  return children(dir);
}

/** Every hint a trigger can show in place of a value: its placeholder or React Aria's, and `Mixed` for a select
 *  told whether it is mixed, so a `width='fit'` one keeps its width as that changes. */
function fitHints(placeholder: string | undefined, mixed: boolean | undefined): ReactNode[] {
  const own = placeholder ?? <OwnHint />;
  return mixed === undefined ? [own] : [own, MIXED_HINT];
}

/** React Aria's own localized placeholder, drawn whatever is selected, for a `width='fit'` sizer given none. */
function OwnHint() {
  const state = useContext(SelectStateContext);
  const unselected = useMemo(() => (state === null ? null : { ...state, selectedItems: [] }), [state]);
  return (
    <SelectStateContext.Provider value={unselected}>
      {/* Cleared so this copy takes none of the trigger value's id. */}
      <SelectValueContext.Provider value={null}>
        <SelectValue />
      </SelectValueContext.Provider>
    </SelectStateContext.Provider>
  );
}

/** The classes on a select's root, for its layout, variant and indicator. */
function selectClass({ orientation, width, variant, indicator, className }: Pick<SelectProps, 'orientation' | 'width' | 'variant' | 'indicator' | 'className'>): string {
  return fieldRootClass({
    orientation,
    width,
    fit: s.fit,
    className: [
      s.select,
      variant === 'bare' && s.bare,
      indicator === 'underline' && s.underlined,
      indicator === 'none' && s.plain,
      className,
    ]
      .filter(Boolean)
      .join(' '),
  });
}

/** A select's list: its `options`, or else its `children`. */
function SelectList<T extends OptionKey>({ options, dir, children }: Pick<SelectProps<T>, 'options' | 'children'> & { dir: 'ltr' | 'rtl' | undefined }) {
  if (options !== undefined) assertDistinctValues('Select', options.flatMap((e) => (isGroup(e) ? e.options : [e])).map((o) => o.value));
  return (
    <RACListBox dir={dir} className={`${listbox.panel} ${listbox.list}`}>
      {options !== undefined
        ? options.map((entry, i) =>
            isGroup(entry) ? (
              <SelectSection key={`section:${i}`} title={entry.title}>
                {entry.options.map((o) => renderOption(o))}
              </SelectSection>
            ) : (
              renderOption(entry, 'option:')
            ),
          )
        : children}
    </RACListBox>
  );
}

