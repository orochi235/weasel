import { useState } from 'react';
import type { PrefLinearUnit } from '@weasel-js/prefs';
import { deepEqual } from '@weasel-js/registry';
import { entryScale, type UnitEntry, type UnitScale } from '@weasel-js/quantity';
import { Button, CLOSE_BUTTON_PROPS, Input, type LeafContext } from '@weasel-js/ui';
import { NumberText } from './NumberText';
import s from '../PrefSchemaEditor.module.css';

type Accepted = ReadonlyArray<readonly [name: string, entry: UnitEntry]>;

/** One accepted suffix: its field's text, and the name and conversion stored for it, unnamed while `name` is empty. */
interface AcceptRow { typed: string; name: string; entry: UnitEntry }

const nonZero = (n: number): boolean => n !== 0;
const placesCount = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= 100;
const named = (rows: readonly AcceptRow[]): Accepted => rows.filter((r) => r.name !== '').map((r) => [r.name, r.entry]);
const rowsOf = (held: Accepted): readonly AcceptRow[] => held.map(([name, entry]) => ({ typed: name, name, entry }));
const sameRows = (a: Accepted, b: Accepted): boolean => deepEqual(a, b, { undefinedAsAbsent: true });

/** The suffix a typed number is matched against for `typed`: the number's text is trimmed before its unit is read. */
const suffixOf = (typed: string): string => typed.trim();

/** How row `i` reads: `taken` while another row holds the name typed in it, and `fixed` while its stored name is the
 *  display suffix, which is worth 1 whatever the row says (`prefUnitAccepts`). */
function readRow(rows: readonly AcceptRow[], i: number, suffix: string | undefined): { taken: boolean; fixed: boolean } {
  const row = rows[i]!;
  const name = suffixOf(row.typed);
  return {
    taken: name !== '' && rows.some((other, j) => j !== i && other.name === name),
    fixed: row.name !== '' && row.name === suffix,
  };
}

/** `rows` with each name stored as typed, where no other row holds it. Storing one may free the name another waits for. */
function settled(rows: readonly AcceptRow[]): readonly AcceptRow[] {
  const i = rows.findIndex((r, j) => suffixOf(r.typed) !== r.name && !readRow(rows, j, undefined).taken);
  return i < 0 ? rows : settled(rows.map((r, j) => (j === i ? { ...r, name: suffixOf(r.typed) } : r)));
}

/** `unit` less what says nothing, and `undefined` once nothing is left of it but a scale of 1. */
function tidy({ suffix, compact, scale, offset, accepts, places }: PrefLinearUnit): PrefLinearUnit | undefined {
  const out: PrefLinearUnit = {
    ...(suffix ? { suffix } : {}),
    ...(compact ? { compact } : {}),
    scale,
    ...(offset ? { offset } : {}),
    ...(accepts && Object.keys(accepts).length > 0 ? { accepts } : {}),
    ...(places !== undefined ? { places } : {}),
  };
  return scale === 1 && Object.keys(out).length === 1 ? undefined : out;
}

/**
 * A number's display unit as data: its suffix, the scale and offset that take a shown number to the stored one,
 * the places it shows, and the suffixes a person may type in its place. A row for a suffix not yet named is held
 * here and written once it has a name, and a name another row holds is shown as typed until it is free.
 */
export function UnitEditor({ ctx }: { ctx: LeafContext }) {
  const unit = (ctx.value as PrefLinearUnit | undefined) ?? { scale: 1 };
  const write = (patch: Partial<PrefLinearUnit>) => ctx.setValue(tidy({ ...unit, ...patch }));
  const held: Accepted = Object.entries(unit.accepts ?? {});
  const [rows, setRows] = useState(() => rowsOf(held));
  const [suffix, setSuffix] = useState('');
  if (!sameRows(named(rows), held)) setRows(rowsOf(held));
  const setAccepted = (edited: readonly AcceptRow[]) => {
    const next = settled(edited);
    setRows(next);
    // Text that names nothing new is no edit, and records no step.
    if (!sameRows(named(next), held)) write({ accepts: Object.fromEntries(named(next)) });
  };
  const edit = (i: number, patch: Partial<AcceptRow>) => rows.map((row, j) => (j === i ? { ...row, ...patch } : row));
  const rename = (i: number, typed: string) => {
    // `52` would read as 5 of a unit named `2`, and an all-digit key leaves its place in the object's order.
    if (!/^\d/.test(suffixOf(typed))) setAccepted(edit(i, { typed }));
  };
  const rescale = (i: number, patch: Partial<Required<UnitScale>>) => {
    const next = { ...entryScale(rows[i]!.entry), ...patch };
    setAccepted(edit(i, { entry: next.offset === 0 ? next.factor : next }));
  };
  const stored = unit.suffix ?? '';
  return (
    <div className={s.options}>
      <div className={`${s.unitRow} ${s.optionHeads}`} aria-hidden="true">
        <span>Suffix</span>
        <span>Scale</span>
        <span>Offset</span>
        <span>Places</span>
      </div>
      <div className={s.unitRow}>
        <Input aria-label="Unit suffix" value={suffixOf(suffix) === stored ? suffix : stored} onBlur={() => setSuffix(stored)}
          onChange={(typed) => { setSuffix(typed); if (suffixOf(typed) !== stored) write({ suffix: suffixOf(typed) }); }} />
        <NumberText label="Unit scale" value={unit.scale} accept={nonZero} onCommit={(n) => write({ scale: n ?? 1 })} />
        <NumberText label="Unit offset" value={unit.offset} onCommit={(offset) => write({ offset })} />
        <NumberText label="Unit places" value={unit.places} accept={placesCount} onCommit={(places) => write({ places })} />
      </div>
      {rows.length > 0 && (
        <div className={`${s.acceptRow} ${s.optionHeads}`} aria-hidden="true">
          <span>Also typed as</span>
          <span>Scale</span>
          <span>Offset</span>
          <span className={s.optionHeadSpacer} />
        </div>
      )}
      {rows.map((row, i) => {
        const { taken, fixed } = readRow(rows, i, unit.suffix);
        const { factor, offset } = entryScale(fixed ? 1 : row.entry);
        const label = `Accepted suffix ${i + 1}`;
        return (
          <div key={i} className={s.acceptRow}>
            <Input aria-label={label} value={row.typed} invalid={taken} onChange={(v) => rename(i, v)}
              onBlur={() => { if (!taken) setRows(edit(i, { typed: row.name })); }} />
            <NumberText label={`${label} scale`} value={factor} readOnly={fixed} accept={nonZero} onCommit={(n) => rescale(i, { factor: n ?? 1 })} />
            <NumberText label={`${label} offset`} value={offset === 0 ? undefined : offset} readOnly={fixed} onCommit={(n) => rescale(i, { offset: n ?? 0 })} />
            <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove accepted suffix ${i + 1}`} onClick={() => setAccepted(rows.filter((_, j) => j !== i))} />
          </div>
        );
      })}
      <Button size="sm" onClick={() => setRows([...rows, { typed: '', name: '', entry: 1 }])}>Add accepted suffix</Button>
    </div>
  );
}
