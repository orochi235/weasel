import type { DataGridColumn } from './DataGrid';

export type SortState = { columnId: string; direction: 'asc' | 'desc' } | null;

type CellValue = string | number | null | undefined;

/** `row`'s property `key`, its own or a getter or field its class gives it, but none every object inherits from a
 *  root prototype (`constructor`, `toString`). */
function propertyOf(row: unknown, key: string): CellValue {
  if (row === null || typeof row !== 'object') return undefined;
  for (let o: object | null = row; o !== null; o = Object.getPrototypeOf(o) as object | null) {
    if (o !== row && Object.getPrototypeOf(o) === null) break;
    if (Object.hasOwn(o, key)) return Reflect.get(row, key) as CellValue;
  }
  return undefined;
}

/** How `col` reads a row's value: its `accessor`, else the row's property named by its id. */
export const valueOf = <Row,>(col: DataGridColumn<Row>): ((row: Row) => CellValue) =>
  col.accessor ?? ((row: Row) => propertyOf(row, col.id));

/** Nullish, NaN or an empty string: a missing value, which sorting cannot place and puts last either way. */
const unplaced = (v: CellValue): v is null | undefined | '' => v == null || v === '' || Number.isNaN(v);

const text = new Intl.Collator(undefined, { numeric: true });

/** Sign, a prefix, digits (grouped by commas or not), a fraction, and a suffix: one number in its formatting. */
const FORMATTED = /^([-\u2212]?)(\D*?)([-\u2212]?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d+)?(\D*)$/;

/** The number `s` writes, with the text around it, or null when `s` is not one number. */
function formattedNumber(s: string): { value: number; affix: string } | null {
  const m = FORMATTED.exec(s.trim());
  if (!m || (m[1] && m[3])) return null;
  const [, lead, prefix, sign, whole, fraction = '', suffix] = m;
  if (!whole && !fraction) return null;
  const magnitude = Number(`${whole!.replaceAll(',', '')}${fraction}`);
  return { value: lead || sign ? -magnitude : magnitude, affix: `${prefix}\u0000${suffix}` };
}

/** Two strings each holding one number in the same formatting compare by value; any others as the collator does. */
function compareText(a: string, b: string): number {
  const x = formattedNumber(a);
  const y = formattedNumber(b);
  if (x && y && x.affix === y.affix && x.value !== y.value) return x.value < y.value ? -1 : 1;
  return text.compare(a, b);
}

/** Numbers by value before text, and text as the reader's locale orders it, reading a number written in it as its value. */
function compareCells(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'number') return -1;
  if (typeof b === 'number') return 1;
  return compareText(a, b);
}

/** `sort` while it names a column of `columns` that sorts, else none: a column that leaves or stops sorting takes its
 *  sort with it. */
export function sortIn<Row>(sort: SortState, columns: readonly DataGridColumn<Row>[]): SortState {
  if (!sort) return null;
  const col = columns.find((c) => c.id === sort.columnId);
  return col && col.sortable !== false ? sort : null;
}

/** `rows` in `sort`'s order, a copy either way; input order with no sort, or none `sortIn` keeps. */
export function sortedRows<Row>(rows: readonly Row[], columns: readonly DataGridColumn<Row>[], sort: SortState): Row[] {
  const kept = sortIn(sort, columns);
  const col = kept && columns.find((c) => c.id === kept.columnId);
  if (!kept || !col) return [...rows];
  const get = valueOf(col);
  const dir = kept.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = get(a);
    const bv = get(b);
    if (unplaced(av) && unplaced(bv)) return 0;
    if (unplaced(av)) return 1;
    if (unplaced(bv)) return -1;
    return compareCells(av, bv) * dir;
  });
}

/** The sort after a click on `columnId`'s header: ascending, then descending, then none. */
export function nextSort(cur: SortState, columnId: string): SortState {
  if (!cur || cur.columnId !== columnId) return { columnId, direction: 'asc' };
  if (cur.direction === 'asc') return { columnId, direction: 'desc' };
  return null;
}
