import type { ReactNode } from 'react';
import type { OptionKey } from '../optionKey';

/** One option in a `Select`, `ComboBox`, or `MenuButton` list. */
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
} & (
  | { label: string | number; textValue?: string }
  | {
    label: ReactNode;
    /** Plain-text form of a rich label for type-to-select, filtering, and screen readers. */
    textValue: string;
  }
);

/** A list option whose text also fills the ComboBox input when selected. */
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
