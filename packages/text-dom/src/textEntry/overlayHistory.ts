/**
 * The edit overlay's own undo. Every change to its text, its runs, or the node style it rewrote is a step; Undo and
 * Redo walk them and put the selection back as it stood. The browser's stack cannot serve: Chromium clears it the
 * moment a script writes the overlay's DOM, which every restyle, paste, and armed character does, so after one Cmd+B
 * nothing typed before it could be undone.
 */
import { deepEqual } from '@weasel-js/registry';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import type { TextEditSelection } from '../textEditTypes';

/** What one step puts back: the runs less the caret holder, the selection, the node style the edit holds, and whether
 *  the overlay held a caret holder, which a step alone never makes and putting the step back restores. */
export interface OverlayState {
  runs: StyledRun[];
  selection: TextEditSelection;
  style: TextStyle | null;
  holder?: boolean;
}

/** How a change joins the one before it: typing and deleting each join a run of their own kind that the caret
 *  has not left, one composition joins itself, a drop joins the drag that took its text out wherever it lands (the
 *  overlay seals the history as each drop gesture opens, so only the two halves of one move meet), and anything
 *  else is a step alone. A `history` change is an undo or redo of the browser's that could not be canceled. */
export type ChangeKind = 'type' | 'delete' | 'compose' | 'drag' | 'drop' | 'history' | 'other';

/** The kind of change an `InputEvent` of `inputType` makes. A script's plain `beforeinput` `Event` has none. */
export function changeKind(inputType: string | undefined): ChangeKind {
  if (inputType === 'insertText') return 'type';
  if (inputType === 'insertCompositionText') return 'compose';
  if (inputType === 'deleteByDrag') return 'drag';
  if (inputType === 'insertFromDrop') return 'drop';
  return inputType?.startsWith('delete') ? 'delete' : 'other';
}

/** Whether a change of `kind` from `from` joins the step `open` left. */
function joins(open: { kind: ChangeKind; caret: TextEditSelection } | null, kind: ChangeKind, from: TextEditSelection): boolean {
  if (open === null) return false;
  if (kind === 'drop') return open.kind === 'drag';
  if (kind !== open.kind) return false;
  return kind === 'compose' || ((kind === 'type' || kind === 'delete') && caretAt(from, open.caret));
}

/** The history step an `InputEvent` of `inputType` asks for, or `null`. */
export function historyInput(inputType: string): 'undo' | 'redo' | null {
  return inputType === 'historyUndo' ? 'undo' : inputType === 'historyRedo' ? 'redo' : null;
}

export interface OverlayHistory {
  /** Note the overlay as it stands, before a change of `kind`. */
  before(kind: ChangeKind): void;
  /** The change `before` announced is made: a step, if it changed anything. */
  after(): void;
  /** The next change starts a step of its own. */
  seal(): void;
  /** An input method's composition opens: the next change starts a step of its own, and the redo steps are held. */
  startCompose(): void;
  /** The composition ended. One that left the content as it opened takes back every step it made and gives back the
   *  undo steps they evicted and the redo steps its provisional text cleared. */
  endCompose(): void;
  /** The selection stands at `at`, or outside the overlay at `null`: once the caret has left where the last step
   *  put it, coming back does not join that step. */
  moved(at: TextEditSelection | null): void;
  undo(): void;
  redo(): void;
  /** The steps to undo and redo, oldest first, for a history that goes on from them. */
  steps(): HistorySteps;
}

/** A history's steps, which a later one can start from. */
export interface HistorySteps {
  readonly undos: readonly OverlayState[];
  readonly redos: readonly OverlayState[];
}

/** Steps kept; the oldest go first. */
const DEPTH = 200;

/** A history reading the overlay through `read` and putting a step back through `write`, going on from `from`. */
export function overlayHistory(host: {
  read: () => OverlayState | null;
  write: (state: OverlayState) => void;
}, from?: HistorySteps): OverlayHistory {
  const undos: OverlayState[] = [...(from?.undos ?? [])];
  const redos: OverlayState[] = [...(from?.redos ?? [])];
  let pending: { kind: ChangeKind; state: OverlayState } | null = null;
  /** The last step's kind and the caret it left, which a change of that kind joins it from. */
  let open: { kind: ChangeKind; caret: TextEditSelection } | null = null;
  /** The composition under way: the content it opened on, and the undo and redo steps as they stood, which a
   *  canceled one gives back whole, though its provisional steps evicted the oldest undo or cleared the redos. */
  let composition: { state: OverlayState; undos: OverlayState[]; redos: OverlayState[] } | null = null;

  const step = (from: OverlayState[], to: OverlayState[]): void => {
    // The browser's own undo may have changed the text since.
    const now = pending?.kind === 'history' ? pending.state : host.read();
    const target = now && from.pop();
    if (!now || !target) return;
    to.push(now);
    pending = null;
    open = null;
    host.write(target);
  };

  return {
    before(kind) {
      const state = host.read();
      pending = state ? { kind, state } : null;
    },
    after() {
      const p = pending;
      pending = null;
      const now = p && host.read();
      if (!p || !now || sameContent(p.state, now)) return;
      if (!joins(open, p.kind, p.state.selection)) {
        undos.push(p.state);
        if (undos.length > DEPTH) undos.shift();
      }
      redos.length = 0;
      open = { kind: p.kind, caret: now.selection };
    },
    seal() {
      open = null;
    },
    startCompose() {
      open = null;
      const state = host.read();
      composition = state && { state, undos: [...undos], redos: [...redos] };
    },
    endCompose() {
      const c = composition;
      composition = null;
      const now = c && host.read();
      if (!c || !now || !sameContent(c.state, now)) return;
      undos.splice(0, undos.length, ...c.undos);
      redos.splice(0, redos.length, ...c.redos);
      open = null;
    },
    moved(at) {
      // A drag's drop lands away from where the drag left the caret.
      if (open && open.kind !== 'drag' && (!at || !caretAt(at, open.caret))) open = null;
    },
    undo: () => step(undos, redos),
    redo: () => step(redos, undos),
    steps: () => ({ undos: [...undos], redos: [...redos] }),
  };
}

function sameContent(a: OverlayState, b: OverlayState): boolean {
  return deepEqual([a.runs, a.style], [b.runs, b.style], { undefinedAsAbsent: true });
}

/** Whether `sel` is a collapsed caret at `caret`'s. */
function caretAt(sel: TextEditSelection, caret: TextEditSelection): boolean {
  return sel.start === sel.end && caret.start === caret.end && sel.start === caret.start;
}
