import { useState, type ReactNode } from 'react';
import { prefValueOrDefault, type PrefMap } from '@weasel-js/prefs';
import { Input } from '../../Input';
import { ListEditor } from '../../ListEditor';
import { EditHolder } from '../../../editTarget';
import { editMapRows, mapRecordOf, retypedRow, startMapRows, syncMapRows, type MapRow } from './mapRows';
import s from './MapEditor.module.css';

const NONE: Readonly<Record<string, unknown>> = {};

/** Props for {@link MapEditor}. */
export interface MapEditorProps {
  pref: PrefMap;
  value: unknown;
  /** Every edit, add and removal, with the whole record. */
  onChange: (next: Record<string, unknown>) => void;
  /** A live preview of an edit not yet committed, with the whole record, as `onChange` would write it. */
  onDraft?: (next: Record<string, unknown>) => void;
  /** Draws one entry's value as the map's `item` leaf, named `name` for assistive tech. `draft` previews a value for
   *  it through `onDraft`; an entry held back from the record, and every entry with no `onDraft`, has none. */
  renderValue: (value: unknown, set: (next: unknown) => void, name: string, key: string, draft?: (next: unknown) => void) => ReactNode;
  /** Whether the entry `key`, holding `value`, takes no new key. It can still be removed, and `renderValue` disables
   *  its value. */
  entryDisabled?: (key: string, value: unknown) => boolean;
  /** The map takes no input: no key is typed, and no entry is added or removed. `renderValue` disables what it draws. */
  disabled?: boolean;
  /** The map is shown, not edited: no key is typed, and no entry is added or removed. `renderValue` draws its
   *  entries read-only. */
  readOnly?: boolean;
}

/**
 * A `map` leaf's entries: a key field and the item's control per entry, a remove button beside each, and an add
 * button under them. An entry being typed keeps its row while its key is empty, starts with `$`, or repeats
 * another's, though the record written holds none of them: an entry already stored under a key keeps it, wherever
 * the row typing it sits, and the row is stored once its key is its own. An owner that renders on with the record it
 * had refuses the edit, and its entries come back.
 */
export function MapEditor({ pref, value, onChange, onDraft, renderValue, entryDisabled, disabled, readOnly }: MapEditorProps) {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : NONE;
  const [state, setState] = useState<ReturnType<typeof startMapRows> | null>(() => startMapRows(record));
  const now = state === null ? startMapRows(record) : syncMapRows(state, record);
  if (now !== state) setState(now);
  const { item } = pref;
  const label = item.name || pref.name;
  return (
    // The rows of another record altogether: one half typed is not its own.
    <EditHolder settle={() => setState(null)}>
      <ListEditor<MapRow>
        aria-label={label}
        disabled={disabled}
        readOnly={readOnly}
        value={now.rows}
        onChange={(next) => {
          const edited = editMapRows(now, next);
          setState(edited);
          onChange(mapRecordOf(edited.rows));
        }}
        newEntry={() => ({ key: '', value: item.default, held: true })}
        renderEntry={(row, _set, name, _i, edit) => {
          const shown = prefValueOrDefault(item, row.value);
          const valueEdit = (next: unknown) => (rows: readonly MapRow[], at: number): MapRow => ({ ...rows[at]!, value: next });
          // A draft is the record a commit of the value would write, from the same rows.
          const draft = onDraft && !row.held
            ? (next: unknown) => edit(valueEdit(next), (rows) => onDraft(mapRecordOf(rows)))
            : undefined;
          return (
            <div className={s.entry}>
              <Input aria-label={`${name} key`} className={s.key} placeholder="Key" value={row.key}
                disabled={disabled === true || entryDisabled?.(row.key, shown) === true} readOnly={readOnly}
                onChange={(next) => edit((rows, at) => retypedRow(rows, at, next))} />
              <div className={s.value}>
                {renderValue(shown, (next) => edit(valueEdit(next)), row.key === '' ? name : `${label} ${row.key}`, row.key, draft)}
              </div>
            </div>
          );
        }}
      />
    </EditHolder>
  );
}
