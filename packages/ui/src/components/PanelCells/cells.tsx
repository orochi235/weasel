/**
 * A row's leaves as cells, with nothing rendered until the run a leaf belongs
 * to is known: that is what turns a row of paired toggles into one segmented
 * bar.
 */
import type { ReactNode } from 'react';
import type { PrefBoolean, PrefLeaf } from '@weasel-js/prefs';
import { prefDrawsNoControl } from '../Prefs/PrefWords';
import { prefDrawsActionRow } from '../Prefs/registeredActions';
import { prefFieldProps } from '../Prefs/prefField';
import { FitLabel, labelForms } from '../FitLabel/FitLabel';
import type { PropertyBooleanFieldProps } from '../Properties/PropertyField';
import { SegmentedBar } from '../Segmented';
import { perNodeState } from '../Prefs/leafField';
import { hiddenAttrs } from '../Prefs/hidden';
import { leafRendererOf, type LeafPlace } from '../PrefsSource/rendererOf';
import type { LeafContext, LeafRenderer } from './renderContext';
import s from './PanelCells.module.css';

/** The paired row a cell shares: the path that declared it, what it reads, and where an object leaf's field is the
 *  cell, the path of the pair's first field, which the row is marked under whichever of its fields draw. */
export interface CellPair {
  key: string;
  label: string;
  first?: string;
}

/**
 * One leaf with its context built but nothing rendered yet.
 *
 * Deferring the render is what lets a run of sibling flags become one bar:
 * whether a leaf joins its neighbors is a fact about the run, which no leaf
 * rendering itself can see.
 */
export interface LeafCell {
  key: string;
  leaf: PrefLeaf;
  ctx: LeafContext;
  /** The accessible name this leaf's control carries — qualified by the row's
   *  pair where the row holds more than one leaf. */
  ariaLabel: string;
  /** Renders the leaf on its own, chrome and all. */
  render: () => ReactNode;
  /** The paired row the leaf shares, by the path that declared it and what it reads. */
  pair?: CellPair;
}

/** A cell's content, once the run it belongs to has been decided. */
export interface RenderedCell {
  key: string;
  /** The key of every leaf the cell draws: its own, or each flag of a run fused into a bar. */
  drawn: readonly string[];
  /** The leaf that names the cell — the run's first, for a flag bar. */
  leaf: PrefLeaf;
  block: boolean;
  /** Every leaf the cell draws is disabled. */
  disabled: boolean;
  /** Every leaf the cell draws is one a `showIf` hides. */
  hidden: boolean;
  /** Its controls each say whether they are disabled, as a built-in object leaf's fields do, so a disabled row
   *  around it dims its label without holding them. */
  selfHeld?: boolean;
  content: ReactNode;
  pair?: CellPair;
}

/** True for a leaf that joins a flag bar where it shares a pair: a toggle boolean the consumer has not claimed
 *  with a renderer of its own. */
export function isFlagLeaf(leaf: PrefLeaf, at: LeafPlace, renderers?: Record<string, LeafRenderer>): boolean {
  return (
    leaf.kind === 'boolean' &&
    (leaf as PrefBoolean).control === 'toggle' &&
    (leaf as PrefBoolean).readout !== true &&
    leafRendererOf(renderers, at, leaf.kind) === undefined
  );
}

/** True for an action leaf drawn as its own buttons, which read their own words and want no row label. */
function builtinActionRow(cell: LeafCell, renderers?: Record<string, LeafRenderer>): boolean {
  return prefDrawsActionRow(cell.leaf) && leafRendererOf(renderers, cell.ctx, cell.leaf.kind) === undefined;
}

/** True for an object leaf the kit draws, whose fields each answer whether they are disabled. */
function selfHeld(cell: LeafCell, renderers?: Record<string, LeafRenderer>): boolean {
  return cell.leaf.kind === 'object' && leafRendererOf(renderers, cell.ctx, cell.leaf.kind) === undefined;
}

/** True for a leaf that can join a flag bar: a paired {@link isFlagLeaf}, read as its context draws it, so a field
 *  of a readout object is a readout too. */
export function isFlagCell(cell: LeafCell, renderers?: Record<string, LeafRenderer>): boolean {
  return cell.pair !== undefined && isFlagLeaf(cell.ctx.pref, cell.ctx, renderers);
}

/**
 * Renders a row's cells, collapsing each run of adjacent same-`pair` toggle
 * booleans into one segmented bar — the idiom the enum toggle a row away
 * already uses, rather than one detached pill per flag.
 */
export function renderCells(
  cells: readonly LeafCell[],
  renderers?: Record<string, LeafRenderer>,
): RenderedCell[] {
  const out: RenderedCell[] = [];
  for (let i = 0; i < cells.length; ) {
    const cell = cells[i];
    if (!isFlagCell(cell, renderers)) {
      const content = cell.render();
      if (content != null) {
        out.push({ key: cell.key, drawn: [cell.key], leaf: cell.leaf, block: cell.leaf.block === true || prefDrawsNoControl(cell.leaf) || builtinActionRow(cell, renderers), disabled: cell.ctx.disabled === true, hidden: cell.ctx.hidden === true, ...(selfHeld(cell, renderers) ? { selfHeld: true } : {}), content, ...(cell.pair ? { pair: cell.pair } : {}) });
      }
      i += 1;
      continue;
    }
    let j = i + 1;
    while (
      j < cells.length &&
      isFlagCell(cells[j], renderers) &&
      cells[j].pair?.key === cell.pair?.key
    ) {
      j += 1;
    }
    const run = cells.slice(i, j);
    out.push({
      key: cell.key,
      drawn: run.map((c) => c.key),
      leaf: cell.leaf,
      block: run.every((c) => c.leaf.block === true),
      disabled: run.every((c) => c.ctx.disabled === true),
      hidden: run.every((c) => c.ctx.hidden === true),
      content: <FlagBar run={run} ariaLabel={cell.pair?.label ?? cell.leaf.name} />,
      ...(cell.pair ? { pair: cell.pair } : {}),
    });
    i = j;
  }
  return out;
}

/**
 * A run of paired boolean flags as one multi-select bar — U / S / O, the way
 * every text editor draws them. A drag across it sets each flag it reaches, and
 * an Alt-click solos one.
 */
function FlagBar({ run, ariaLabel }: { run: readonly LeafCell[]; ariaLabel: string }): ReactNode {
  // Each flag through the same field props a lone one gets, so an `encoding`
  // (Italic stored as `fontStyle`) reads and writes the same way in a bar.
  const flags = run.map((c) => {
    const field = prefFieldProps(c.ctx.pref, {
      value: c.ctx.value,
      mixed: c.ctx.mixed,
      unset: c.ctx.unset,
      siblings: c.ctx.siblings,
      setValue: c.ctx.setValue,
      disabled: c.ctx.disabled,
      ...perNodeState(c.ctx),
    }) as PropertyBooleanFieldProps;
    return { cell: c, field };
  });
  const on = flags.filter((f) => !f.field.mixed && f.field.value === true).map((f) => f.cell.key);
  // A run hidden whole carries one mark, on its cell or the row around it; a flag a `showIf` hides beside one it
  // shows carries its own, on its segment.
  const hiddenOf = (cell: LeafCell): boolean => cell.ctx.hidden === true && !run.every((c) => c.ctx.hidden === true);
  return (
    <SegmentedBar<string>
      mode="multiple"
      size="sm"
      variant="flat"
      className={s.flagToggle}
      aria-label={ariaLabel}
      sweep
      items={flags.map(({ cell, field }) => {
        const label = field.glyph ?? <FitLabel forms={labelForms(cell.leaf.name, field.short)} />;
        const hidden = hiddenOf(cell);
        return {
          value: cell.key,
          label: hidden ? <span {...hiddenAttrs(true)}>{label}</span> : label,
          ariaLabel: cell.ariaLabel,
          tooltip: hidden ? `${cell.leaf.name} (hidden)` : field.glyph === undefined ? undefined : cell.leaf.name,
          disabled: field.disabled,
          ...(field.disabledReason !== undefined ? { disabledReason: field.disabledReason } : {}),
        };
      })}
      value={on}
      // Each flag owns its own path, so only the segment that moved is
      // written — committing the run would write two fields nobody touched,
      // and inside an object leaf would fabricate values for the other two.
      mixedValues={flags.filter((f) => f.field.mixed).map((f) => f.cell.key)}
      onChange={(next) => {
        for (const { cell, field } of flags) {
          const now = next.includes(cell.key);
          if (now !== on.includes(cell.key)) field.onChange(now);
        }
      }}
    />
  );
}
