/**
 * The rows a run of an object leaf's fields draws: one labeled row a field,
 * with the fields of a `pair` sharing theirs.
 */
import { Fragment, type ReactNode } from 'react';
import { HiddenBadge, hiddenAttrs } from '../Prefs/schemaReads/hidden';
import { selectionAttrs } from '../Prefs/schemaReads/selection';
import { renderCells, type LeafCell, type RenderedCell } from './cells';
import { heldControls, LabeledRow } from './LabeledRow';
import type { LeafRenderer } from './renderContext';
import type { PanelMarks } from './selection';
import s from './PanelCells.module.css';

/** One labeled row inside an object leaf; `pair` merges adjacent fields into
 *  it, exactly as the section rows merge theirs. */
interface ObjectRow {
  key: string;
  /** The path the row is marked under: its pair's first field, whether or not that one draws, as a section row is. */
  mark: string;
  pair?: string;
  label: string;
  title?: string;
  disabledReason?: string;
  /** Every field in the row brought its own chrome, so the row drops the
   *  label column and spans the block. One unlabeled field in an otherwise
   *  labeled pair would leave the row named after half of itself. */
  block: boolean;
  /** Every field in the row is disabled. */
  disabled: boolean;
  /** Every field in the row is one a `showIf` hides. */
  hidden: boolean;
  cells: RenderedCell[];
}

/** Rendered cells as rows: a run of adjacent same-`pair` fields shares one. */
function pairedRows(rendered: readonly RenderedCell[]): ObjectRow[] {
  const rows: ObjectRow[] = [];
  for (const cell of rendered) {
    const { key, leaf, block, disabled, hidden, pair } = cell;
    const prev = rows[rows.length - 1];
    if (pair !== undefined && prev?.pair === pair.key) {
      prev.cells.push(cell);
      prev.block &&= block;
      prev.disabled &&= disabled;
      prev.hidden &&= hidden;
      continue;
    }
    // Keyed as marked, by the pair's first field whether or not it draws, so a neighbor reappearing remounts nothing.
    rows.push({
      key: pair?.first ?? key,
      mark: pair?.first ?? key,
      ...(pair ? { pair: pair.key } : {}),
      label: pair?.label ?? leaf.name,
      title: leaf.description,
      disabledReason: leaf.disabledReason,
      block,
      disabled,
      hidden,
      cells: [cell],
    });
  }
  return rows;
}

/**
 * The rows of a run of neighboring fields. A section between two fields ends
 * the run, since it ends the cells this is handed. `leafHidden` is whether the
 * object leaf itself is hidden.
 */
export function objectFieldRows(
  cells: readonly LeafCell[],
  renderers: Record<string, LeafRenderer> | undefined,
  marks: PanelMarks,
  leafHidden: boolean,
): ReactNode[] {
  const attrs = (entry: ObjectRow) => selectionAttrs(entry.mark, marks, true);
  // The leaf's own mark covers its fields; a row hidden on its own carries one.
  const marked = (entry: ObjectRow): boolean => entry.hidden && !leafHidden;
  return pairedRows(renderCells(cells, renderers)).map((entry) =>
    entry.block ? (
      <div key={entry.key} className={`${s.rowControls} ${s.blockRow}`} title={entry.title} {...attrs(entry)} {...hiddenAttrs(marked(entry))}>
        {marked(entry) && <HiddenBadge lead />}
        {entry.cells.map(({ key, content }) => <Fragment key={key}>{content}</Fragment>)}
      </div>
    ) : (
      <LabeledRow key={entry.key} label={entry.label} title={entry.title} marked={marked(entry)} disabled={entry.disabled} disabledReason={entry.disabledReason}
        holds={false} attrs={{ ...attrs(entry), ...hiddenAttrs(marked(entry)) }}>
        {heldControls(entry.cells, { disabled: entry.disabled, disabledReason: entry.disabledReason })}
      </LabeledRow>
    ),
  );
}
