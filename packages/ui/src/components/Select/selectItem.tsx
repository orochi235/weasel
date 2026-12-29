import { createContext, createElement, useContext, type HTMLAttributes, type ReactNode } from 'react';
import {
  ListBoxItem as RACListBoxItem,
  ListBoxSection as RACListBoxSection,
  Header,
  Text,
  type ListBoxItemProps as RACListBoxItemProps,
} from 'react-aria-components';
import { heldItemProps, useHeldAriaRef } from '../heldItem';
import type { ListOption } from '../listOption';
import { elementKeyFor, type OptionKey } from '../../optionKey';
import { optionCells, textValueOf } from './optionLabels';
import listbox from './listbox.module.css';
import s from './Select.module.css';

/** True inside `SelectValue`'s copy of the selected row, which shows its label and not its note. */
export const InTrigger = createContext(false);

/* `SelectValue` copies the selected row into the trigger, mark included; the
   trigger hides it, so the `width='fit'` sizer leaves it out. */
function CheckMark() {
  return (
    <svg className={s.check} viewBox="0 0 10 10" aria-hidden="true">
      <polyline points="1.5,5 4,7.5 8.5,3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A row for `o`, its React key its value after `keyPrefix`, which keeps it apart from sibling sections' keys. */
export function renderOption<T extends OptionKey>(o: ListOption<T>, keyPrefix = '') {
  const label = typeof o.label === 'string' || typeof o.label === 'number'
    ? { children: o.label, textValue: o.textValue }
    : { children: o.label, textValue: o.textValue! };
  return (
    <SelectItem
      key={keyPrefix + elementKeyFor(o.value)} id={o.value} disabled={o.disabled} icon={o.icon} {...label}
      description={o.description} disabledReason={o.disabledReason}
    />
  );
}

/** Props for {@link SelectSection}. */
export type SelectSectionProps = {
  /** Heading shown above the section's rows; it also names the group for
   *  screen readers. */
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
};

/** A titled group of `SelectItem` rows in a {@link Select}'s list. */
export function SelectSection({ title, children, className }: SelectSectionProps) {
  return (
    <RACListBoxSection className={[s.section, className].filter(Boolean).join(' ')}>
      {title !== undefined && <Header className={s.sectionHeader}>{title}</Header>}
      {children}
    </RACListBoxSection>
  );
}

/** Props for {@link SelectItem}, on top of React Aria's `ListBoxItem` props. */
export type SelectItemProps = Omit<RACListBoxItemProps, 'className' | 'children' | 'isDisabled' | 'textValue'> & (
  | { children?: string | number; textValue?: string }
  | { children?: ReactNode; textValue: string }
) & {
  /** Ids of the elements that name the row, and the trigger while the row is chosen, over `aria-label`. */
  'aria-labelledby'?: string;
  /** The row cannot be chosen. */
  disabled?: boolean;
  /** A glyph drawn before the label, in the list and in the trigger. */
  icon?: ReactNode;
  /** A line under the label in the list, and the row's accessible description. */
  description?: string;
  /** Why the row is disabled, in place of `description` while `disabled`. */
  disabledReason?: string;
  className?: string;
};

/**
 * One row in a {@link Select}'s list, with a leading check mark when
 * selected. A string child supplies its own `textValue`; anything richer must
 * pass one so type-to-select and screen readers have something to read: it
 * names the row, and the trigger while the row is chosen.
 */
export function SelectItem({ children, icon, className, textValue, description, disabled, disabledReason, ...rest }: SelectItemProps) {
  const note = (disabled && disabledReason) || description;
  const row = useHeldAriaRef(disabled);
  // React Aria reads `textValue` for search alone and names a row by what it draws: one drawn from more than plain
  // text, an icon alone say, is named by its `textValue`.
  const labelledBy = rest['aria-labelledby'] || undefined;
  const named = rest['aria-label'] ?? (typeof children === 'string' || typeof children === 'number' ? undefined : textValue);
  return (
    <RACListBoxItem
      {...rest}
      aria-label={named}
      render={labelledBy === undefined ? rest.render : labelledRow(labelledBy, rest.render)}
      ref={row}
      {...heldItemProps(disabled)}
      textValue={textValueOf(children, textValue)}
      className={[s.option, className].filter(Boolean).join(' ')}
    >
      <CheckMark />
      {note ? (
        <span className={s.optionBody}>
          {/* A description slot needs a label slot beside it, or the row's name takes in the description too; a
              named row has one, and a label slot would outrank it. */}
          <OptionLabel>{optionCells(icon, (named ?? labelledBy) === undefined ? <Text slot="label">{children}</Text> : children)}</OptionLabel>
          <OptionNote>{note}</OptionNote>
        </span>
      ) : <OptionLabel>{optionCells(icon, children)}</OptionLabel>}
    </RACListBoxItem>
  );
}

/** A row's `render` that puts `aria-labelledby` on it, which React Aria takes from no prop. */
function labelledRow(labelledBy: string, render: RACListBoxItemProps['render']): RACListBoxItemProps['render'] {
  return (dom, state) => {
    const props = { ...dom, 'aria-labelledby': labelledBy } as typeof dom;
    return render ? render(props, state) : createElement('href' in dom ? 'a' : 'div', props as HTMLAttributes<HTMLElement>);
  };
}

/** A box around the label alone, not just text and not its note: landing the list over its trigger means
 *  measuring where this row's label line sits. */
function OptionLabel({ children }: { children: ReactNode }) {
  return <span className={`${s.optionLabel} ${listbox.optionLine}`}>{children}</span>;
}

function OptionNote({ children }: { children: string }) {
  return useContext(InTrigger) ? null : <Text slot="description" className={s.note}>{children}</Text>;
}
