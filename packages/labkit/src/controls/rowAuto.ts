import {
  type PrefGroup,
  type PrefLeaf,
  type PrefSection,
  prefAutoValue,
  prefCanAuto,
  sourceLeafIsAtReset,
} from '@weasel-js/prefs';
import { useMemo } from 'react';
import { autoQuotes, autoResolverOf, resolveAutoConfig } from '../config/autoConfig';
import { configValueAt } from '../config/path';
import type { ResolvedConfig } from '../config/types';
import { fieldValue, leafValueAt, siblingsAt } from './fields';
import { autoReadout, summarizeAuto } from './inDialog';
import { createLabConfigSource, resetCloses } from './labSource';

/** What the row of an auto `leaf` at `path` hands its control: the value in effect in `shown` (`prefAutoValue`:
 *  the report or the resolver's, else `auto.value`), as {@link fieldValue} hands a pinned one. */
export function autoRowValue(leaf: PrefLeaf, shown: unknown, path: string): unknown {
  return fieldValue(leaf, prefAutoValue(leaf, configValueAt(shown, path)));
}

/** What the control of `leaf` at `path` is handed outside a row of its own (a paired cell, a bar, a heading), as
 *  its row would hand it: an auto leaf's value in effect against the resolved siblings, a pinned one's stored
 *  value against the stored siblings. */
export function controlReadingAt(
  at: { config: unknown; shown: unknown; auto: ReadonlySet<string> | undefined },
  path: string,
  leaf: PrefLeaf,
): { value: unknown; siblings: Record<string, unknown> | undefined } {
  return (at.auto?.has(path) ?? false) && prefCanAuto(leaf)
    ? { value: autoRowValue(leaf, at.shown, path), siblings: siblingsAt(at.shown, path) }
    : { value: leafValueAt(at.config, path, leaf), siblings: siblingsAt(at.config, path) };
}

/** What a row reads its auto state from. */
export interface RowAutoSource {
  path: string;
  leaf: PrefLeaf;
  resolved: ResolvedConfig;
  config: Record<string, unknown>;
  /** `config` with every auto path resolved. */
  shown: Record<string, unknown>;
  auto: ReadonlySet<string> | undefined;
  setRowAuto: ((path: string, next: boolean, value: unknown) => void) | undefined;
  /** Writes one value, the `AUTO` sentinel included: what a reset goes through. */
  setConfig: (path: string, value: unknown) => void;
  /** The schema the panel's aliases point into, where an alias row's leaf and its reset live. */
  over?: PrefGroup | PrefSection;
}

/** What a row would read as auto, pinned or not, where `quotes`; `cycles` where unpinning it would close a
 *  resolver cycle, asked of every row that can go auto: a leaf computing nothing can still be what another's
 *  resolver falls back from. */
function useUnpinned(
  { shown, resolved, config, auto, path }: RowAutoSource,
  canAuto: boolean,
  quotes: boolean,
  isAutoRow: boolean,
): { value?: unknown; cycles?: true } {
  return useMemo(() => {
    if (!canAuto) return {};
    if (isAutoRow) return quotes ? { value: configValueAt(shown, path) } : {};
    try {
      const value = configValueAt(
        resolveAutoConfig(resolved, config, new Set([...(auto ?? []), path])),
        path,
      );
      return quotes ? { value } : {};
    } catch {
      // Going auto would throw out of the panel's render.
      return { cycles: true };
    }
  }, [canAuto, quotes, isAutoRow, shown, resolved, config, auto, path]);
}

/**
 * A row's auto state: whether it is auto, the value it draws, and the props its
 * row takes to show and toggle it, and to reset it while it is not what a reset makes it.
 */
export function useRowAuto(source: RowAutoSource) {
  const { path, leaf, config, shown, auto, setRowAuto } = source;
  const pinned = leafValueAt(config, path, leaf);
  // A mark on a leaf that never opted into auto is stale, and ignored.
  const isAutoRow = (auto?.has(path) ?? false) && prefCanAuto(leaf);
  const canAuto = setRowAuto !== undefined && prefCanAuto(leaf);
  // Read out of the resolved config rather than re-running this leaf's own
  // resolver, so the row reports the value the instrument actually got — the
  // two diverge as soon as a resolver reads another auto path.
  const resolvedValue = isAutoRow ? configValueAt(shown, path) : undefined;
  // An auto row's control stays live, so it draws the value in effect, never the stale pinned value
  // underneath. Pinning keeps it.
  const value = isAutoRow ? autoRowValue(leaf, shown, path) : pinned;
  const setAuto = (next: boolean): void => setRowAuto?.(path, next, value);
  // What the row would read as auto, pinned or not: the config resolved with
  // this path unpinned beside the ones that already are. Only where something
  // computes it: a leaf the instrument works out has nothing to quote until it reports.
  const computes = autoResolverOf(leaf) !== undefined || leaf.auto?.value !== undefined;
  const unpinned = useUnpinned(
    source,
    canAuto,
    computes || resolvedValue !== undefined,
    isAutoRow,
  );
  const onAutoChange = canAuto && !unpinned.cycles ? setAuto : undefined;
  const autoValue = unpinned.value === undefined ? undefined : summarizeAuto(unpinned.value, leaf);
  return {
    isAutoRow,
    value,
    setAuto,
    // The word marks the row auto beside its live control; a leaf that quotes its value adds it.
    readout: isAutoRow ? autoReadout(autoQuotes(leaf) ? autoValue : undefined) : undefined,
    props: { auto: isAutoRow, onAutoChange, autoValue, onReset: rowReset(source) },
  };
}

/** The row's reset, where its leaf is not already as a reset leaves it (`readingIsAtReset`), and resetting it
 *  would close no resolver cycle, as its auto toggle is withheld for one. */
export function rowReset({
  path,
  leaf,
  resolved,
  config,
  shown,
  auto,
  setRowAuto,
  setConfig,
  over,
}: RowAutoSource): (() => void) | undefined {
  const input = { resolved, config, shown, setConfig, auto, setRowAuto, over };
  const source = createLabConfigSource(input);
  if (sourceLeafIsAtReset(source, path, leaf) || resetCloses(input, [path])) return undefined;
  return () => source.reset([path]);
}
