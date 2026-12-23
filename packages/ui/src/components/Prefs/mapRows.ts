import { deepEqual, getOwn } from '@weasel-js/registry';

/** One entry of a map as its editor draws it. */
export interface MapRow {
  key: string;
  value: unknown;
  /** The stored entry this row was before its key became one that cannot be stored, while the owner still holds it. */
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
  storable(key) ? { key, value } : { key, value, stands: { key, value } };

const rowsOf = (record: MapRecord): MapRow[] => Object.entries(record).map(([key, value]) => rowOf(key, value));

/** `row` with `key` typed over its own: it stands for a stored entry only while `key` cannot be stored. */
export const retypedRow = (row: MapRow, key: string): MapRow => (storable(key) ? { key, value: row.value } : { ...row, key });

/** What `rows` store as: an entry whose key cannot be stored is left out, and of two with one key the later wins. */
export function mapRecordOf(rows: readonly MapRow[]): Record<string, unknown> {
  return Object.fromEntries(rows.filter(({ key }) => storable(key)).map(({ key, value }) => [key, value]));
}

/** What the owner holds while it has `rows`: what they store as, and the entries that rows being retyped stand for. */
const heldBy = (rows: readonly MapRow[]): MapRecord =>
  ({ ...Object.fromEntries(rows.flatMap(({ stands }) => (stands ? [[stands.key, stands.value]] : []))), ...mapRecordOf(rows) });

/** Whether two records hold the same entries, in any order. */
const same = (a: MapRecord, b: MapRecord): boolean => a === b || deepEqual(a, b);

const settled = (rows: readonly MapRow[]): readonly MapRow[] =>
  rows.some(({ stands }) => stands) ? rows.map(({ key, value }) => ({ key, value })) : rows;

/** The rows after the owner refused the write that made `next` of `rows`: `rows` again, but for a key being typed. */
function refused(rows: readonly MapRow[], next: readonly MapRow[]): readonly MapRow[] {
  if (rows.length !== next.length) return rows;
  return rows.map((row, i) => {
    const typed = next[i]!;
    if (storable(typed.key)) return row;
    return storable(row.key) ? { ...typed, stands: { key: row.key, value: row.value } } : typed;
  });
}

/** `rows` brought to a `record` the owner changed itself. A row still being typed stays where it is, and an entry with
 *  no row goes after the entry before it in `record`. */
function followed(rows: readonly MapRow[], record: MapRecord): readonly MapRow[] {
  const has = (key: string): boolean => Object.hasOwn(record, key);
  const last = new Map(rows.map(({ key }, i) => [key, i]));
  const drawn = new Set(rows.filter(({ key }) => storable(key) && has(key)).map(({ key }) => key));
  const out = rows.flatMap((row, i): MapRow[] => {
    const { key, value, stands } = row;
    // Of two rows with one key the later is the stored one, and the other is being typed.
    if (storable(key)) return !has(key) ? [] : [last.get(key) === i ? { key, value: getOwn(record, key) } : { key, value }];
    if (!stands || !has(stands.key) || drawn.has(stands.key)) return [{ key, value }];
    drawn.add(stands.key);
    return [{ key, value, stands: { key: stands.key, value: getOwn(record, stands.key) } }];
  });
  let at = 0;
  for (const [key, value] of Object.entries(record)) {
    if (drawn.has(key)) at = out.map((row) => row.stands?.key ?? row.key).lastIndexOf(key) + 1;
    else out.splice(at++, 0, rowOf(key, value));
  }
  return out;
}

export const startMapRows = (record: MapRecord): MapRows => ({ rows: rowsOf(record), seen: record });

/** `state` after an edit that leaves `next`. */
export const editMapRows = (state: MapRows, next: readonly MapRow[]): MapRows =>
  ({ rows: next, seen: state.seen, before: state.rows, sent: next });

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
  if (before && same(record, heldBy(before))) return { rows: refused(before, rows), seen: record, sent };
  return { rows: followed(rows, record), seen: record };
}
