import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  menuNumberDisplay, type MenuController, type MenuNumberEntry, type MenuTextEntry,
} from '@weasel-js/menu';
import { unitSymbol } from '@weasel-js/quantity';
import { editEnd, imeKey, type EditEnd } from '@weasel-js/ui-input';
import { Input } from '../Input';
import { QuantityText } from '../QuantityText';
import { UnitField } from '../NumberField/UnitField';
import { useMenuDraft } from './menuParts';
import s from './Menu.module.css';

/** The id of the field inside number or text row `rowId`, which the panel focuses on Enter. */
export const menuFieldId = (rowId: string) => `${rowId}-field`;

/** A number row's field and unit, which an infinity goes without, edited in place: what it shows is the controller's, so it holds what was set
 *  while the menu stays open. */
export function MenuNumberValue({ entry: e, rowId, controller: c }: {
  entry: MenuNumberEntry; rowId: string; controller: MenuController;
}) {
  const value = useSyncExternalStore(c.subscribe, () => c.numberValue(e), () => c.numberValue(e));
  const unit = e.suffix === undefined ? undefined : unitSymbol(e.suffix);
  // What is typed and not yet committed settles as blur would settle it if the menu closes or the row goes first.
  const settle = useRef<(() => void) | null>(null);
  useMenuDraft(() => settle.current?.());
  return (
    <span className={s.value}>
      <UnitField
        id={menuFieldId(rowId)}
        aria-label={e.label}
        value={value ?? Number.NaN}
        onChange={(v) => c.setNumber(e, v)}
        onClear={e.clear && (() => { c.clearNumber(e); })}
        settleRef={settle}
        minValue={e.min}
        maxValue={e.max}
        endless={e.endless}
        step={e.step}
        accepts={e.accepts}
        display={menuNumberDisplay(e)}
        disabled={e.disabled}
        ghost
        width="fit"
      />
      {unit !== undefined && (value === undefined || Number.isFinite(value)) && (
        <span className={unit.attaches ? s.unitAttached : s.unit}><QuantityText unit={unit.text} /></span>
      )}
    </span>
  );
}

/** A text row's field, edited in place: what is typed is written on Enter or blur, and Escape puts back what the
 *  controller holds. The panel takes focus back on either key. */
export function MenuTextValue({ entry: e, rowId, controller: c }: {
  entry: MenuTextEntry; rowId: string; controller: MenuController;
}) {
  const held = useSyncExternalStore(c.subscribe, () => c.textValue(e), () => c.textValue(e)) ?? '';
  const [draft, setDraftState] = useState<string | null>(null);
  // Escape and Enter hand focus to the panel inside the same keydown, and the blur that follows must see the edit
  // they just made, not this render's.
  const latest = useRef<string | null>(null);
  const setDraft = (next: string | null) => { latest.current = next; setDraftState(next); };
  // A row disabled mid-edit ends the edit with no write, as a number row's field drops its draft when it comes to
  // refuse input: the disabled field shows what the document holds, and neither a later blur nor the menu closing
  // writes what was typed. No blur marks it, so the draft goes on the redraw itself.
  const [wasDisabled, setWasDisabled] = useState(e.disabled === true);
  if (wasDisabled !== (e.disabled === true)) {
    setWasDisabled(e.disabled === true);
    if (e.disabled) setDraftState(null);
  }
  useLayoutEffect(() => { if (e.disabled) latest.current = null; }, [e.disabled]);
  useMenuDraft(() => {
    if (latest.current !== null) c.setText(e, latest.current);
    latest.current = null;
  });
  const end = (how: EditEnd | null) => {
    if (how === 'commit' && latest.current !== null) c.setText(e, latest.current);
    if (how) setDraft(null);
  };
  return (
    <span className={s.value}>
      <Input
        id={menuFieldId(rowId)}
        aria-label={e.label}
        className={s.text}
        value={draft ?? held}
        maxLength={e.maxLength}
        onChange={setDraft}
        onBlur={() => end(editEnd('blur'))}
        onKeyDown={(ev) => {
          if (!imeKey(ev.nativeEvent)) {
            if (ev.key === 'Enter') ev.preventDefault();
            end(editEnd({ key: ev.key, shift: ev.shiftKey }));
          }
          ev.continuePropagation();
        }}
        disabled={e.disabled}
      />
    </span>
  );
}
