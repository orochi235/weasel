import { type ReactNode, useId, useLayoutEffect, useMemo, useState } from 'react';
import { FieldScope } from '../../Field/fieldSemantics';
import { targetOf, useLabelTarget } from '../../Field/labelTarget';
import { type PropertyMetricProps, propertyMetricClass } from '../lists/metrics';
import { RowPropertyHelp } from '../rowParts/PropertyHelp';
import { drawn } from '../../MotifFrame/root';
import { buttonKeys, ResetControl } from '../rowParts/ResetControl';
import { useRowError } from '../rowParts/rowError';
import { useNativeRowError } from '../rowParts/useNativeRowError';
import { ROW_READOUT_ATTR } from '../rowParts/rowHelp';
import { NOT_THE_CONTROL } from '../rowParts/resetFocus';
import { InsideRow, useRowState } from '../rowParts/rowScope';
import s from '../Properties.module.css';
import { holdScope, useControlAccess, useDisabled, type DisableableProps } from '../../Disabled';
import { ReasonTold } from '../../Disabled/Disabled';
import { describedBy as joined } from '../../Disabled/HoldReason';
import { useHeldCallbacks } from '../../Disabled/heldCallbacks';
import { watchResize } from '@weasel-js/react';

/** Which control shape a row holds, which decides its intrinsic layout. */
export type PropertyRowVariant = 'default' | 'color' | 'checkbox';
/** On a row's root element, which its help finds the row's control under. */
const ROW_ATTR = 'data-property-row';

/** Whether a row's label sits above its control or beside it. */
export type PropertyRowLayout = 'block' | 'inline';

/** Props for `<PropertyRow>`. Its auto, changed, reset, and error state come from the `<RowScope>` around it. */
export interface PropertyRowProps extends PropertyMetricProps, DisableableProps {
  label: ReactNode;
  /** Right-aligned readout shown next to the label (e.g. current value). */
  readout?: ReactNode;
  /**
   * Help text for the row, shown in a tooltip when the label is hovered or the
   * row's control has keyboard focus, and given to the control as its
   * description. The kit setting `help.icon` adds an ⓘ beside the label.
   */
  description?: string;
  variant?: PropertyRowVariant;
  /**
   * Label position relative to the control. Unset takes the variant's own
   * orientation: `block` — label above control — for the default variant, and
   * `inline` for the color and checkbox variants, which read as a row.
   */
  layout?: PropertyRowLayout;
  /**
   * Take the full width of the enclosing grid. A row already does, but inside a
   * `<PropertyList pack="pairs">` or a `<Subpanel>`, and for a color row, which
   * otherwise pairs with the one beside it.
   */
  span?: boolean;
  /**
   * Take only the width the label and the control need, and not the whole of
   * the grid cell: the control then sits beside its label. `span` outranks it.
   */
  hug?: boolean;
  /**
   * In an inline row, hold the control and the readout after it in one box that wraps on its own: they
   * move under the label together, and where they still do not fit one line, the readout goes under the
   * control, at the row's end. For a readout that can outgrow `--wzl-prop-readout-reserve`, such as a
   * slider's quoted auto value.
   */
  pairReadout?: boolean;
  children: ReactNode;
  /** The id of the row's control, which the row's `<label>` points at and hands the control through
   *  `useFieldControl`. A `group` row hands its control no id. */
  htmlFor?: string;
  /** The control is a group of several (a segmented toggle), not one element.
   *  The row then renders as a `<div>`: a `<label>` hands a click on its text to
   *  its first control, which in a group means selecting the first option. Each
   *  member has to carry its own name. */
  group?: boolean;
  className?: string;
  /** Small muted text after the label — where an inherited value comes from. */
  hint?: ReactNode;
  /** The row stands for several values that differ: its label is drawn in the warning color. Outranks `changed`. */
  mixed?: boolean;
  /** Whether disabling the row disables the controls inside it. Default `true`. `false` dims the label alone, for a
   *  row whose controls each say whether they are disabled, such as an object leaf whose switch stays live. */
  holds?: boolean;
}

/** The label-plus-control frame `<PropertyField>` draws its rows in. Use it
 *  directly for a control no field kind covers.
 *
 *  The row is a field: a control in it with no name of its own takes the row's label as its name, and its error
 *  as its description, through `useFieldControl` — as every kit field does. */
export function PropertyRow(props: PropertyRowProps) {
  const {
    label,
    readout,
    description,
    variant = 'default',
    children,
    htmlFor,
    group,
    hint,
    mixed = false, holds = true,
  } = props;
  const state = useRowState();
  const { auto, onAutoChange, onReset, changed = false, autoValue, error, note } = state;
  // A disabled row disables its control, and its help reads the reason.
  const { disabled, reason: why } = useDisabled(props);
  const intrinsic: PropertyRowLayout = variant === 'default' ? 'block' : 'inline';
  const resolved = props.layout ?? intrinsic;
  const cls = rowClass(props, variant, resolved === intrinsic ? undefined : resolved, auto);
  // A stacked row reads label, readout, control down the column, so its readout
  // belongs on the label line. An inline row would put a value of changing width
  // in front of the control, which then moves under the pointer as it changes.
  const trailing = resolved === 'inline' && drawn(readout);
  const [rowEl, rowRef] = useState<HTMLElement | null>(null);
  const [labelEl, labelRef] = useState<HTMLSpanElement | null>(null);
  const multiline = useMultiline(rowEl, labelEl, resolved === 'inline');
  const labelId = useId();
  const helpId = useId();
  const named = <span id={labelId}>{label}</span>;
  const own = onAutoChange ? (
    <AutoToggle auto={auto ?? false} label={label} onChange={onAutoChange} disabled={disabled}>{named}</AutoToggle>
  ) : (
    named
  );
  // The hint flows on from the name's last word: as a flex item of its own, it went to the column's edge
  // whenever the name wrapped, since a wrapped name's box fills the line. The space lets it drop to a line of
  // its own where it does not fit beside that word.
  const name = drawn(hint) ? (
    <span className={s.rowName}>
      {own}{' '}
      <span className={s.rowHint} data-wzl-subordinate="">{hint}</span>
    </span>
  ) : (
    own
  );
  // What holds the row's controls: its children, and its readout, which may be a control of its own (a slider's
  // editable one, or a kit input). Mounted whether or not the row is held, so a toggle does not remount either.
  const hold = (node: ReactNode) => (
    <ReasonTold reason={why} by={helpId}>{holdScope(holds ? props : { ...props, disabled: false }, node)}</ReasonTold>
  );
  const { invalid, describedBy, message } = useRowError(error);
  const told = joined(note ? helpId : undefined, describedBy);
  useNativeRowError(rowEl, labelEl, `[${ROW_ATTR}]`, labelId, group ? undefined : describedBy);
  const multi = { [ROW_ATTR]: '', ...(multiline ? { 'data-multiline': '' } : {}), ...(changed ? { 'data-changed': '' } : {}), ...(mixed ? { 'data-mixed': '' } : {}), ...(disabled ? { 'data-disabled': '' } : {}), ...(invalid ? { 'data-invalid': '' } : {}) };
  const { target, claim, arrived } = useRowLabelTarget(rowEl, group ? undefined : htmlFor);
  const field = useMemo(
    // The help finds the row's control for itself; a value with no control to find, a readout's, takes it from here.
    () => ({ id: group ? undefined : htmlFor, labelId, label, describedBy: told, invalid, claim, arrived }),
    [group, htmlFor, labelId, label, told, invalid, claim, arrived],
  );
  const scope = useMemo(() => ({ ...state, label }), [state, label]);
  const readoutField = useMemo(() => ({ labelId, label, describedBy: told, invalid }), [labelId, label, told, invalid]);
  const secondary = (
    <InsideRow scope={scope}><FieldScope value={readoutField}>{hold(readout)}</FieldScope></InsideRow>
  );
  const head = (
    <span className={s.rowLabel} ref={labelRef}>
      {description || why || drawn(autoValue) || note !== undefined ? (
        <RowPropertyHelp textId={helpId} label={label} description={description} autoValue={autoValue} disabledReason={why} note={note} within={`[${ROW_ATTR}]`}>
          {name}
        </RowPropertyHelp>
      ) : (
        name
      )}
      {onReset && <ResetControl name={typeof label === 'string' ? label : 'this setting'} onReset={onReset} disabled={disabled} />}
      {drawn(readout) && !trailing && <em className={s.readout} {...{ [ROW_READOUT_ATTR]: '' }}>{secondary}</em>}
    </span>
  );
  const tail = trailing ? <em className={`${s.readout} ${s.readoutAfter}`} {...{ [ROW_READOUT_ATTR]: '' }}>{secondary}</em> : null;
  const control = <InsideRow scope={scope}>{hold(children)}</InsideRow>;
  const paired = resolved === 'inline' && variant !== 'color' && props.pairReadout;
  const body = (
    <FieldScope value={field}>
      {head}
      {paired ? <span className={s.readoutPair}>{control}{tail}</span> : <>{control}{tail}</>}
      {message}
    </FieldScope>
  );
  return group ? (
    <div className={cls} ref={rowRef} {...multi}>
      {body}
    </div>
  ) : (
    <label
      className={cls}
      htmlFor={target ?? undefined}
      ref={rowRef}
      {...multi}
    >
      {body}
    </label>
  );
}

function rowClass(
  { span, hug, spacing, align, className }: PropertyRowProps,
  variant: PropertyRowVariant,
  layoutOverride: PropertyRowLayout | undefined,
  auto: boolean | undefined,
): string {
  const variantClass = variant === 'color' ? s.rowColor : variant === 'checkbox' ? s.rowCheckbox : '';
  const layoutClass =
    layoutOverride === undefined ? '' : layoutOverride === 'inline' ? s.rowInline : s.rowBlock;
  return propertyMetricClass(
    [
      s.row,
      variantClass,
      layoutClass,
      span && s.span,
      hug && !span && s.hug,
      auto && s.rowAuto,
    ]
      .filter(Boolean)
      .join(' '),
    { spacing, align },
    className,
  );
}

/**
 * What a row's `<label>` points at. A control that names itself keeps its own id and claims it, and the label
 * follows, or points at nothing when it carries no id, so the wrapping label activates the control inside it. While
 * an element carrying the row's own id is in the row, that id wins over any claim: it is the control the row was
 * given. With no `htmlFor` it claims nothing and the label wraps its control.
 */
function useRowLabelTarget(
  row: HTMLElement | null,
  htmlFor: string | undefined,
): { target: string | null | undefined; claim?: (id: string | null) => () => void; arrived?: () => void } {
  const { target, claim, arrived, labelRef } = useLabelTarget(htmlFor ?? '');
  const holds = rowHoldsId(row, htmlFor);
  // Read from the tree as last committed, which a claim re-renders the row after. A control taking or dropping the row's
  // id with no claim to tell of it re-renders the row through the watch.
  const [, setSeen] = useState(false);
  useLayoutEffect(() => {
    if (!row || htmlFor === undefined) return undefined;
    const read = () => setSeen(rowHoldsId(row, htmlFor));
    read();
    const watch = new MutationObserver(read);
    watch.observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
    return () => watch.disconnect();
  }, [row, htmlFor]);
  useLayoutEffect(() => labelRef(row), [labelRef, row]);
  if (htmlFor === undefined) return { target: undefined };
  return { target: holds ? htmlFor : target, claim, arrived };
}

function rowHoldsId(row: HTMLElement | null, id: string | undefined): boolean {
  if (!row || id === undefined || !row.isConnected) return false;
  const el = targetOf(row, id);
  return el !== null && row.contains(el);
}

/**
 * Whether an inline row runs past one line — its label wraps, or a child is
 * taller than a field. CSS can name the tall controls it knows (`:has()`), but
 * not a label that wrapped at this width, so the row measures. Never set
 * without layout, so jsdom always reads single-line. Takes elements, not refs:
 * a `group` change swaps the root, and the watch has to move to the new one.
 */
function useMultiline(
  row: HTMLElement | null,
  label: HTMLElement | null,
  enabled: boolean,
): boolean {
  const [multiline, setMultiline] = useState(false);
  useLayoutEffect(() => {
    if (!enabled || !row || !label) return;
    const measure = (): void => {
      const labelStyle = getComputedStyle(label);
      const lineHeight =
        Number.parseFloat(labelStyle.lineHeight) ||
        Number.parseFloat(labelStyle.fontSize) * 1.2;
      const floor = Number.parseFloat(getComputedStyle(row).minHeight) || lineHeight;
      const labelWraps = label.getBoundingClientRect().height > lineHeight * 1.5;
      const tallChild = Array.from(row.children).some(
        // The error message takes a line of its own below, so its height says nothing about the label's line.
        (child) => child !== label && !child.classList.contains(s.rowError) && child.getBoundingClientRect().height > floor * 1.5,
      );
      setMultiline(labelWraps || tallChild);
    };
    // A control replaced inside the row is a new child, which the resize watch has to pick up.
    let unwatch = watchResize([row, label, ...row.children], measure);
    const children = new MutationObserver(() => {
      unwatch();
      unwatch = watchResize([row, label, ...row.children], measure);
    });
    children.observe(row, { childList: true });
    return () => {
      children.disconnect();
      unwatch();
    };
  }, [row, label, enabled]);
  return enabled && multiline;
}

/**
 * A row's label, doubling as the control for whether the row is auto: clicking
 * it hands the value back to whoever computes it, or takes it back.
 *
 * Pressed means pinned, to match the name — an auto row is the unpressed one.
 */
function AutoToggle({
  auto,
  label,
  onChange: change,
  disabled,
  children,
}: {
  auto: boolean;
  label: ReactNode;
  onChange: (next: boolean) => void;
  disabled: boolean;
  /** The label as drawn, under the id the row's control is named by. */
  children: ReactNode;
}) {
  const name = typeof label === 'string' ? label : 'this setting';
  // Pinning or unpinning changes the value, so a read-only scope stops it as it stops a reset.
  const access = useControlAccess({ disabled });
  const held = access.state !== 'enabled';
  const { onChange } = useHeldCallbacks(access)({ onChange: change });
  const toggle = (e: { preventDefault: () => void; stopPropagation: () => void }) => {
    // The wrapping <label> would otherwise actuate the row's control.
    e.preventDefault();
    e.stopPropagation();
    onChange(!auto);
  };
  return (
    // A span, not a button: a <button> is a labelable element, so inside the
    // row's <label> it would take the row's name off the actual control.
    <span
      role="button"
      tabIndex={held ? undefined : 0}
      className={s.autoToggle}
      aria-pressed={!auto}
      aria-disabled={held || undefined}
      aria-label={`Pin ${name}`}
      {...NOT_THE_CONTROL}
      onClick={toggle}
      onKeyDown={buttonKeys(toggle)}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </span>
  );
}
