import { forwardRef, useContext, type ReactNode } from 'react';
import {
  Button as RACButton,
  ButtonContext,
  SelectStateContext,
  SelectValue,
  SelectValueContext,
  useSlottedContext,
  type ButtonProps,
} from 'react-aria-components';
import { InTrigger } from './selectItem';
import s from './Select.module.css';

/** The names a chosen row was given apart from what it draws. */
function namesOf(row: { props?: { 'aria-label'?: unknown; 'aria-labelledby'?: unknown } } | null | undefined): { label?: string; labelledBy?: string } {
  const label = row?.props?.['aria-label'];
  const labelledBy = row?.props?.['aria-labelledby'];
  return {
    ...(typeof label === 'string' ? { label } : {}),
    ...(typeof labelledBy === 'string' && labelledBy.trim() !== '' ? { labelledBy } : {}),
  };
}

/**
 * The trigger. React Aria names it by the value it draws and the select's label; where the chosen row is named by
 * other elements, those stand in the value's place. A reference inside the value would not do: an accessible name
 * follows references only one deep.
 */
export const ValueButton = forwardRef<HTMLButtonElement, ButtonProps>(function ValueButton(props, ref) {
  const { labelledBy } = namesOf(useContext(SelectStateContext)?.selectedItems[0]);
  const names = useSlottedContext(ButtonContext)?.['aria-labelledby'];
  const valueId = useSlottedContext(SelectValueContext)?.id;
  const named = labelledBy === undefined ? undefined : names?.split(' ').map((id) => (id === valueId ? labelledBy : id)).join(' ');
  return <RACButton {...props} ref={ref} aria-labelledby={named} />;
});

/** The trigger's text: the selected row's label, or the placeholder. A row named apart from what it draws is read by
 *  that name here too, the drawn copy hidden from screen readers. */
export function TriggerValue({ placeholder }: { placeholder: ReactNode }) {
  return (
    <SelectValue className={s.value}>
      {({ defaultChildren, isPlaceholder, state }) => {
        if (isPlaceholder) return placeholder ?? defaultChildren;
        const shown = <InTrigger.Provider value>{defaultChildren}</InTrigger.Provider>;
        const { label } = namesOf(state.selectedItems[0]);
        if (label === undefined) return shown;
        return (
          <>
            <span className={s.drawn} aria-hidden="true">{shown}</span>
            <span className={s.spoken}>{label}</span>
          </>
        );
      }}
    </SelectValue>
  );
}
