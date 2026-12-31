/**
 * A row's leaves as cells, with nothing rendered until the run a leaf belongs
 * to is known: that is what turns a row of paired toggles into one segmented
 * bar.
 */
import { useRef, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';
import type { PrefBoolean, PrefLeaf } from '@weasel-js/prefs';
import { prefDrawsNoControl } from '../Prefs/leafKinds/PrefWords';
import { prefDrawsActionRow } from '../Prefs/leafKinds/registeredActions';
import { prefFieldProps } from '../Prefs/leafDrawing/prefField';
import { FitLabel, labelForms } from '../FitLabel/FitLabel';
import type { PropertyBooleanFieldProps } from '../Properties/PropertyField';
import { SegmentedBar } from '../Segmented';
import { perNodeState } from '../Prefs/leafDrawing/leafField';
import { hiddenAttrs } from '../Prefs/schemaReads/hidden';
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

/** One flag of a {@link FlagBar}: its field, and the same field writing through its context's drafts. */
interface Flag {
  cell: LeafCell;
  field: PropertyBooleanFieldProps;
  draft?: PropertyBooleanFieldProps;
}

/** `ctx`'s flag as the field props a lone one gets, writing through `drafts` where given. */
function flagField(ctx: LeafContext, drafts?: NonNullable<LeafContext['drafts']>): PropertyBooleanFieldProps {
  return prefFieldProps(ctx.pref, {
    value: ctx.value,
    mixed: ctx.mixed,
    unset: ctx.unset,
    siblings: ctx.siblings,
    setValue: drafts ? drafts.setValue : ctx.setValue,
    disabled: ctx.disabled,
    ...perNodeState(ctx),
    ...(drafts && ctx.eachSiblings !== undefined ? { update: drafts.update } : {}),
  }) as PropertyBooleanFieldProps;
}

/**
 * A run of paired boolean flags as one bar of segments that each own their flag — U / S / O, the way every text
 * editor draws them. A flag the selection disagrees on is drawn mixed. A drag across the bar sets each flag it
 * reaches, and an Alt-click solos one, turning every other flag off in every target. Where the flags' contexts have
 * drafts, a drag writes through them and its release commits each flag it changed, so Escape or a lost pointer puts
 * every target back as it was, a mixed flag included.
 */
function FlagBar({ run, ariaLabel }: { run: readonly LeafCell[]; ariaLabel: string }): ReactNode {
  // Each flag through the same field props a lone one gets, so an `encoding`
  // (Italic stored as `fontStyle`) reads and writes the same way in a bar.
  const flags: Flag[] = run.map((cell) => ({
    cell,
    field: flagField(cell.ctx),
    ...(cell.ctx.drafts ? { draft: flagField(cell.ctx, cell.ctx.drafts) } : {}),
  }));
  const latest = useLatest(flags);
  // While a sweep runs through the drafts: the flags as its first step found them, and the keys it drafted, in the
  // order of their last drafts. It ends on the first commit or cancel it hears, which drops every draft; the rest of
  // that ending's callbacks come before the bar draws again, so `endedAt` (the flags drawn as it ended) tells them
  // from a later edit's.
  const swept = useRef<{ pressed: readonly Flag[]; keys: string[]; endedAt?: readonly Flag[] } | null>(null);
  /** The sweep whose ending is still being heard, if any. */
  const ending = () => (swept.current?.endedAt !== undefined && swept.current.endedAt === latest.current ? swept.current : null);
  const drafting = flags.every((f) => f.draft !== undefined);
  // Drafts go back last first: two flags of one node's data each put back only data their own draft left.
  const end = (): readonly Flag[] | null => {
    const run = swept.current;
    if (run === null || run.endedAt !== undefined) return ending()?.pressed ?? null;
    run.endedAt = latest.current;
    const byKey = new Map(run.pressed.map((flag) => [flag.cell.key, flag] as const));
    cancelDrafts([...run.keys].reverse().flatMap((key) => byKey.get(key) ?? []));
    return run.pressed;
  };
  // A run hidden whole carries one mark, on its cell or the row around it; a flag a `showIf` hides beside one it
  // shows carries its own, on its segment.
  const hiddenOf = (cell: LeafCell): boolean => cell.ctx.hidden === true && !run.every((c) => c.ctx.hidden === true);
  return (
    <SegmentedBar<string>
      mode="each"
      size="sm"
      variant="flat"
      className={s.flagToggle}
      aria-label={ariaLabel}
      sweep
      // Each flag owns its own path, so only the segment that moved is
      // written — committing the run would write two fields nobody touched,
      // and inside an object leaf would fabricate values for the other two.
      items={flags.map(({ cell, field, draft }) => {
        const label = field.glyph ?? <FitLabel forms={labelForms(cell.leaf.name, field.short)} />;
        const hidden = hiddenOf(cell);
        const mixed = field.mixed === true;
        const on = !mixed && field.value === true;
        return {
          value: cell.key,
          label: hidden ? <span {...hiddenAttrs(true)}>{label}</span> : label,
          ariaLabel: cell.ariaLabel,
          tooltip: hidden ? `${cell.leaf.name} (hidden)` : field.glyph === undefined ? undefined : cell.leaf.name,
          disabled: field.disabled,
          ...(field.disabledReason !== undefined ? { disabledReason: field.disabledReason } : {}),
          selected: on,
          mixed,
          // A sweep's steps write through the drafts; its release commits each flag it changed through its field as
          // the sweep found it, its drafts put back first, since the fields drawn since read the drafts.
          ...(drafting && draft ? {
            onInput: (next: boolean) => {
              // A flag put back as the sweep ends is put back by dropping the drafts, which its ending does.
              if (ending()) return;
              if (swept.current === null || swept.current.endedAt !== undefined) swept.current = { pressed: latest.current, keys: [] };
              const { keys } = swept.current;
              if (keys.includes(cell.key)) keys.splice(keys.indexOf(cell.key), 1);
              keys.push(cell.key);
              draft.onChange(next);
            },
            onCancel: () => { end(); },
          } : {}),
          onChange: (next: boolean) => {
            const pressed = end();
            (pressed?.find((f) => f.cell.key === cell.key)?.field ?? field).onChange(next);
          },
        };
      })}
    />
  );
}

/** Puts back what `flags`' drafts wrote, once for each edit they share, as the flags of one object leaf share its. */
function cancelDrafts(flags: readonly Flag[]): void {
  for (const cancel of new Set(flags.map(({ cell }) => cell.ctx.drafts?.cancel))) cancel?.();
}
