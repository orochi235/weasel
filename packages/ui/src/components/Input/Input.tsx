import { forwardRef, type InputHTMLAttributes, type PointerEvent, type ReactNode, type Ref } from 'react';
import { useObjectRef } from 'react-aria';
import { isContextPress, isPrimaryPress } from '@weasel-js/gestures';
import {
  TextField,
  Label,
  Input as RACInput,
  type TextFieldProps as RACTextFieldProps,
} from 'react-aria-components';
import { MIXED_HINT } from '../Field/mixedHint';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import type { ControlSizeProps } from '../ControlSize';
import { useFieldSizeClass } from '../Field/fieldSize';
import { useRacField } from '../Field/racField';
import { FieldScope, shows } from '../Field/fieldSemantics';
import { passHistoryKeys } from '../Field/passHistoryKeys';
import f from '../Field/Field.module.css';
import s from './Input.module.css';

/** An adornment's slot. A control in it stands outside the field around the input, so it takes none of its name. */
function Adornment({ children }: { children: ReactNode }) {
  return <span className={s.adornment} data-wzl-subordinate=""><FieldScope value={null}>{children}</FieldScope></span>;
}

/** Props for {@link Input}, on top of React Aria's `TextField` props. */
export type InputProps = Omit<RACTextFieldProps, 'children' | 'className' | 'spellCheck' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired'> & FieldSlotProps & FieldStateProps & HoldProps & ControlSizeProps & {
  /** Whether the browser checks the text's spelling, as on a native `<input>`. */
  spellCheck?: boolean | 'true' | 'false';
  /** The label on a virtual keyboard's enter key, as on a native `<input>`. */
  enterKeyHint?: InputHTMLAttributes<HTMLInputElement>['enterKeyHint'];
  /** Whether and how typed text is capitalized, as on a native `<input>`. */
  autoCapitalize?: InputHTMLAttributes<HTMLInputElement>['autoCapitalize'];
  placeholder?: string;
  /** The field stands for several values that differ: it reads `Mixed` in
   *  place of `placeholder` while its value is empty. */
  mixed?: boolean;
  leadingAdornment?: ReactNode;
  trailingAdornment?: ReactNode;
  className?: string;
};

/**
 * Single-line text input wrapping React Aria's TextField. Supplies a
 * default skin against the `--wzl-*` token system, and exposes the
 * familiar label / description / errorMessage / adornment slot shape.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the
 * field's label, description and error.
 *
 * `ref` forwards to the underlying `<input>`.
 */
export const Input = forwardRef(function Input(
  props: InputProps,
  ref: Ref<HTMLInputElement>,
) {
  const hold = useRacHold(props);
  const {
    label,
    orientation,
    description,
    errorMessage,
    placeholder,
    mixed,
    leadingAdornment,
    trailingAdornment,
    className,
    spellCheck,
    enterKeyHint,
    autoCapitalize,
    size,
    invalid,
    required,
    ...textFieldProps
  } = hold.rest;
  const sized = useFieldSizeClass(size, className);
  const input = useObjectRef(ref);
  // The frame's padding and the space around the text box are the field too: a primary press there edits the text, and
  // one that opens the context menu leaves focus where it was.
  const pressFrame = (e: PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !input.current || !isPrimaryPress(e) || isContextPress(e)) return;
    e.preventDefault();
    input.current.focus();
  };
  const field = useRacField({ id: textFieldProps.id, 'aria-label': textFieldProps['aria-label'], 'aria-labelledby': textFieldProps['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required, labeled: shows(label) });

  return hold.wrap(
    <TextField
      {...textFieldProps}
      onKeyDown={passHistoryKeys(textFieldProps.onKeyDown)}
      {...hold.rac}
      {...field}
      spellCheck={spellCheck === undefined ? undefined : String(spellCheck)}
      className={fieldRootClass({ orientation, className: sized })}
    >
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <div className={`${f.frame} ${s.frame}`} onPointerDown={pressFrame}>
        {shows(leadingAdornment) && <Adornment>{leadingAdornment}</Adornment>}
        <RACInput ref={input} {...hold.focus} enterKeyHint={enterKeyHint} autoCapitalize={autoCapitalize} placeholder={mixed ? MIXED_HINT : placeholder} />
        {shows(trailingAdornment) && <Adornment>{trailingAdornment}</Adornment>}
      </div>
      <FieldFoot description={description} errorMessage={errorMessage} />
    </TextField>,
  );
});
