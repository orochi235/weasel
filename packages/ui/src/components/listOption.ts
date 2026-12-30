import type { ReactNode } from 'react';
import type { OptionKey } from '../optionKey';

/** An option whose `textValue` gives its plain-text label for search and assistive technology.
 * A string or number label supplies that text by default. */
export type ListOption<T extends OptionKey = string> = {
  value: T;
  /** A glyph drawn before `label`, in the list and in a `Select`'s trigger. */
  icon?: ReactNode;
  /** A line under `label` in the list, saying what the option does, and its accessible description. */
  description?: string;
  /** The option cannot be chosen. */
  disabled?: boolean;
  /** Why the option is disabled, read in the list in place of `description` while `disabled`. */
  disabledReason?: string;
  /** Makes the row a link: an `<a>` that a click or Enter follows, and that a middle or modified one opens as it opens
   *  any link. A `Select` or `ComboBox` follows it rather than selecting it, so `onSelectionChange` does not hear of it,
   *  and `selectedKey` says which row is the open page. */
  href?: string;
} & (
  | { label: string | number; textValue?: string }
  | { label: ReactNode; textValue: string }
);

/** A list row supplies text for filtering, type-to-select, and accessible names. */
export type ListItemText =
  | { children?: string | number; textValue?: string }
  | { children: ReactNode; textValue: string };

/** A combo box option's text is also what the input shows after selection. */
export type ComboBoxOption<T extends OptionKey = string> = ListOption<T>;

/**
 * Where a list control's rows come from: `options` for a quick render, or `children` for control over each row,
 * never both. Neither draws an empty list.
 */
export type RowSource<O> =
  | {
    /** The rows, drawn in place of any `children`. */
    options: ReadonlyArray<O>;
    children?: undefined;
  }
  | {
    options?: undefined;
    /** The rows, as items of the control's own kind. */
    children?: ReactNode;
  };

/** A list's selected keys and the callback that receives them. */
export interface ListSelection<T extends OptionKey> {
  selectedKey?: T | null;
  defaultSelectedKey?: T;
  onSelectionChange?: (key: T | null) => void;
}
