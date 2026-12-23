import { useState, type ReactNode } from 'react';
import { prefValueOrDefault, type PrefMap } from '@weasel-js/prefs';
import { Input } from '../Input';
import { ListEditor } from '../ListEditor';
import { editMapRows, mapRecordOf, retypedRow, startMapRows, syncMapRows, type MapRow } from './mapRows';
import s from './MapEditor.module.css';

const NONE: Readonly<Record<string, unknown>> = {};

/** Props for {@link MapEditor}. */
export interface MapEditorProps {
  pref: PrefMap;
  value: unknown;
  /** Every edit, add and removal, with the whole record. */
  onChange: (next: Record<string, unknown>) => void;
  /** Draws one entry's value as the map's `item` leaf, named `name` for assistive tech. */
  renderValue: (value: unknown, set: (next: unknown) => void, name: string, key: string) => ReactNode;
  /** The map takes no input: no key is typed, and no entry is added or removed. `renderValue` disables what it draws. */
  disabled?: boolean;
  /** The map is shown, not edited: no key is typed, and no entry is added or removed. `renderValue` draws its
   *  entries read-only. */
  readOnly?: boolean;
}

/**
 * A `map` leaf's entries: a key field and the item's control per entry, a remove button beside each, and an add
 * button under them. An entry being typed keeps its row while its key is empty, starts with `$`, or repeats
 * another, though the record written holds none of them. An owner that renders on with the record it had refuses the
 * edit, and its entries come back.
 */
export function MapEditor({ pref, value, onChange, renderValue, disabled, readOnly }: MapEditorProps) {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : NONE;
  const [state, setState] = useState(() => startMapRows(record));
  const now = syncMapRows(state, record);
  if (now !== state) setState(now);
  const { item } = pref;
  const label = item.name || pref.name;
  return (
    <ListEditor<MapRow>
      aria-label={label}
      disabled={disabled}
      readOnly={readOnly}
      value={now.rows}
      onChange={(next) => {
        setState(editMapRows(now, next));
        onChange(mapRecordOf(next));
      }}
      newEntry={() => ({ key: '', value: item.default })}
      renderEntry={(row, set, name) => (
        <div className={s.entry}>
          <Input aria-label={`${name} key`} className={s.key} placeholder="Key" value={row.key} disabled={disabled} readOnly={readOnly} onChange={(next) => set(retypedRow(row, next))} />
          <div className={s.value}>
            {renderValue(prefValueOrDefault(item, row.value), (next) => set({ ...row, value: next }), row.key === '' ? name : `${label} ${row.key}`, row.key)}
          </div>
        </div>
      )}
    />
  );
}
