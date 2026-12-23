import type { PrefLeaf } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import { slotShows } from '@weasel-js/ui/components/Field';
import {
  PropertyCaption,
  PropertyRow,
  type PropertyRowLayout,
  RowScope,
} from '@weasel-js/ui/components/Properties';
import { Fragment, type ReactNode } from 'react';
import { configValueAt } from '../config/path';
import { BareControl } from './fields';

/** A leaf this panel has no control for is named rather than dropped: a silent
 *  gap reads as "this control does not exist". */
export function UnwiredRow({
  label,
  kind,
  description,
}: {
  label: string;
  kind: string;
  description?: string;
}) {
  return (
    <PropertyRow label={label} description={description}>
      <span className="lk-control-panel__unknown">no control for “{kind}”</span>
    </PropertyRow>
  );
}

/** The messages of a pair's cells, as one. */
function pairError(
  cells: readonly PairCellSpec[],
  errors: Readonly<Record<string, ReactNode>> | undefined,
): ReactNode {
  const said = cells.flatMap(({ path }) => {
    const error = errors && getOwn(errors, path);
    return slotShows(error) ? [{ path, error }] : [];
  });
  if (said.length < 2) return said[0]?.error;
  return said.map(({ path, error }, i) => (
    <Fragment key={path}>
      {i > 0 && ' '}
      {error}
    </Fragment>
  ));
}

/** One cell of a paired row, with its path and the leaf it draws. */
export interface PairCellSpec {
  path: string;
  leaf: PrefLeaf;
  disabled: boolean;
  /** What the cell's control is handed, and the object an `encoding` reads and writes against, as the leaf's
   *  own row would hand them. */
  value: unknown;
  siblings: Record<string, unknown> | undefined;
  /** The cell's reset, where its setting differs from what a reset makes it. */
  reset?: ReactNode;
}

/**
 * Leaves sharing a `pair` id, side by side on one row the pair names — the
 * compact `X` / `Y` idiom `SelectionPanel` draws for the same annotation.
 *
 * The cells are bare controls: a row holds one label column, so each leaf's
 * own name stays with its control as the accessible name and its description
 * as a title. For the same reason the row's label does not toggle auto — it
 * names one path, and this row has several.
 */
export function PairedRow<TC extends Record<string, unknown>>({
  label,
  cells,
  shown,
  setConfig,
  draftConfig,
  cancelDraft,
  errors,
  layout,
  span,
  changed,
}: {
  label: string;
  cells: readonly PairCellSpec[];
  shown: TC;
  setConfig: (path: string, value: unknown) => void;
  draftConfig?: (path: string, value: unknown) => void;
  cancelDraft?: (path: string) => void;
  errors?: Readonly<Record<string, ReactNode>>;
  layout?: PropertyRowLayout;
  span?: boolean;
  changed?: boolean;
}) {
  return (
    <RowScope changed={changed} error={pairError(cells, errors)}>
      <PropertyRow
        group
        span={span}
        label={label}
        layout={layout}
        disabled={cells.every((cell) => cell.disabled)}
      >
        {cells.map(({ path, leaf, disabled, value, siblings, reset }) => (
          // The row is named by the pair, so a cell that shares it says which
          // knob it is — without a caption a paired switch reads only to a
          // screen reader. A cell whose leaf is deliberately unnamed keeps none.
          <span key={path} className="lk-pair-cell" title={leaf.description || undefined}>
            {leaf.name ? (
              <PropertyCaption className="lk-pair-label">{leaf.name}</PropertyCaption>
            ) : null}
            <BareControl
              leaf={leaf}
              value={value}
              siblings={siblings}
              write={(value) => setConfig(path, value)}
              draft={draftConfig && ((value) => draftConfig(path, value))}
              cancel={cancelDraft && (() => cancelDraft(path))}
              disabled={disabled}
              read={(p) => configValueAt(shown, p)}
            />
            {reset}
          </span>
        ))}
      </PropertyRow>
    </RowScope>
  );
}
