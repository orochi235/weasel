import { defaultLocale, parseNumber } from '@weasel-js/quantity';
import type { DataGridColumn } from './DataGrid';

export type SortState = { columnId: string; direction: 'asc' | 'desc' } | null;

type CellValue = string | number | null | undefined;

/** `row`'s property `key`, its own or a getter or field its class gives it, but none every object inherits from a
 *  root prototype (`constructor`, `toString`). */
function propertyOf(row: unknown, key: string): CellValue {
  if (row === null || typeof row !== 'object') return undefined;
  for (let o: object | null = row; o !== null; o = Object.getPrototypeOf(o) as object | null) {
    if (o !== row && Object.getPrototypeOf(o) === null) break;
    if (Object.hasOwn(o, key)) {
      const value: unknown = Reflect.get(row, key);
      return value == null || typeof value === 'number' || typeof value === 'string' ? value : String(value);
    }
  }
  return undefined;
}

/** How `col` reads a row's value: its `accessor`, else the row's property named by its id. */
export const valueOf = <Row,>(col: DataGridColumn<Row>): ((row: Row) => CellValue) =>
  col.accessor ?? ((row: Row) => propertyOf(row, col.id));

/** Nullish, NaN or an empty string: a missing value, which sorting cannot place and puts last either way. */
const unplaced = (v: CellValue): v is null | undefined | '' => v == null || v === '' || Number.isNaN(v);

interface TextKey {
  prefix: string;
  number?: number;
  suffix: string;
  full: string;
}

const NUMBER_RUN = /^(?<prefix>[^\p{Decimal_Number}]*)(?<number>\p{Decimal_Number}(?:.*\p{Decimal_Number})?)(?<suffix>[^\p{Decimal_Number}]*)$/su;

function textKey(full: string, locale: string, decimal: string): TextKey {
  const plain = { prefix: full, suffix: '', full };
  const groups = NUMBER_RUN.exec(full.trim())?.groups;
  if (!groups) return plain;
  const { prefix = '', number = '', suffix = '' } = groups;
  const mark = prefix.endsWith(decimal) ? decimal : prefix.endsWith('.') ? '.' : '';
  const before = prefix.slice(0, prefix.length - mark.length);
  const sign = /(?<![\p{L}\p{N}])[+−-]$|^[+−-](?=[\p{Sc}]|[A-Z]{2}\p{Sc})/u.exec(before);
  const magnitude = /^[KMBT](?!\p{L})/u.exec(suffix)?.[0] ?? '';
  const signedPrefix = sign ? before.slice(0, sign.index) + before.slice(sign.index + 1) : before;

  const candidate = parseNumber((sign?.[0] ?? '') + mark + number + magnitude, undefined, locale);
  if (!Number.isNaN(candidate)) return { prefix: signedPrefix, number: candidate, suffix: suffix.slice(magnitude.length), full };

  const value = parseNumber((sign?.[0] ?? '') + number, undefined, locale);
  return Number.isNaN(value) ? plain : { prefix: signedPrefix + mark, number: value, suffix, full };
}

const compareNumber = (a: number, b: number): number => a < b ? -1 : a > b ? 1 : 0;

/** Each string contributes a prefix, optional number, and suffix independent of what it is compared with. */
function compareText(a: TextKey, b: TextKey, base: Intl.Collator, full: Intl.Collator): number {
  return base.compare(a.prefix, b.prefix)
    || compareNumber(a.number ?? -Infinity, b.number ?? -Infinity)
    || base.compare(a.suffix, b.suffix)
    || full.compare(a.full, b.full);
}

function compareCells(a: number | TextKey | null, b: number | TextKey | null, base: Intl.Collator, full: Intl.Collator): number {
  if (typeof a === 'number' && typeof b === 'number') return compareNumber(a, b);
  if (typeof a === 'number') return -1;
  if (typeof b === 'number') return 1;
  return a && b ? compareText(a, b, base, full) : 0;
}

/** `sort` while it names a column of `columns` that sorts, else none: a column that leaves or stops sorting takes its
 *  sort with it. */
export function sortIn<Row>(sort: SortState, columns: readonly DataGridColumn<Row>[]): SortState {
  if (!sort) return null;
  const col = columns.find((c) => c.id === sort.columnId);
  return col && col.sortable !== false ? sort : null;
}

/** `rows` in `sort`'s order, a copy either way; input order with no sort, or none `sortIn` keeps. */
export function sortedRows<Row>(rows: readonly Row[], columns: readonly DataGridColumn<Row>[], sort: SortState, locale = defaultLocale()): Row[] {
  const kept = sortIn(sort, columns);
  const col = kept && columns.find((c) => c.id === kept.columnId);
  if (!kept || !col) return [...rows];
  const get = valueOf(col);
  const dir = kept.direction === 'asc' ? 1 : -1;
  const base = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const full = new Intl.Collator(locale, { numeric: true });
  const decimal = new Intl.NumberFormat(locale).formatToParts(0.5).find((part) => part.type === 'decimal')?.value ?? '.';
  const keyed = rows.map((row) => {
    const value = get(row);
    return { row, key: unplaced(value) ? null : typeof value === 'string' ? textKey(value, locale, decimal) : value };
  });
  return keyed.sort((a, b) => {
    if (a.key === null) return b.key === null ? 0 : 1;
    if (b.key === null) return -1;
    return compareCells(a.key, b.key, base, full) * dir;
  }).map(({ row }) => row);
}

/** The sort after a click on `columnId`'s header: ascending, then descending, then none. */
export function nextSort(cur: SortState, columnId: string): SortState {
  if (!cur || cur.columnId !== columnId) return { columnId, direction: 'asc' };
  if (cur.direction === 'asc') return { columnId, direction: 'desc' };
  return null;
}

/** `sorted`, the rows `rows` holds in their sorted order, split by `groupOf` into groups in the order each group's first
 *  row comes in `rows`; one group keyed null without `groupOf`. */
export function groupedRows<Row>(sorted: readonly Row[], rows: readonly Row[], groupOf: ((row: Row) => string) | undefined): { key: string | null; rows: Row[] }[] {
  if (!groupOf) return [{ key: null, rows: [...sorted] }];
  const groups = new Map<string, Row[]>();
  for (const row of rows) if (!groups.has(groupOf(row))) groups.set(groupOf(row), []);
  for (const row of sorted) groups.get(groupOf(row))!.push(row);
  return [...groups].map(([key, of]) => ({ key, rows: of }));
}

/** Where in `rows` a drop lands at gap `gap` of `group`, counted along the group's shown rows, for a row that stays in
 *  its group: before the shown row at that gap, or past the group's last row in `rows` at its end. */
export function gapInRows<Row extends { id: string }>(rows: readonly Row[], group: { rows: readonly Row[] }, gap: number): number {
  const at = (row: Row) => rows.findIndex((r) => r.id === row.id);
  const before = group.rows[gap];
  return before ? at(before) : Math.max(-1, ...group.rows.map(at)) + 1;
}
