import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import listbox from './listbox.module.css';
import type { ListOption } from '../listOption';
import type { OptionKey } from '../../optionKey';

/** The part of an option a label is drawn from. */
type LabeledOption = Pick<ListOption<OptionKey>, 'label' | 'icon'>;

/** A titled group of options. */
type OptionGroup = { options: ReadonlyArray<LabeledOption> };

/**
 * The labels a `width='fit'` control measures itself against, icons included.
 * In the children form the label sits one element deep, inside an item; a fragment is read through.
 */
export function optionLabels(
  options: ReadonlyArray<LabeledOption | OptionGroup> | undefined,
  children: ReactNode,
): ReactNode[] {
  if (options !== undefined)
    return options.flatMap((o) =>
      'options' in o ? o.options.map((g) => withIcon(g.icon, g.label)) : [withIcon(o.icon, o.label)],
    );
  return Children.toArray(children).flatMap((c) => {
    if (!isValidElement<{ children?: ReactNode; icon?: ReactNode }>(c)) return [c];
    return c.type === Fragment
      ? optionLabels(undefined, c.props.children)
      : [withIcon(c.props.icon, c.props.children)];
  });
}

/** A label led by its icon, as a row draws it. */
export function withIcon(icon: ReactNode, label: ReactNode): ReactNode {
  if (icon === undefined || icon === null) return label;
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
 *  read from `options` or `children`, each already in a box. */
export function FitSizer({ className, hints = [], options, children, rows }: {
  className: string;
  hints?: readonly ReactNode[];
  options: ReadonlyArray<LabeledOption | OptionGroup> | undefined;
  children: ReactNode;
  rows?: ReactNode;
}) {
  return (
    <span className={className} aria-hidden="true">
      {hints.map((h, i) => <span key={`hint-${i}`}>{h}</span>)}
      {rows ?? optionLabels(options, children).map((l, i) => (
        <span key={i}>{l}</span>
      ))}
    </span>
  );
}
