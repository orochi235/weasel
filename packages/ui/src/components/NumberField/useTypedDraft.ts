import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Edit } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';

/** Typing under way, from its first keystroke to what ends it. */
export interface Typing {
  text: string;
  /** The value typing began from, or that the caller kept once a pause committed. */
  at: number;
  /** The edit a readable keystroke opened. */
  edit: Edit<number> | null;
  /** The text a pause has just committed as `at`, until the render that answers with the value the caller kept. */
  asked: string | null;
  /** The text a pause committed and the caller has answered, while nothing has been typed since. */
  kept?: string | null;
  /** The field stood for mixed values when this typing began. */
  mixed: boolean;
}

const sameNumber = (a: number, b: number): boolean => a === b || (Number.isNaN(a) && Number.isNaN(b));

/**
 * The text typed into a number field and the edit it opens. `reads` answers the value a text commits, NaN for none.
 * `typing` is as the last event left it, and `draft` only what this render draws: a second wheel notch, or a blur on
 * the heels of a settle, comes before the render that would show the typing ended.
 */
export function useTypedDraft({ value, reads, disabled, mixed = false, provisional, callbacks }: {
  value: number;
  reads: (typed: string) => number;
  disabled: boolean;
  provisional: () => boolean;
  /** The field stands for several values. */
  mixed?: boolean;
  callbacks: { onChange: (value: number) => void; onInput?: (value: number) => void; onCancel?: () => void };
}) {
  const [base, setBase] = useState(value);
  const typing = useRef<Typing | null>(null);
  const { draft, setDraft, setDraftMixed, owner } = useDraftOwner(mixed, disabled);
  const [, answer] = useReducer((n: number) => n + 1, 0);
  // The value the last render reconciled the typing with, and whether a preview has gone out since: a change of
  // `value` in the render after one is the caller answering it, echoed or rounded, not another writer.
  const seen = useRef(value);
  const previewed = useRef(false);
  const { edits } = useControlEdits<number>(value, callbacks, { refuses: disabled, owner });
  const ended = useRef(owner);
  useLayoutEffect(() => {
    if (ended.current === owner) return;
    ended.current = owner;
    typing.current = null;
  });

  useLayoutEffect(() => {
    if (disabled) typing.current = null;
  }, [disabled]);

  /** An edit of the value: any result is a change to a field that showed none, which has none to put back either, and
   *  to one whose caller has yet to answer an edit `ahead` of it. */
  const begin = (ahead = false): Edit<number> | null => edits.begin(undefined, { mixed: ahead || Number.isNaN(value), same: sameNumber });
  /** Ends the typing, handing back what it was: with none under way, a change is from `at`. */
  const take = (at = value): Omit<Typing, 'text'> & { text: string | null } => {
    const was = typing.current ?? { text: null, at, edit: null, asked: null, mixed };
    typing.current = null;
    setDraft(null);
    return was;
  };
  const preview = (typed: Typing): void => {
    const n = typed.text.trim() === '' ? Number.NaN : reads(typed.text);
    if (Number.isNaN(n)) return;
    typed.edit ??= begin();
    if (!typed.edit?.open) return;
    previewed.current = callbacks.onInput !== undefined;
    typed.edit.input(n);
  };
  /** Commits `n` as what `from`, now over, came to: nothing where it began there. */
  const commit = (from: Pick<Typing, 'edit' | 'at' | 'asked'>, n: number, ahead = false): void => {
    if (from.edit?.open) from.edit.commit(n);
    else if (!sameNumber(n, from.at)) begin(ahead || from.asked !== null)?.commit(n);
  };

  // Every change of `value` is reconciled with the typing. The render after a pause's commit brings the value the
  // caller kept: typing goes on from that one, and text that committed another gives way to it. Any other change is
  // another writer's (an undo, another control) unless it answers this typing's own open preview: the typing goes on
  // from it, so an offset applies to it, and text a pause committed, untouched since, gives way to it.
  const reconcile = useLatest(() => {
    const typed = typing.current;
    const changed = !sameNumber(seen.current, value);
    const answering = previewed.current;
    seen.current = value;
    previewed.current = false;
    if (typed === null) return;
    if (typed.asked !== null) {
      setBase(value);
      const { text, asked, at } = typed;
      typing.current = { text, at: value, edit: null, asked: null, kept: text === asked ? text : null, mixed: typed.mixed };
      if (text !== asked) {
        if (!provisional()) preview(typing.current);
      } else if (!sameNumber(at, value)) take();
      return;
    }
    if (!changed || (typed.edit?.open && answering)) return;
    if (!typed.edit?.open && typed.kept === typed.text) take();
    else {
      setBase(value);
      typed.edit?.rebase(value);
      typing.current = { ...typed, at: value };
    }
  });
  useLayoutEffect(() => reconcile.current());

  return {
    draft, base, typing, take, commit,
    /** Changes when a field turning mixed ends the typing. */
    owner,
    type(text: string, sendPreview = true): void {
      const was = typing.current;
      // Typing that outlives its edit, as a hold ended it, starts over.
      const fresh = was === null || was.edit?.open === false;
      typing.current = fresh ? { text, at: value, edit: null, asked: null, mixed } : { ...was, text };
      setDraft(text);
      if (fresh) {
        setBase(value);
        setDraftMixed(mixed);
      }
      // Text typed before the caller has answered a pause's commit previews once it has.
      if (sendPreview && !provisional() && typing.current.asked === null) preview(typing.current);
    },
    preview(): void {
      const typed = typing.current;
      if (typed !== null && typed.asked === null) preview(typed);
    },
    /** Commits `n`, what the text reads as, and types on. */
    pause(n: number): void {
      const was = typing.current;
      if (was === null || (!was.edit?.open && n === was.at)) return;
      typing.current = { text: was.text, at: n, edit: null, asked: was.text, mixed: was.mixed };
      commit(was, n);
      // A caller that refuses the change may not render.
      answer();
    },
  };
}

function useDraftOwner(mixed: boolean, disabled: boolean) {
  const [draft, setDraft] = useState<string | null>(null);
  // Typing begun for one value has nothing to say to the mixed selection that replaces it: a field turning mixed under
  // it drops the draft and ends its edit under a new owner, so the edit reports to the callbacks it began with. Typing
  // begun mixed goes on, as its own preview can clear mixed and a clamp can set it again.
  const [draftMixed, setDraftMixed] = useState(false);
  const [wasMixed, setWasMixed] = useState(mixed);
  const [owner, setOwner] = useState(0);
  if (mixed !== wasMixed) {
    setWasMixed(mixed);
    if (mixed && draft !== null && !draftMixed) {
      setDraft(null);
      setOwner((n) => n + 1);
    }
  }
  if (disabled && draft !== null) setDraft(null);
  return { draft, setDraft, setDraftMixed, owner };
}
