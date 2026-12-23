/** A serialized value as a reader expects to see it: tagged values named, containers folding, cuts and cycles marked. */
import { useState, type ReactElement, type ReactNode } from 'react';
import { unescapeKey, type SerializedValue } from '../protocol';
import { Disclosure } from '@weasel-js/ui/components/Disclosure';
import s from './ValueView.module.css';

type Obj = { [key: string]: SerializedValue };

const isObj = (v: SerializedValue): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const tagOf = (v: SerializedValue): string | null => (isObj(v) && typeof v.$type === 'string' ? v.$type : null);

/** A container's child: `id` tells it from its siblings, `name` is what its row shows. */
type Row = [id: string, name: string, value: SerializedValue];

/** The row that stands for entries cut past the item limit; its id is the serializer's own key, which no real key escapes to. */
const moreRow = (count: SerializedValue): Row => ['$more', '…', { $type: 'more', count }];

/** A row per symbol key, named by its symbol; ids as {@link moreRow}'s, since two symbols can read the same. */
const symbolRows = (pairs: SerializedValue): Row[] => (Array.isArray(pairs) ? pairs : []).map((pair, i) => {
  const [key, value] = Array.isArray(pair) ? pair : [undefined, pair];
  return [`$symbols:${i}`, isObj(key) ? String(key.value) : '…', value];
});

/** An array's rows, a `more` tag at its end named `…` rather than by index. */
const listed = (items: readonly SerializedValue[]): Row[] =>
  items.map((x, i) => [String(i), tagOf(x) === 'more' ? '…' : String(i), x]);

/** The children a container lists, or null for a value shown on one line. */
function entriesOf(v: SerializedValue): Row[] | null {
  if (Array.isArray(v)) return listed(v);
  if (!isObj(v)) return null;
  const tag = tagOf(v);
  if (tag === 'Map' || tag === 'Set') return listed(Array.isArray(v.entries) ? v.entries : []);
  if (tag !== null) return null;
  const rows: Row[] = [];
  for (const [key, value] of Object.entries(v)) {
    const name = unescapeKey(key);
    if (name !== null) rows.push([key, name, value]);
  }
  rows.push(...symbolRows(v.$symbols));
  if (v.$more !== undefined) rows.push(moreRow(v.$more));
  return rows;
}

/** What a container is called on its own row: `Array(3)`, `Map(2)`, `Path {…}`. */
function summaryOf(v: SerializedValue): string {
  if (Array.isArray(v)) {
    const last = v.at(-1);
    if (last === undefined || !isObj(last) || tagOf(last) !== 'more') return `Array(${v.length})`;
    return last.count === undefined ? `Array(${v.length - 1}+)` : `Array(${v.length - 1 + Number(last.count)})`;
  }
  if (!isObj(v)) return '';
  if (v.$type === 'Map' || v.$type === 'Set') return `${v.$type}(${String(v.size)})`;
  const name = typeof v.$class === 'string' ? v.$class : '';
  return (entriesOf(v)?.length ?? 0) === 0 ? `${name}{}` : `${name ? `${name} ` : ''}{…}`;
}

/** A tagged value on one line, or null for a tag that is a container. */
function taggedScalar(v: Obj, tag: string): ReactNode {
  switch (tag) {
    case 'number': return <span className={s.number}>{String(v.value)}</span>;
    case 'bigint': return <span className={s.number}>{String(v.value)}n</span>;
    case 'symbol': return <span className={s.keyword}>{String(v.value)}</span>;
    case 'function': return <span className={s.fn}>ƒ {String(v.name)}</span>;
    case 'cycle': return <span className={s.muted}>[cycle]</span>;
    case 'threw': return <span className={s.muted}>[threw: {String(v.value)}]</span>;
    case 'depth': return <span className={s.muted}>…</span>;
    case 'cut': return <span className={s.muted}>[cut for size]</span>;
    case 'more': return <span className={s.muted}>{v.count === undefined ? '… more' : `… ${String(v.count)} more`}</span>;
    case 'Date': return <span className={s.tag}>Date {String(v.value)}</span>;
    case 'Map':
    case 'Set': return null;
    default: return <span className={s.tag}>{tag}({String(v.length)})</span>;
  }
}

function Scalar({ value }: { value: SerializedValue }): ReactElement {
  if (value === undefined) return <span className={s.muted}>undefined</span>;
  if (value === null) return <span className={s.keyword}>null</span>;
  if (typeof value === 'number') return <span className={s.number}>{value}</span>;
  if (typeof value === 'boolean') return <span className={s.keyword}>{String(value)}</span>;
  if (typeof value === 'string') return <span className={s.string}>{JSON.stringify(value)}</span>;
  const tag = tagOf(value);
  const shown = tag !== null && isObj(value) ? taggedScalar(value, tag) : null;
  return <>{shown ?? <span className={s.muted}>{summaryOf(value)}</span>}</>;
}

function Entry({ name, value, depth }: { name: ReactNode; value: SerializedValue; depth: number }): ReactElement {
  const entries = entriesOf(value);
  const [open, setOpen] = useState(depth < 2);
  if (!entries || entries.length === 0) {
    return (
      <div className={s.row}>
        <span className={s.key}>{name}</span>
        <Scalar value={value} />
      </div>
    );
  }
  return (
    <div>
      <div className={s.row}>
        <Disclosure open={open} onOpenChange={setOpen} label={`${String(name)} ${summaryOf(value)}`} size={11} />
        <span className={s.key}>{name}</span>
        <span className={s.muted}>{summaryOf(value)}</span>
      </div>
      {open && (
        <div className={s.children}>
          {entries.map(([id, k, v]) => <Entry key={id} name={k} value={v} depth={depth + 1} />)}
        </div>
      )}
    </div>
  );
}

export interface ValueViewProps {
  value: SerializedValue;
  /** Names the value for a screen reader. */
  label: string;
}

/** `value` as nested rows, its containers folding; the top level lists its entries directly under a type summary when applicable. */
export function ValueView({ value, label }: ValueViewProps): ReactElement {
  const entries = entriesOf(value);
  const named = Array.isArray(value) || tagOf(value) !== null || (isObj(value) && typeof value.$class === 'string');
  return (
    <div className={s.value} role="group" aria-label={label}>
      {entries && entries.length > 0
        ? <>
          {named && <div className={s.muted}>{summaryOf(value)}</div>}
          {entries.map(([id, k, v]) => <Entry key={id} name={k} value={v} depth={1} />)}
        </>
        : <Scalar value={value} />}
    </div>
  );
}
