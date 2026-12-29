import type { ReactNode } from 'react';
import type { OptionKey } from '../optionKey';

/** One option in a `Select`, `ComboBox`, or `MenuButton` list. */
export type ListOption<T extends OptionKey = string> = {
  value: T;
  label: ReactNode;
  /** A glyph drawn before `label`, in the list and in a `Select`'s trigger. */
  icon?: ReactNode;
  /** A line under `label` in the list, saying what the option does, and its accessible description. */
  description?: string;
  /** The option cannot be chosen. */
  disabled?: boolean;
  /** Why the option is disabled, read in the list in place of `description` while `disabled`. */
  disabledReason?: string;
  /**
   * Plain-text form of `label`, for type-to-select, filtering, and screen readers. Only needed when `label` isn't
   * a bare string: a label built from elements has no text React Aria can read off it.
   */
  textValue?: string;
};

/**
 * One option in a `ComboBox` list, where an option's text is also what the input shows once it is chosen and what
 * typing filters on: a string or number `label` is that text, and any other label has to give it as `textValue`.
 */
export type ComboBoxOption<T extends OptionKey = string> = Omit<ListOption<T>, 'label' | 'textValue'> & (
  | {
    label: string | number;
    /** What the input shows for the option, and what typing matches, in place of `label`. */
    textValue?: string;
  }
  | {
    label: ReactNode;
    /** What the input shows for the option, and what typing matches: a label built from elements has no text to read. */
    textValue: string;
  }
);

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
