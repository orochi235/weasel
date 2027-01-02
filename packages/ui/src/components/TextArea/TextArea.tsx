import { forwardRef, type Ref } from 'react';
import { Label, TextArea as RACTextArea, TextField, type TextFieldProps as RACTextFieldProps } from 'react-aria-components';
import { MIXED_HINT } from '../Field/mixedHint';
import { FieldFoot, fieldRootClass, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import type { ControlSizeProps } from '../ControlSize';
import { useFieldSizeClass } from '../Field/fieldSize';
import { useRacField } from '../Field/racField';
import { shows } from '../Field/fieldSemantics';
import { passHistoryKeys } from '../Field/passHistoryKeys';
import f from '../Field/Field.module.css';
import s from './TextArea.module.css';

/** Props for {@link TextArea}, on top of React Aria's `TextField` props. */
export type TextAreaProps = Omit<RACTextFieldProps, 'children' | 'className' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired'> & FieldSlotProps & FieldStateProps & HoldProps & ControlSizeProps & {
  placeholder?: string;
  /** The field stands for several values that differ: it reads `Mixed` in
   *  place of `placeholder` while its value is empty. */
  mixed?: boolean;
  /** Lines of text the box shows before it scrolls. Default 4; the user can drag it taller. */
  rows?: number;
  className?: string;
};

/**
 * Multi-line text input wrapping React Aria's TextField, in the same frame and
 * label / description / errorMessage slots as {@link Input}.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the
 * field's label, description and error.
 *
 * `ref` forwards to the underlying `<textarea>`.
 */
export const TextArea = forwardRef(function TextArea(props: TextAreaProps, ref: Ref<HTMLTextAreaElement>) {
  const hold = useRacHold(props);
  const { label, orientation, description, errorMessage, placeholder, mixed, rows = 4, className, size, invalid, required, ...textFieldProps } = hold.rest;
  const sized = useFieldSizeClass(size, className);
  const field = useRacField({ id: textFieldProps.id, 'aria-label': textFieldProps['aria-label'], 'aria-labelledby': textFieldProps['aria-labelledby'], 'aria-describedby': hold.rac['aria-describedby'], invalid, required, labeled: shows(label) });
  return hold.wrap(
    <TextField {...textFieldProps} onKeyDown={passHistoryKeys(textFieldProps.onKeyDown)} {...hold.rac} {...field} className={fieldRootClass({ orientation, className: sized })}>
      {shows(label) && <Label className={f.label}>{label}</Label>}
      <div className={`${f.frame} ${s.frame}`}>
        <RACTextArea ref={ref} {...hold.focus} placeholder={mixed ? MIXED_HINT : placeholder} rows={rows} />
      </div>
      <FieldFoot description={description} errorMessage={errorMessage} />
    </TextField>,
  );
});
