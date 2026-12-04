import { createContext, type ReactNode, useContext, useId } from 'react';
import s from './DetailList.module.css';
import { type Grade, useAppearance } from '../appearance';

/** Whether a row's label sits beside its value or above it. */
export type DetailListLayout = 'inline' | 'block';

/**
 * How a list sets its values. `text` starts each value at the column's edge
 * and wraps it; `figures` right-aligns it in a column at least
 * `--wzl-detail-figure-min-width` (default `8ch`) wide, in equal-width digits,
 * with spaces kept, so figure-space padding lines a column up on its decimal
 * point.
 */
export type DetailListValues = 'text' | 'figures';

/** How many label-and-value pairs share a line: one, or `auto` for two once the list is wide enough for both. */
export type DetailListColumns = 1 | 'auto';

const ListValues = createContext<DetailListValues>('text');

/** Props for {@link DetailList}. */
export interface DetailListProps {
  /** {@link DetailRow}s. */
  children: ReactNode;
  /** Heading drawn above the list, which also names it. */
  title?: ReactNode;
  /**
   * `inline` puts every label in one rail beside the values; `block` stacks
   * each label over its value, for a column too narrow to hold both.
   */
  layout?: DetailListLayout;
  /** `text` by default. See {@link DetailListValues}. */
  values?: DetailListValues;
  /** `1` by default. `auto` sets the rows two to a line, across then down, where the list is at least 20rem wide,
   *  as a property panel pairs its rows. Inline layout only. */
  columns?: DetailListColumns;
  /** Class on the outermost element: the `<dl>`, the box around it under `columns="auto"`, or the `<section>`
   *  holding the heading and the list when there is a `title`. */
  className?: string;
}

/** Props for {@link DetailRow}. */
export interface DetailRowProps {
  label: ReactNode;
  /** The value: text, or any run of elements — code chips, badges, keycaps,
   *  links. Several children wrap as a line of items. A value that renders
   *  nothing (`null`, `undefined`, a boolean, `''`, or a list of only those)
   *  keeps the row in place showing `placeholder`, so a list whose values
   *  come and go holds its height. */
  children?: ReactNode;
  /** Shown while there is no value. An en dash by default. */
  placeholder?: ReactNode;
  /**
   * Draws a dot in the grade's color before the value. The dot is hidden from
   * assistive technology and color is never the only signal, so the value
   * itself has to say the same thing — "locked", not just a green dot. With
   * no value the dot keeps its place but is not drawn.
   */
  grade?: Grade;
  /** Sets this row's value as `text` or `figures`, whatever the list's
   *  `values` says — a sentence among figures, or one figure among text. */
  values?: DetailListValues;
  className?: string;
}

/**
 * A read-only list of labeled values — the `<dl>` a property panel would be
 * if its rows held facts instead of controls. Labels take the params label
 * recipe and rail: `--wzl-params-label-width` sets the rail, so a detail list
 * and a property panel beside it line their labels up from one declaration.
 */
export function DetailList({ children, title, layout = 'inline', values = 'text', columns = 1, className }: DetailListProps) {
  const titleId = useId();
  const dl = (
    <dl
      className={className && title == null && columns === 1 ? `${s.list} ${className}` : s.list}
      data-layout={layout}
      data-values={values}
      data-columns={columns === 1 ? undefined : columns}
      aria-labelledby={title != null ? titleId : undefined}
    >
      <ListValues.Provider value={values}>{children}</ListValues.Provider>
    </dl>
  );
  // A list that sizes its columns by its own width needs a box to measure it by.
  const list = columns === 1 ? dl : <div className={className && title == null ? `${s.frame} ${className}` : s.frame}>{dl}</div>;
  if (title == null) return list;
  return (
    <section className={className}>
      <h3 id={titleId} className={s.title}>{title}</h3>
      {list}
    </section>
  );
}

/** Whether `node` renders nothing: nullish, a boolean, an empty string, or a list holding only those. */
const rendersNothing = (node: ReactNode): boolean =>
  node == null || typeof node === 'boolean' || node === '' || (Array.isArray(node) && node.every(rendersNothing));

/** One label and its value in a {@link DetailList}. */
export function DetailRow({ label, children, placeholder = '–', grade, values, className }: DetailRowProps) {
  const empty = rendersNothing(children);
  const listValues = useContext(ListValues);
  const figures = (values ?? listValues) === 'figures';
  const appearance = useAppearance({ grade });
  return (
    <div className={className ? `${s.row} ${className}` : s.row} {...appearance} data-values={values}>
      <dt className={s.rowLabel}>{label}</dt>
      <dd className={figures ? `${s.value} ${s.figures}` : s.value} data-empty={empty || undefined}>
        {grade && <span className={s.dot} aria-hidden="true" />}
        {empty ? placeholder : children}
      </dd>
    </div>
  );
}
