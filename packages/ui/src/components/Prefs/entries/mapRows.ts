import { deepEqual, getOwn } from '@weasel-js/registry';

/** One entry of a map as its editor draws it. */
export interface MapRow {
  key: string;
  value: unknown;
  /** The row is held back: the record written holds no entry for it, since its key is empty, starts with `$`, or
   *  repeats the key of a row that is stored. */
  held?: true;
  /** The stored entry this row was before it was held back, while the owner still holds it. */
  stands?: { key: string; value: unknown };
}

type MapRecord = Readonly<Record<string, unknown>>;

/** The rows of a map's editor, and the write its owner has not answered yet. */
export interface MapRows {
  rows: readonly MapRow[];
  /** The owner's record as last seen. */
  seen: MapRecord;
  /** The rows the last write was made from, until the owner's next record answers it. */
  before?: readonly MapRow[];
  /** The rows of the last write while the owner has not taken it, in case it does so late. */
  sent?: readonly MapRow[];
}

/** Whether `key` may be stored: not empty, and not starting with `$`, which a stored split value's keys
 *  (`$by`, `$in`) do, so no map entry can be read as one. */
const storable = (key: string): boolean => key !== '' && !key.startsWith('$');

const rowOf = (key: string, value: unknown): MapRow =>
  storable(key) ? { key, value } : { key, value, held: true, stands: { key, value } };

const rowsOf = (record: MapRecord): MapRow[] => Object.entries(record).map(([key, value]) => rowOf(key, value));

/** The row `at` of `rows` with `key` typed over its own. It is held back where `key` cannot be stored or another row
 *  stores it, and stands for a stored entry only while it is held back. */
export function retypedRow(rows: readonly MapRow[], at: number, key: string): MapRow {
  const row = rows[at]!;
  const taken = storable(key) && rows.some((other, i) => i !== at && !other.held && other.key === key);
  if (storable(key) && !taken) return { key, value: row.value };
  return { ...row, key, held: true };
}

/** `rows` with every row whose key cannot be stored held, and a held row stored once no other row stores its key
 *  (the first, where several held rows share it). */
function heldRows(rows: readonly MapRow[]): readonly MapRow[] {
  const taken = new Set(rows.filter((row) => !row.held && storable(row.key)).map(({ key }) => key));
  let changed = false;
  const out = rows.map((row): MapRow => {
    if (!storable(row.key)) {
      if (row.held) return row;
      changed = true;
      return { ...row, held: true };
    }
    if (!row.held || taken.has(row.key)) return row;
    taken.add(row.key);
    changed = true;
    return { key: row.key, value: row.value };
  });
  return changed ? out : rows;
}

/** What `rows` store as: every row but those held back. */
export function mapRecordOf(rows: readonly MapRow[]): Record<string, unknown> {
  return Object.fromEntries(rows.filter(({ held }) => !held).map(({ key, value }) => [key, value]));
}

/** What the owner holds while it has `rows`: what they store as, and the entries that held rows stand for. */
const heldBy = (rows: readonly MapRow[]): MapRecord =>
  ({ ...Object.fromEntries(rows.flatMap(({ stands }) => (stands ? [[stands.key, stands.value]] : []))), ...mapRecordOf(rows) });

/** Whether two records hold the same entries, in any order. */
const same = (a: MapRecord, b: MapRecord): boolean => a === b || deepEqual(a, b);

const settled = (rows: readonly MapRow[]): readonly MapRow[] =>
  rows.some(({ stands }) => stands) ? rows.map(({ key, value, held }) => (held ? { key, value, held } : { key, value })) : rows;

/** The rows after the owner refused the write that made `next` of `rows`: `rows` again, but for a row held back. */
function refused(rows: readonly MapRow[], next: readonly MapRow[]): readonly MapRow[] {
  if (rows.length !== next.length) return rows;
  return rows.map((row, i) => {
    const typed = next[i]!;
    if (!typed.held) return row;
    return row.held ? typed : { ...typed, stands: { key: row.key, value: row.value } };
  });
}

/** `rows` brought to a `record` the owner changed itself. A held row stays where it is, and an entry with no row goes
 *  after the entry before it in `record`. */
function followed(rows: readonly MapRow[], record: MapRecord): readonly MapRow[] {
  const has = (key: string): boolean => Object.hasOwn(record, key);
  const drawn = new Set(rows.filter(({ key, held }) => !held && has(key)).map(({ key }) => key));
  const out = rows.flatMap((row): MapRow[] => {
    const { key, value, held, stands } = row;
    if (!held) return has(key) ? [{ key, value: getOwn(record, key) }] : [];
    if (!stands || !has(stands.key) || drawn.has(stands.key)) return [{ key, value, held }];
    drawn.add(stands.key);
    const now = getOwn(record, stands.key);
    // The row's value follows the entry it stands for until the reader edits it.
    return [{ key, value: deepEqual(value, stands.value) ? now : value, held, stands: { key: stands.key, value: now } }];
  });
  let at = 0;
  for (const [key, value] of Object.entries(record)) {
    if (drawn.has(key)) at = out.map((row) => row.stands?.key ?? row.key).lastIndexOf(key) + 1;
    else out.splice(at++, 0, rowOf(key, value));
  }
  return heldRows(out);
}

export const startMapRows = (record: MapRecord): MapRows => ({ rows: rowsOf(record), seen: record });

/** `state` after an edit that leaves `next`. */
export function editMapRows(state: MapRows, next: readonly MapRow[]): MapRows {
  const rows = heldRows(next);
  return { rows, seen: state.seen, before: state.rows, sent: rows };
}

/**
 * `state` as `record`, the owner's, leaves it. The record says which entries are stored: a write it holds is taken, in
 * whatever order it lists the entries, and one drawn with the old entries was refused, so they come back. The rows
 * keep only what a record cannot say: their order, and the keys still being typed.
 */
export function syncMapRows(state: MapRows, record: MapRecord): MapRows {
  const { rows, seen, before, sent } = state;
  if (before === undefined && seen === record) return state;
  if (sent && same(record, mapRecordOf(sent))) return { rows: settled(sent), seen: record };
  if (same(record, heldBy(rows))) return { rows, seen: record, sent };
  if (before && same(record, heldBy(before))) return { rows: heldRows(refused(before, rows)), seen: record, sent };
  return { rows: followed(rows, record), seen: record };
}
