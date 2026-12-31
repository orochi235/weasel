import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { MenuEntry } from '@weasel-js/menu';
import { useRowHelp } from '../../Properties/rowParts/rowHelp';
import { buttonKeys } from '../../Properties/rowParts/ResetControl';
import { Unheld } from '../../Disabled/Disabled';
import { FieldScope, useFieldSemantics } from '../../Field/fieldSemantics';
import { describedBy } from '../../Disabled/HoldReason';
import { useMenuTrigger } from '../../Menu/useMenuTrigger';
import { Icon } from '../../Icon/Icon';
import { icon } from '../../../icons.gen';
import { NOTE_BREAK, partText, type NotePart, type NoteTarget, type RowNoteModel } from './rowNotes';
import s from './RowNote.module.css';

/** What a press on a name in a note does; `undefined` for a name that goes nowhere, which is then plain text. */
export type NoteGo = (to: NoteTarget) => (() => void) | undefined;

/** On a note, for the form to tell a press on it from one on the row's control. */
export const NOTE_ATTR = 'data-pref-note';

const press = (act: () => void) => (e: MouseEvent | KeyboardEvent): void => {
  e.preventDefault();
  e.stopPropagation();
  act();
};

/** A name that goes where it says. A span with a button's role and keys, as `ResetControl` is, so it can be cut short with
 *  the text around it. */
function NoteName({ name, go }: { name: string; go: () => void }) {
  const on = press(go);
  return (
    <span role="button" tabIndex={0} className={s.name} onClick={on} onKeyDown={buttonKeys(on)} onMouseDown={(e) => e.stopPropagation()}>
      {name}
    </span>
  );
}

/** The names there was no room for, in a menu. */
function MoreNames({ names, label }: { names: readonly { name: string; go: () => void }[]; label: string }) {
  const entries = (): MenuEntry[] => names.map(({ name, go }, i): MenuEntry => ({ kind: 'item', key: String(i), label: name, run: go }));
  const menu = useMenuTrigger();
  const open = (e: MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    menu.click(e, entries);
  };
  return (
    <>
      {menu.anchor}
      <span
        ref={menu.button as { current: HTMLSpanElement | null }}
        id={menu.id}
        role="button"
        tabIndex={0}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        className={s.name}
        onPointerDown={menu.press}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={open}
        onKeyDown={buttonKeys((e) => {
          e.preventDefault();
          e.stopPropagation();
          menu.show(entries(), 'keyboard');
        })}
      >
        {label}
      </span>
      {menu.portal}
    </>
  );
}

function drawPart(part: NotePart, key: number, go: NoteGo): ReactNode {
  if (part === NOTE_BREAK) return <span key={key} className={s.break}>{part}</span>;
  if (typeof part === 'string') return part;
  if ('more' in part) {
    const names = part.more.flatMap(({ name, to, value }) => {
      const act = go(to);
      return act ? [{ name: value === undefined ? name : `${value} in ${name}`, go: act }] : [];
    });
    return names.length > 0 ? <MoreNames key={key} names={names} label={partText(part)} /> : partText(part);
  }
  const act = go(part.to);
  return act ? <NoteName key={key} name={part.name} go={act} /> : part.name;
}

/** Props for {@link RowNote}. */
export interface RowNoteProps {
  note: RowNoteModel;
  /** The element's `id`, for a control to be described by. */
  id?: string;
  go: NoteGo;
}

/**
 * What a row of a form bound to a scope or a layer says of its value: where it comes from, what lies behind it, what hides
 * or locks it, and what those below hold. It sits after the control, cut short where the row has no room for it, its whole text then in a
 * tooltip. A held form keeps its names live, as it keeps a tab.
 */
export function RowNote({ note, id, go }: RowNoteProps) {
  const [isCut, setCut] = useState(false);
  const el = useRef<HTMLSpanElement | null>(null);
  const { parts, text, reason, lock } = note;
  const line: readonly NotePart[] = lock !== undefined
    ? ['locked by ', lock, ...(text === '' ? [] : [NOTE_BREAK, ...parts])]
    : [...parts, ...(reason === undefined ? [] : [...(text === '' ? [] : [NOTE_BREAK]), reason])];
  const whole = noteText(note);
  const measure = (): void => setCut(el.current !== null && el.current.scrollWidth > el.current.clientWidth);
  return (
    <Unheld>
      <span ref={el} id={id} className={s.note} {...{ [NOTE_ATTR]: '' }} title={isCut ? whole : undefined} onPointerEnter={measure}
        // A name focused past the cut scrolls into view, and the note goes back to its start after.
        onBlur={() => { if (el.current) el.current.scrollLeft = 0; }}>
        {lock !== undefined && <Icon name={icon('lock')} size={12} className={s.lock} />}
        {line.map((part, i) => drawPart(part, i, go))}
      </span>
    </Unheld>
  );
}

/** The whole of a note, its reason with it: a lock's first, since it says why the rest does not matter. */
export const noteText = ({ reason, text, lock }: RowNoteModel): string => (lock === undefined ? [text, reason] : [reason, text]).filter(Boolean).join(NOTE_BREAK);

/** `children`, a control with no labeled row around it, described by `text`: a bar's cell, a heading's control, a block
 *  leaf. The first control in the nearest ancestor `within` selects takes it, whoever draws that control. */
export function Described({ text, within, children }: { text: string; within: string; children: ReactNode }) {
  const id = useId();
  const cue = useRef<HTMLSpanElement | null>(null);
  useRowHelp(cue, within, id);
  const outer = useFieldSemantics();
  const field = { ...outer, describedBy: describedBy(outer?.describedBy, text === '' ? undefined : id) };
  return (
    <>
      <FieldScope value={field}>{children}</FieldScope>
      <span hidden><span id={id} ref={cue}>{text}</span></span>
    </>
  );
}
