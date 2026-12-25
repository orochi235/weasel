import { stepsOf, SWEEP_CAP, type Sweep } from '@weasel-js/ui-input';
import type { ReactElement, ReactNode } from 'react';
import { repeatKeys } from '../../repeatKeys';
import s from './Sequence.module.css';

/** Props for {@link Sequence}, as a one-dimensional sweep or a grid. */
export type SequenceProps<A, B = undefined> = {
  /** The parameter stepped through: one cell per step, or one row per step with `across`. */
  sweep: Sweep<A>;
  /** Steps taken from a sweep that has not ended by then, or a grid's cells: it keeps as many rows and columns as
   *  make no more than `cap` cells between them. Default `SWEEP_CAP`. */
  cap?: number;
  /** The accessible name of the list or grid. */
  'aria-label': string;
  className?: string;
} & (
  | {
      across?: undefined;
      children: (value: A) => ReactNode;
      /** Captions under each cell. Default: the sweep's label for its step; `false` for none. */
      caption?: false | ((value: A) => ReactNode);
      /** `'wrap'`, the default, wraps cells onto rows; `'strip'` keeps them on one line that scrolls. */
      layout?: 'wrap' | 'strip';
    }
  | {
      across: Sweep<B>;
      children: (value: A, column: B) => ReactNode;
      /** A grid labels its rows and columns, and has no caption or layout. */
      caption?: undefined;
      layout?: undefined;
    }
);

function Capped({ shown }: { shown: string | number }): ReactElement {
  return <p className={s.capped}>Showing the first {shown} steps.</p>;
}

/** A React key per step: the sweep's `key` for it where the sweep names one, else its value where that is a
 *  primitive, so a caption or formatter that changes leaves its cell mounted, else its label. */
function stepKeysFor<V>(steps: readonly V[], sweep: Sweep<V>): string[] {
  const { key } = sweep;
  if (key) return repeatKeys(steps, (value) => `key:${key.call(sweep, value)}`);
  return repeatKeys(steps, (value) => (typeof value === 'object' && value !== null) || typeof value === 'function'
    ? `label:${sweep.label(value)}`
    : `${typeof value}:${String(value)}`);
}

/** A grid's rows and columns, as many of each as make at most `cap` cells: an axis shorter than the square root of
 *  `cap` keeps all its steps and the other takes what that leaves, else the rows keep that root and the columns what
 *  it leaves. */
function gridSteps<A, B>(sweep: Sweep<A>, across: Sweep<B>, cap: number): {
  rows: { steps: A[]; capped: boolean }; cols: { steps: B[]; capped: boolean };
} {
  const rows = stepsOf(sweep, cap);
  const cols = stepsOf(across, cap);
  const r = rows.steps.length;
  const c = cols.steps.length;
  if (r * c <= cap) return { rows, cols };
  const side = Math.floor(Math.sqrt(cap));
  const keepR = r <= side ? r : c <= side ? Math.floor(cap / c) : side;
  const keepC = c <= side ? c : keepR === 0 ? 0 : Math.min(c, Math.floor(cap / keepR));
  return {
    rows: { steps: rows.steps.slice(0, keepR), capped: rows.capped || keepR < r },
    cols: { steps: cols.steps.slice(0, keepC), capped: cols.capped || keepC < c },
  };
}

/**
 * A component repeated over the steps of a parameter, every other held where it
 * is: the turn-based reading of what a scrubber shows one value at a time.
 * Each cell is live, keeping its own state and taking input.
 */
export function Sequence<A, B = undefined>(props: SequenceProps<A, B>): ReactElement {
  const { sweep, across, children, cap = SWEEP_CAP, 'aria-label': label, className } = props;
  if (across) {
    const { rows, cols } = gridSteps(sweep, across, cap);
    const rowKeys = stepKeysFor(rows.steps, sweep);
    const colKeys = stepKeysFor(cols.steps, across);
    return (
      <div className={[s.sequence, className].filter(Boolean).join(' ')}>
        {/* Scrolls a grid wider than its container, focusable so a keyboard can scroll cells that hold nothing focusable. */}
        <div className={s.gridScroll} tabIndex={0}>
          <table className={s.grid} aria-label={label}>
            <thead>
              <tr>
                <td />
                {cols.steps.map((col, j) => (
                  <th key={colKeys[j]} scope="col" className={s.caption}>{across.label(col)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.steps.map((row, i) => (
                <tr key={rowKeys[i]}>
                  <th scope="row" className={s.caption}>{sweep.label(row)}</th>
                  {cols.steps.map((col, j) => (
                    <td key={colKeys[j]} className={s.gridCell}>{children(row, col)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(rows.capped || cols.capped) && <Capped shown={`${rows.steps.length} × ${cols.steps.length}`} />}
      </div>
    );
  }
  const rows = stepsOf(sweep, cap);
  const layout = props.layout ?? 'wrap';
  const caption = props.caption ?? ((value: A) => sweep.label(value));
  const keys = stepKeysFor(rows.steps, sweep);
  return (
    <div className={[s.sequence, className].filter(Boolean).join(' ')}>
      {/* A strip is focusable, so a keyboard can scroll cells that hold nothing focusable. */}
      <ol className={s.cells} data-layout={layout} aria-label={label} tabIndex={layout === 'strip' ? 0 : undefined}>
        {rows.steps.map((value, i) => (
          <li key={keys[i]} className={s.item}>
            <figure className={s.cell}>
              {children(value)}
              {caption !== false && <figcaption className={s.caption}>{caption(value)}</figcaption>}
            </figure>
          </li>
        ))}
      </ol>
      {rows.capped && <Capped shown={cap} />}
    </div>
  );
}
