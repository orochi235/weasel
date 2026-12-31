import { type ReactNode, useEffect, useRef } from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { useTextDraft } from '../../../useTextDraft';
import { useDebouncedText } from '../../../useDebouncedText';
import { Input } from '../../Input';
import { MIXED_HINT } from '../../Field/mixedHint';
import { Switch } from '../../Switch';
import { FitLabel, labelForms } from '../../FitLabel/FitLabel';
import { SegmentedBar } from '../../Segmented';
import sharedCheckbox from '../../Checkbox/box.module.css';
import { NumberInput } from '../number/NumberControls';
import type {
  PropertyBooleanFieldProps,
  PropertyControlProps,
  PropertyStringFieldProps,
} from './fieldTypes';
import { ColorControl, PaintControl } from './ColorControls';
import { EnumControl } from './EnumControl';
import { FontFamilyControl, FontWeightControl } from './FontControls';
import { PropertyReadout } from '../rowParts/PropertyReadout';
import { QuantityControl } from './QuantityControl';
import s from '../Properties.module.css';
import { useNativeHold } from '../../Disabled/nativeHold';
import { useFieldControl } from '../../Field/fieldSemantics';
import { useNameText } from './nameOf';
import { usePropertyRow } from '../rowParts/rowScope';

/** The control a field's `kind` and `control` choose, for every kind but a slider. */
export function ControlBody(props: PropertyControlProps) {
  if (props.readOnly) return <PropertyReadout {...props} />;
  switch (props.kind) {
    case 'boolean':
      return <BooleanControl {...props} />;
    case 'number':
      return <NumberInput {...props} />;
    case 'quantity':
      return <QuantityControl {...props} />;
    case 'string':
      return <StringControl {...props} />;
    case 'enum':
      return <EnumControl {...props} />;
    case 'color':
      return <ColorControl {...props} />;
    case 'paint':
      return <PaintControl {...props} />;
    case 'font-family':
      return <FontFamilyControl {...props} />;
    case 'font-weight':
      return <FontWeightControl {...props} />;
    default: {
      // Unreachable while every kind has an arm; a new kind without one is a
      // compile error here rather than an empty cell.
      const _exhaustive: never = props;
      throw new Error(`PropertyControl: no control for kind "${(_exhaustive as { kind: string }).kind}"`);
    }
  }
}

// ── Kinds ────────────────────────────────────────────────────────────────

/** A cue for a state the control itself cannot draw: a switch has no
 *  indeterminate form, and nothing has an "unset" one. */
function Dimmed({ mixed, unset, children }: { mixed?: boolean; unset?: boolean; children: ReactNode }) {
  if (!mixed && !unset) return <>{children}</>;
  return (
    <span className={s.dimmed} title={mixed ? MIXED_HINT : 'Not set'}>
      {children}
    </span>
  );
}

function BooleanControl(p: PropertyBooleanFieldProps) {
  const unset = !p.mixed && (p.unset === true || p.value === undefined);
  const on = !p.mixed && !unset && p.value === true;
  // A clearable box draws not set as the mixed mark, a state of its own, rather than dimmed off.
  const clearable = p.onClear !== undefined;
  const marked = p.mixed === true || (clearable && unset);
  const box = useRef<HTMLInputElement>(null);
  const named = useFieldControl({ id: p.id, 'aria-label': p.name });
  const hold = useNativeHold({ ...p, 'aria-describedby': named['aria-describedby'] });
  const report = hold.callbacks({ onChange: p.onChange, onClear: p.onClear });
  const text = useNameText(p.name);
  const row = usePropertyRow();
  useEffect(() => {
    if (box.current) box.current.indeterminate = marked;
  });
  if (p.control === 'toggle') {
    // Unselected already is how a toggle button says "not set", and dimming it
    // would read as disabled; mixed has a real ARIA form on one.
    const key = 'on';
    return (
      <SegmentedBar<string>
        mode="multiple"
        size="sm"
        variant="flat"
        className={p.className}
        aria-label={text}
        items={[{ value: key, label: p.glyph ?? (text === undefined ? row?.label : <FitLabel forms={labelForms(text, p.short)} />), ariaLabel: text, disabled: p.disabled, disabledReason: p.disabledReason }]}
        value={on ? [key] : []}
        mixedValues={p.mixed ? [key] : []}
        onChange={(next) => p.onChange(next.includes(key))}
      />
    );
  }
  if (p.control === 'switch') {
    return (
      <Dimmed mixed={p.mixed} unset={unset}>
        <Switch id={p.id} className={p.className} isSelected={on} disabled={p.disabled} disabledReason={p.disabledReason} onChange={(next) => p.onChange(next)} aria-label={p.name} />
      </Dimmed>
    );
  }
  // A native box rather than the kit's `Checkbox`: that one renders a `<label>`
  // of its own, which may not sit inside the row's, and without the row's the
  // label text would no longer toggle it.
  return (
    <Dimmed unset={unset && !clearable}>
      {hold.wrap(<input
        ref={box}
        {...named}
        type="checkbox"
        className={p.className ? `${sharedCheckbox.checkbox} ${p.className}` : sharedCheckbox.checkbox}
        checked={on}
        {...hold.attrs}
        onChange={(e) => {
          // A click clears `indeterminate`, and the effect only puts it back if something renders.
          e.target.indeterminate = marked;
          // Off steps back to not set where the field may hold neither.
          if (clearable && !p.mixed && !unset && !on) report.onClear!();
          else report.onChange(e.target.checked);
        }}
      />)}
    </Dimmed>
  );
}

const noInput = (): void => {};

function StringControl(given: PropertyStringFieldProps) {
  const named = useFieldControl({ id: given.id, 'aria-label': given.name });
  const hold = useNativeHold({ ...given, 'aria-describedby': named['aria-describedby'] });
  const p = { ...given, ...hold.callbacks({ onInput: given.onInput, onChange: given.onChange, onCancel: given.onCancel }) };
  const value = p.mixed || p.unset ? '' : (p.value ?? '');
  const placeholder = p.placeholder ?? (p.unset ? '—' : undefined);
  const waits = p.onInput !== undefined && (p.inputWaitMs ?? 0) > 0;
  const input = useDebouncedText(value, p.onInput ?? noInput, p.inputWaitMs ?? 0);
  // Text still waiting goes out before what ends the edit, as the edit protocol orders them.
  const flushed = <A extends unknown[]>(then: ((...args: A) => void) | undefined) =>
    waits && then ? (...args: A) => { input.flush(); then(...args); } : then;
  // A cancel puts the preview back at once, whichever callbacks were passed: the start text waits in the debounce.
  const onCancel = waits ? () => { input.flush(); p.onCancel?.(); } : p.onCancel;
  const typed = useTextDraft({ ...p, value, held: hold.refuses, onInput: waits ? input.type : p.onInput, onCancel, onChange: flushed(p.onChange)! });
  const edit = waits
    ? {
        ...typed,
        settle: () => {
          input.flush();
          typed.settle();
        },
      }
    : typed;
  if (p.control === 'textarea') {
    return hold.wrap(
      <textarea
        {...named}
        className={p.className ? `${s.textarea} ${p.className}` : s.textarea}
        value={edit.shown}
        placeholder={p.mixed ? MIXED_HINT : placeholder}
        maxLength={p.maxLength}
        {...hold.attrs}
        readOnly={hold.refuses}
        rows={3}
        onChange={(e) => edit.type(e.target.value)}
        onBlur={edit.settle}
        onKeyDown={(e) => {
          if (!imeKey(e.nativeEvent)) edit.keyDown(e);
        }}
      />,
    );
  }
  return (
    <Input
      id={p.id}
      className={p.className ? `${s.textField} ${p.className}` : s.textField}
      value={edit.shown}
      placeholder={placeholder}
      mixed={p.mixed}
      maxLength={p.maxLength}
      disabled={p.disabled}
      disabledReason={p.disabledReason}
      aria-label={p.name}
      onChange={edit.type}
      onBlur={edit.settle}
      onKeyDown={(e) => {
        if (imeKey(e.nativeEvent)) return;
        if (e.key === 'Enter') (e.target as HTMLElement).blur();
        else edit.keyDown(e);
      }}
    />
  );
}
