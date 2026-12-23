import type { MenuController, MenuEntry, MenuTextEntry } from '@weasel-js/menu';
import { isApplePlatform, modHeld, textOwnsChord } from '@weasel-js/gestures';
import { editEnd } from '@weasel-js/ui-input';
import { getOwn } from '@weasel-js/registry';
import { clusterStops, wordSpans } from './segments';
import { typedLine, type CaretPlace } from './typedLine';
import type { TextLine } from './textWidth';

/** A text row being typed into in a HUD menu: which row, what has been typed so far, and the caret and the other
 *  end of the selection, as code-point offsets into `draft`. `anchor` equals `caret` when nothing is selected.
 *  `preedit` is an input method's text still being composed, shown in place of the selection; absent with none.
 *  `kill` is the text Apple's Ctrl+K last cut, which Ctrl+Y enters again. `onNext` draws the caret before the
 *  character after it rather than after the one before it, where the direction changes at the caret and an arrow or
 *  a click put it on that side ({@link CaretPlace}). */
export interface HudTextEdit {
  entry: MenuTextEntry;
  draft: string;
  caret: number;
  anchor: number;
  onNext?: true;
  anchorOnNext?: true;
  preedit?: string;
  compositionRange?: [number, number];
  kill?: string;
}

/** What the modifiers a key arrives with ask for: `shift` extends the selection, `mod` (Cmd on Apple, Ctrl elsewhere)
 *  selects all on `a` and holds any other character, `line` takes an arrow, Backspace or Delete to the end of the
 *  line, `word` takes them by a word, and `ctrl` reads the letter as Apple's Ctrl text-editing keys
 *  ({@link CTRL_EDITS}). */
export interface EditMods { shift?: boolean; mod?: boolean; line?: boolean; word?: boolean; ctrl?: boolean }

/** The modifiers held for a key, read as the platform's text fields read them: on Apple, Cmd works by the line,
 *  Option by the word, and Ctrl by the Emacs-style keys; elsewhere Ctrl works by the word, and Ctrl with Alt is
 *  AltGr, typing a character. */
export function editMods(
  evt: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }, apple = isApplePlatform(),
): EditMods {
  const shift = evt.shiftKey;
  const mod = modHeld(evt, apple);
  if (apple) return { shift, mod, line: mod, word: evt.altKey, ctrl: textOwnsChord(evt, true) };
  if (evt.ctrlKey && evt.altKey) return { shift };
  return { shift, mod, word: evt.ctrlKey };
}

const WORD = /[\p{L}\p{N}\p{M}_]/u;
/** The start of the word before `from` (dir -1) or the end of the word after it (dir 1), skipping what lies between.
 *  Words are the platform's word segments; without a segmenter, runs of letters, digits, and marks, widened to the
 *  cluster boundary past them, so a cluster mixing word and other code points is never split. */
export function wordStop(chars: readonly string[], from: number, dir: -1 | 1): number {
  const spans = wordSpans(chars);
  if (spans) {
    if (dir < 0) {
      for (let k = spans.length - 1; k >= 0; k--) if (spans[k]![0] < from) return spans[k]![0];
      return 0;
    }
    for (const [, end] of spans) if (end > from) return end;
    return chars.length;
  }
  const at = (i: number) => WORD.test(chars[dir < 0 ? i - 1 : i] ?? '');
  const inside = (i: number) => (dir < 0 ? i > 0 : i < chars.length);
  let i = from;
  while (inside(i) && !at(i)) i += dir;
  while (inside(i) && at(i)) i += dir;
  const stops = clusterStops(chars.join(''));
  if (dir < 0) {
    for (let k = stops.length - 1; k >= 0; k--) if (stops[k]! <= i) return stops[k]!;
    return 0;
  }
  for (const stop of stops) if (stop >= i) return stop;
  return chars.length;
}

/** The cluster boundary one cluster before `from` (dir -1) or after it (dir 1), clamped to the draft. */
function clusterStep(draft: string, from: number, dir: -1 | 1): number {
  const stops = clusterStops(draft);
  if (dir < 0) {
    for (let i = stops.length - 1; i >= 0; i--) if (stops[i]! < from) return stops[i]!;
    return 0;
  }
  for (const stop of stops) if (stop > from) return stop;
  return stops[stops.length - 1]!;
}

/** An edit of `entry` holding `draft`, with the caret at its end, and `kill` for Ctrl+Y to enter. */
export function startEdit(entry: MenuTextEntry, draft: string, kill?: string): HudTextEdit {
  const n = Array.from(draft).length;
  return { entry, draft, caret: n, anchor: n, ...(kill === undefined ? {} : { kill }) };
}

/** The selection's two ends, in order. */
export function selectionOf(edit: HudTextEdit): [number, number] {
  return edit.caret < edit.anchor ? [edit.caret, edit.anchor] : [edit.anchor, edit.caret];
}

/** `edit` with `[from, to)` replaced by `text` and the caret after it, past the end of the cluster it lands in
 *  when the edit joins what is either side of it into one, as a base letter typed before a lone mark does. */
function splice(edit: HudTextEdit, from: number, to: number, text: string): HudTextEdit {
  const chars = Array.from(edit.draft);
  const draft = [...chars.slice(0, from), text, ...chars.slice(to)].join('');
  const after = from + Array.from(text).length;
  const caret = clusterStops(draft).find((stop) => stop >= after) ?? after;
  const { preedit: _, onNext: __, anchorOnNext: ___, compositionRange: ____, ...rest } = edit;
  return { ...rest, draft, caret, anchor: caret };
}

/** `edit` composing `text`, or with no composition when `text` is empty. */
export function composeEdit(edit: HudTextEdit, text: string): HudTextEdit {
  const { preedit: _, compositionRange, ...rest } = edit;
  return text ? { ...rest, preedit: text, compositionRange: compositionRange ?? selectionOf(edit) } : rest;
}

/** `edit` with `text` in place of the selection and any composition, as a finished composition enters it. */
export function insertText(edit: HudTextEdit, text: string): HudTextEdit {
  const [from, to] = edit.compositionRange ?? selectionOf(edit);
  return splice(edit, from, to, text);
}

/** What `edit` shows: its preedit, if any, typed in place of the selection with the caret after it, and the span the
 *  preedit covers. The span is the preedit's own, even where it joins a mark after it into one cluster. */
export function shownEdit(edit: HudTextEdit): { edit: HudTextEdit; preedit?: [number, number] } {
  if (!edit.preedit) return { edit };
  const [from, to] = edit.compositionRange ?? selectionOf(edit);
  const chars = Array.from(edit.draft);
  const end = from + Array.from(edit.preedit).length;
  const { preedit: _, onNext: __, anchorOnNext: ___, compositionRange: ____, ...rest } = edit;
  const draft = [...chars.slice(0, from), edit.preedit, ...chars.slice(to)].join('');
  return { edit: { ...rest, draft, caret: end, anchor: end }, preedit: [from, end] };
}

/** The offset in `edit`'s draft of `at`, an offset in what it shows ({@link shownEdit}): one past its composition
 *  moves back by the composition's length, and one inside it is where the composition stands. */
export function draftOffset(edit: HudTextEdit, at: number): number {
  const { preedit } = shownEdit(edit);
  if (!preedit || at <= preedit[0]) return at;
  const [from, to] = edit.compositionRange ?? selectionOf(edit);
  return at >= preedit[1] ? at - (preedit[1] - preedit[0]) + (to - from) : from;
}

/** `edit` with the caret at `to`, dragging the selection's far end along unless `extend`. */
function moveTo(edit: HudTextEdit, to: CaretPlace, extend: boolean): HudTextEdit {
  const n = Array.from(edit.draft).length;
  const caret = Math.max(0, Math.min(n, to.at));
  const { onNext: _, anchorOnNext, ...rest } = edit;
  const onNext = to.onNext && caret === to.at ? true : undefined;
  const anchorSide = extend ? anchorOnNext : onNext;
  return {
    ...rest, caret, anchor: extend ? edit.anchor : caret,
    ...(onNext ? { onNext } : {}), ...(anchorSide ? { anchorOnNext: anchorSide } : {}),
  };
}

/** `draft` set left to right in reading order, one unit a code point: how it lays out with no bidi engine. */
function readingOrder(draft: string): TextLine {
  const n = Array.from(draft).length;
  return { width: n, rtl: false, cells: Array.from({ length: n }, (_, x) => ({ x, width: 1, rtl: false })) };
}

/**
 * Where an arrow, Home or End puts the caret, or undefined for any other key, with `draft` laid out as `laid`. The
 * arrows move as macOS's do: one cluster on screen, so in right-to-left text ArrowLeft moves on through the text,
 * crossing the cluster drawn beside the caret; with Shift the caret moves and the anchor stays, and without it a
 * selection collapses first to whichever end is drawn further that way. A word step (Option, or Ctrl off Apple) and
 * a line step (Cmd, or Apple's Ctrl) go by the paragraph's direction: ArrowLeft goes back through a left-to-right
 * paragraph and on through a right-to-left one, to the word's edge or the line's end drawn at that side. Home and
 * End go to the text's logical start and end.
 */
function moveFor(edit: HudTextEdit, key: string, mods: EditMods, laid: TextLine): CaretPlace | undefined {
  const n = Array.from(edit.draft).length;
  if (key === 'Home') return { at: 0 };
  if (key === 'End') return { at: n };
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return undefined;
  const dir = key === 'ArrowLeft' ? -1 : 1;
  const line = typedLine(edit.draft, 0, laid);
  const on = (dir > 0) !== line.rtl ? 1 : -1;
  const [from, to] = selectionOf(edit);
  if (mods.line) return { at: on > 0 ? n : 0 };
  if (mods.word) return { at: wordStop(Array.from(edit.draft), mods.shift ? edit.caret : on < 0 ? from : to, on) };
  const caret: CaretPlace = edit.onNext ? { at: edit.caret, onNext: true } : { at: edit.caret };
  if (mods.shift || from === to) return line.step(clusterStops(edit.draft), caret, dir);
  const further = (line.xAt(caret.at, caret.onNext) - line.xAt(edit.anchor, edit.anchorOnNext)) * dir >= 0;
  return further ? caret : { at: edit.anchor, ...(edit.anchorOnNext ? { onNext: edit.anchorOnNext } : {}) };
}

/** The key each of Apple's Ctrl text-editing letters stands for in a one-line field: Ctrl+A and Ctrl+E go to the
 *  line's ends, as Ctrl+P and Ctrl+N do with only one line, and Ctrl+H and Ctrl+D delete a character. Ctrl+B and
 *  Ctrl+F, which move a character back and on through the text rather than across the screen, and Ctrl+K, Ctrl+Y
 *  and Ctrl+T are {@link ctrlEdit}'s own. Ctrl+O, Ctrl+V and Ctrl+L open a line, page down and center, none of which
 *  a one-line field has. */
export const CTRL_EDITS: Readonly<Record<string, string>> = {
  a: 'Home', e: 'End', p: 'Home', n: 'End', h: 'Backspace', d: 'Delete',
};

/** The keys besides letters that Apple's Ctrl leaves working in a one-line field. */
const CTRL_PLAIN = new Set(['ArrowLeft', 'ArrowRight', 'Backspace', 'Delete', 'Home', 'End']);

/** `edit` after Apple's Ctrl with `letter`: Ctrl+B and Ctrl+F move a cluster back or on through the text, Ctrl+K
 *  cuts the selection or the rest of the line into `kill`, Ctrl+Y enters `kill` in place of the selection, and Ctrl+T
 *  swaps the clusters either side of the caret. Any letter it does not take is held. */
function ctrlEdit(edit: HudTextEdit, letter: string, shift: boolean, laid: TextLine): HudTextEdit {
  const [from, to] = selectionOf(edit);
  if (letter === 'b' || letter === 'f') {
    const dir = letter === 'b' ? -1 : 1;
    const at = !shift && from !== to ? (dir < 0 ? from : to) : clusterStep(edit.draft, edit.caret, dir);
    return moveTo(edit, { at }, shift);
  }
  if (letter === 'k') {
    const end = from !== to ? to : Array.from(edit.draft).length;
    if (end === from) return edit;
    return { ...splice(edit, from, end, ''), kill: Array.from(edit.draft).slice(from, end).join('') };
  }
  if (letter === 'y') return edit.kill ? splice(edit, from, to, edit.kill) : edit;
  if (letter === 't') return from === to ? transpose(edit) : edit;
  const key = getOwn(CTRL_EDITS, letter);
  return key ? editKey(edit, key, { shift }, laid).edit ?? edit : edit;
}

/** `edit` with the clusters before and after the caret swapped and the caret past both, as Cocoa's Ctrl+T does;
 *  at the end of the line, the last two. Unchanged at the start or with fewer than two clusters. */
function transpose(edit: HudTextEdit): HudTextEdit {
  const stops = clusterStops(edit.draft);
  let at = stops.indexOf(edit.caret);
  if (at === stops.length - 1) at--;
  if (at < 1) return edit;
  const chars = Array.from(edit.draft);
  const [a, b, c] = [stops[at - 1]!, stops[at]!, stops[at + 1]!];
  const swapped = [...chars.slice(b, c), ...chars.slice(a, b)].join('');
  return splice(edit, a, c, swapped);
}

/** What one key does to an edit: the edit it leaves, null once Enter or Escape ends it, and on Enter the text to
 *  write. A character replaces the selection, Backspace and Delete take it or the character (or the word, or the
 *  rest of the line) before or after the caret in the text, and the arrows, Home and End move the caret, the arrows
 *  across `laid`, the draft as it is drawn ({@link moveFor}; by default, left to right in reading order). A character
 *  here is a grapheme cluster: a letter with its marks, or a whole emoji sequence. Any other key is held and
 *  ignored. */
export function editKey(
  edit: HudTextEdit, key: string, held: EditMods = {}, laid: TextLine = readingOrder(edit.draft),
): { edit: HudTextEdit | null; commit?: string } {
  const ends = editEnd({ key, shift: held.shift === true });
  if (ends) return ends === 'commit' ? { edit: null, commit: edit.draft } : { edit: null };
  if (edit.preedit) return { edit };
  if (held.ctrl && /^[a-z]$/i.test(key)) return { edit: ctrlEdit(edit, key.toLowerCase(), held.shift === true, laid) };
  if (held.ctrl && !CTRL_PLAIN.has(key)) return { edit };
  // Cocoa reads Ctrl+Left and Ctrl+Right as the line's ends, and Ctrl with Backspace, Delete, Home or End as the key.
  const mods = held.ctrl ? { shift: held.shift === true, line: key === 'ArrowLeft' || key === 'ArrowRight' } : held;
  const to = moveFor(edit, key, mods, laid);
  if (to !== undefined) return { edit: moveTo(edit, to, mods.shift === true) };
  const [from, end] = selectionOf(edit);
  if ((key === 'Backspace' || key === 'Delete') && from !== end) return { edit: splice(edit, from, end, '') };
  const chars = Array.from(edit.draft);
  if (key === 'Backspace') {
    const start = mods.line ? 0 : mods.word ? wordStop(chars, from, -1) : clusterStep(edit.draft, from, -1);
    return { edit: splice(edit, start, from, '') };
  }
  if (key === 'Delete') {
    return { edit: splice(edit, from, mods.line ? chars.length : mods.word ? wordStop(chars, from, 1) : clusterStep(edit.draft, from, 1), '') };
  }
  if (mods.mod) {
    const { anchorOnNext: _, ...rest } = edit;
    return { edit: key.toLowerCase() === 'a' ? moveTo({ ...rest, anchor: 0 }, { at: chars.length }, true) : edit };
  }
  if (key !== '' && clusterStops(key).length === 2) return { edit: splice(edit, from, end, key) };
  return { edit };
}

const CLIPBOARD_KEYS = new Set(['c', 'x', 'v']);

/** The text row a HUD menu is typing into, kept by the widget since it has no field: what is typed, written through
 *  `c` on Enter. `changed` hears every change to what is drawn. `lineOf` lays a draft out as the row draws it, which
 *  the arrows move across; without it, left to right in reading order. */
export function createTextEditor(
  c: Pick<MenuController, 'textValue' | 'setText'>, changed: () => void, lineOf?: (draft: string) => TextLine,
) {
  let edit: HudTextEdit | null = null;
  // Shared by every row of the menu, so Ctrl+Y in one enters what Ctrl+K cut from another.
  let kill: string | undefined;
  const end = (commit?: string) => {
    const was = edit;
    edit = null;
    // The edit is over even when the row's setter throws, so what is drawn has changed either way.
    try { if (was && commit !== undefined) c.setText(was.entry, commit); } finally { changed(); }
  };
  const selectedText = () => {
    if (!edit) return '';
    const [from, to] = selectionOf(edit);
    return Array.from(edit.draft).slice(from, to).join('');
  };
  return {
    current: () => edit,
    /** Start typing into `e` when it is a text row that is not disabled, and not the row already typed into. */
    start(e: MenuEntry | undefined) {
      if (e?.kind !== 'text' || e.disabled || edit?.entry === e) return;
      edit = startEdit(e, c.textValue(e) ?? '', kill);
      changed();
    },
    /** When `e` is the row being typed into, put the caret at the place `at` finds in the edit's draft, or at the
     *  start of the cluster holding it: a caret never stands inside one. `at` gives undefined to leave the caret be. */
    place(e: MenuEntry | undefined, at: (edit: HudTextEdit) => CaretPlace | undefined) {
      const to = edit && !edit.preedit && edit.entry === e ? at(edit) : undefined;
      if (!edit || to === undefined) return;
      let stop = 0;
      for (const s of clusterStops(edit.draft)) if (s <= to.at) stop = s;
      edit = moveTo(edit, stop === to.at ? to : { at: stop }, false);
      changed();
    },
    /** Keep typing into the row a redraw put in place of the one being typed into, as `find` names it, keeping the
     *  draft while the replacement is enabled. A disabled replacement discards the draft. A row `find` gives nothing for keeps its edit, for the caller to end. */
    follow(find: (e: MenuTextEntry) => MenuEntry | undefined) {
      const to = edit && find(edit.entry);
      if (!edit || to?.kind !== 'text') return;
      if (to.disabled) end();
      else if (to !== edit.entry) edit = { ...edit, entry: to };
    },
    /** End the edit keeping what was typed, as a blur does, unless it is `e`'s. */
    leave(e?: MenuEntry) { if (edit && edit.entry !== e) end(editEnd('blur') === 'commit' ? edit.draft : undefined); },
    /** Show `text` as an input method's composition in progress; '' clears it. */
    compose(text: string) {
      if (!edit || (edit.preedit ?? '') === text) return;
      edit = composeEdit(edit, text);
      changed();
    },
    /** Enter `text` without a key, as a finished composition does. */
    insert(text: string) {
      if (!edit) return;
      edit = insertText(edit, text);
      changed();
    },
    /** The selected text, '' with none or with nothing being typed. */
    selectedText,
    /** Take the selected text out of the draft and give it back, as a cut does; '' with nothing selected. */
    cut(): string {
      const text = selectedText();
      if (!edit || !text) return text;
      edit = insertText(edit, '');
      changed();
      return text;
    },
    /** Feed a key to the edit; false when nothing is being typed, and for the clipboard's Mod+C, Mod+X, and Mod+V,
     *  which the platform turns into copy, cut, and paste. */
    key(key: string, mods: EditMods = {}): boolean {
      if (!edit || (mods.mod && CLIPBOARD_KEYS.has(key.toLowerCase()))) return false;
      const next = editKey(edit, key, mods, lineOf?.(edit.draft));
      kill = next.edit?.kill ?? kill;
      if (next.edit) { edit = next.edit; changed(); } else end(next.commit);
      return true;
    },
  };
}
