import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Header, ListBoxSection } from 'react-aria-components';
import listbox from './listbox.module.css';
import type { ListOption } from '../listOption';
import type { OptionKey } from '../../optionKey';

/** The part of an option a label is drawn from. */
type LabeledOption = Pick<ListOption<OptionKey>, 'label' | 'icon' | 'textValue'>;

/** A titled group of options. */
type OptionGroup = { options: ReadonlyArray<LabeledOption> };

/** What one option shows, picked from its parts. */
type PickPart = (o: LabeledOption) => ReactNode;

/** Each option's `pick`, groups flattened. In the children form the parts sit one element deep, inside an item;
 *  a fragment or a section is read through, and a section's header left out. */
function eachOption(options: ReadonlyArray<LabeledOption | OptionGroup> | undefined, children: ReactNode, pick: PickPart): ReactNode[] {
  if (options !== undefined)
    return options.flatMap((o) => ('options' in o ? o.options.map(pick) : [pick(o)]));
  return Children.toArray(children).flatMap((c) => {
    if (!isValidElement<{ children?: ReactNode; icon?: ReactNode; textValue?: string }>(c)) return [c];
    if (c.type === Header) return [];
    return c.type === Fragment || c.type === ListBoxSection
      ? eachOption(undefined, c.props.children, pick)
      : [pick({ label: c.props.children, icon: c.props.icon, textValue: c.props.textValue })];
  });
}

/** The labels a `width='fit'` control measures itself against, icons included. */
export function optionLabels(options: ReadonlyArray<LabeledOption | OptionGroup> | undefined, children: ReactNode): ReactNode[] {
  return eachOption(options, children, (o) => withIcon(o.icon, o.label));
}

/** The text an input shows for each option once it is chosen: its `textValue`, else its label, and never its icon. */
function optionTexts(options: ReadonlyArray<LabeledOption | OptionGroup> | undefined, children: ReactNode): ReactNode[] {
  return eachOption(options, children, (o) => o.textValue ?? o.label);
}

/**
 * The text React Aria reads a row as, for filtering, type-to-select, screen readers and a combo box's input. A row's
 * rendered children are never plain text, so React Aria can't derive it; a string or number label already is that
 * text, so derive it rather than making every call site restate it. Anything richer has to say what it reads as.
 */
export function textValueOf(children: ReactNode, explicit: string | undefined): string | undefined {
  if (explicit !== undefined) return explicit;
  return typeof children === 'string' || typeof children === 'number' ? String(children) : undefined;
}

/** A label led by its icon, as a row draws it. An icon React draws nothing for, as `show && <svg />` gives while
 *  `show` is false, is no icon and keeps no room. */
export function withIcon(icon: ReactNode, label: ReactNode): ReactNode {
  if (icon === undefined || icon === null || typeof icon === 'boolean' || icon === '') return label;
  return (
    <>
      <span className={listbox.optionIcon} aria-hidden="true">{icon}</span>
      {label}
    </>
  );
}

/** A row's icon and label, each in a box of its own: the cells a list holding icons lines up in two columns. */
export function optionCells(icon: ReactNode, label: ReactNode): ReactNode {
  return withIcon(icon, <span className={listbox.optionText}>{label}</span>);
}

/** The labels a `width='fit'` control sizes itself against, hidden in a `className` box its stylesheet places:
 *  every hint it can show in place of a value, then its options. `rows`, given, are drawn in place of the labels
 *  read from `options` or `children`, each already in a box. `texts` measures what an input shows of each option
 *  in place of how its row draws it. */
export function FitSizer({ className, hints = [], options, children, rows, texts = false }: {
  className: string;
  hints?: readonly ReactNode[];
  options: ReadonlyArray<LabeledOption | OptionGroup> | undefined;
  children: ReactNode;
  rows?: ReactNode;
  texts?: boolean;
}) {
  return (
    <span className={className} aria-hidden="true">
      {hints.map((h, i) => <span key={`hint-${i}`}>{h}</span>)}
      {rows ?? (texts ? optionTexts : optionLabels)(options, children).map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </span>
  );
}
