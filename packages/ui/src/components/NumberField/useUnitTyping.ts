import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { imeKey, type Edit } from '@weasel-js/ui-input';
import { canSpin, clampToBounds, endlessAllows, spinKey, type Endless } from '@weasel-js/quantity';
import { useControlEdits } from '../../useControlEdits';
import { useIdleSettle } from '../../useIdleSettle';

export type Bounds = Parameters<typeof clampToBounds>[1];

/** What a field's text commits through. */
export interface TypingCallbacks {
  onChange: (value: number) => void;
  onInput?: (value: number) => void;
  onOffset?: (delta: number) => void;
  onCancel?: () => void;
  onClear?: () => void;
}

/** The value typing began from, or that a pause last committed, and the edit a readable keystroke opened. */
interface Typing {
  at: number;
  edit: Edit<number> | null;
}

const sameNumber = (a: number, b: number): boolean => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** Whether the field can hold `n`: a finite number, or an infinity an endless end stands for. */
const holds = (n: number, endless: Endless | undefined): boolean => Number.isFinite(n) || endlessAllows(endless, n);

/** A typed `n` held to `bounds`, or NaN where even that is no value the field can hold: an infinity no bound clamps. */
function settled(n: number, bounds: Bounds): number {
  const next = clampToBounds(n, bounds);
  return holds(next, bounds.endless) ? next : Number.NaN;
}

/** What a step starts from: the text as typed where it reads as a value the field can hold, else the value. */
function stepStart(typed: number, value: number, endless: Endless | undefined): number {
  return holds(typed, endless) ? typed : holds(value, endless) ? value : 0;
}

/**
 * The text a person is typing into a number field, from first keystroke to commit: the draft, what each
 * keystroke sends to `onInput`, what blur, Enter, Escape, and a pause commit, and the steps an arrow takes.
 */
export function useUnitTyping({ value, read, bounds, disabled, mixed = false, settleWhenIdle, callbacks }: {
  value: number;
  read: (typed: string) => number;
  bounds: Bounds;
  disabled: boolean;
  /** The field stands for several values: with `onOffset`, a relative step moves each by its own amount. */
  mixed?: boolean;
  settleWhenIdle?: boolean;
  callbacks: TypingCallbacks;
}) {
  const { onChange, onInput, onCancel, onOffset, onClear } = callbacks;
  const [draft, drawDraft] = useState<string | null>(null);
  // The draft as the last event left it, which everything but drawing reads: a second notch, or a blur on the heels of
  // `settle`, comes before the render that would show it ended.
  const live = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    live.current = next;
    drawDraft(next);
  };
  // React sends no blur for an input it removes, so typing still held at unmount settles as blur would settle it. Above
  // the hook, whose own cleanup cancels the edit.
  const settleNow = useRef<() => void>(() => {});
  useLayoutEffect(() => () => settleNow.current(), []);
  const { edits } = useControlEdits<number>(value, { onInput, onChange, onCancel }, { refuses: disabled });
  /** An edit of the value: any result is a change to a field that showed none, which has none to put back either. */
  const begin = (ahead = false): Edit<number> | null => edits.begin(undefined, { mixed: ahead || Number.isNaN(value), same: sameNumber });
  // A field that comes to refuse input drops the text being typed, as its edit is canceled.
  if (disabled && draft !== null) drawDraft(null);
  useLayoutEffect(() => {
    if (disabled) live.current = null;
  }, [disabled]);
  const canceled = useRef(false);
  const typing = useRef<Typing | null>(null);
  const idle = useIdleSettle(() => {
    const n = disabled ? null : idleValue(live.current, read, bounds);
    if (n === null) return;
    const { edit, at } = typing.current ?? { edit: null, at: value };
    typing.current = { at: n, edit: null };
    if (edit?.open) edit.commit(n);
    else if (n !== at) begin()?.commit(n);
  }, settleWhenIdle);

  // The last step sent, until a render brings `value` up to it. A wheel's notches can arrive before that render, so
  // they step on from it; a key or a stepper waits for it, and never runs ahead of a caller that kept its value.
  const stepped = useRef<number | null>(null);
  useEffect(() => {
    stepped.current = null;
  });
  const from = (carry = false): number => {
    const typed = live.current;
    const at = (carry ? stepped.current : null) ?? value;
    return stepStart(typed === null ? at : read(typed), at, bounds.endless);
  };
  /** What `key` moves each of a mixed field's values by, while no typed value stands for them all: none for Home
   *  and End, which go to a bound, or for a field with no `onOffset` to send it to. */
  const offsetStep = (key: string): number | null =>
    mixed && onOffset && (live.current === null || !holds(read(live.current), bounds.endless)) ? spinKey(key, 0, { step: bounds.step }) : null;
  /** Steps by `key`'s name; `carry` steps on from a step not yet rendered, as a wheel's notches do. */
  const spin = (key: string, carry = false): boolean => {
    const by = disabled ? null : offsetStep(key);
    if (by !== null && onOffset) {
      idle.stop();
      setDraft(null);
      typing.current?.edit?.cancel();
      typing.current = null;
      onOffset(by);
      return true;
    }
    const next = disabled ? null : spinKey(key, from(carry), bounds);
    if (next === null) return false;
    const ahead = carry ? stepped.current : null;
    const { edit, at } = typing.current ?? { edit: null, at: ahead ?? value };
    stepped.current = next;
    idle.stop();
    setDraft(null);
    typing.current = null;
    if (edit?.open) edit.commit(next);
    // A step from one not yet rendered is a change though it comes back to the value the caller still shows.
    else if (next !== at) begin(ahead !== null)?.commit(next);
    return true;
  };
  /** Whether `key` has nowhere left to step to, as it has nowhere while the field refuses input: that ends a hold. */
  const spent = (key: string, carry = false): boolean =>
    disabled || (offsetStep(key) === null && !canSpin(key, from(carry), bounds));

  const type = (typed: string) => {
    setDraft(typed);
    idle.typed();
    // Typing that outlives its edit, as a hold ended it, starts over.
    if (typing.current === null || typing.current.edit?.open === false) typing.current = { at: value, edit: null };
    const n = settled(read(typed), bounds);
    if (typed.trim() === '' || Number.isNaN(n)) return;
    typing.current.edit ??= begin();
    typing.current.edit?.input(n);
  };
  const focus = () => {
    canceled.current = false;
  };
  const leave = () => {
    idle.stop();
    // A field that came to refuse input while holding a draft drops it, as Escape does.
    const typedText = canceled.current || disabled ? null : live.current;
    const by = typedText === null ? null : offsetIn(typedText, read);
    const { edit, at } = typing.current ?? { edit: null, at: value };
    if (typedText?.trim() === '' && !Number.isNaN(at) && onClear) {
      edit?.cancel();
      onClear();
    } else if (by !== null && Number.isFinite(by) && onOffset) {
      edit?.cancel();
      onOffset(by);
    } else {
      const next = typedText === null ? Number.NaN : settled(by !== null ? at + by : read(typedText), bounds);
      if (Number.isNaN(next)) edit?.cancel();
      else if (edit?.open) edit.commit(next);
      else if (next !== at) begin()?.commit(next);
    }
    typing.current = null;
    setDraft(null);
  };
  const key = (e: KeyboardEvent<HTMLInputElement>) => fieldKey(e, canceled, spin);
  /** Settle typing still held as blur would; nothing once it has settled. */
  const settle = () => {
    if (typing.current !== null) leave();
  };
  useLayoutEffect(() => {
    settleNow.current = settle;
  });
  return { draft, spin, spent, type, focus, leave, settle, key };
}

/** Enter commits, Escape cancels, and an unmodified arrow steps; an input method's keys, and a step key
 *  with a modifier held, keep their text-editing meaning, as React Aria's spin button leaves them. */
function fieldKey(e: KeyboardEvent<HTMLInputElement>, canceled: RefObject<boolean>, spin: (key: string) => boolean): void {
  if (imeKey(e.nativeEvent)) return;
  if (e.key === 'Enter') {
    e.currentTarget.blur();
  } else if (e.key === 'Escape') {
    canceled.current = true;
    e.currentTarget.blur();
  } else if (!(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) && spin(e.key)) {
    e.preventDefault();
  }
}

/** What a pause in typing commits: a value `typed` reads as inside `bounds`, and never an offset, so a pause
 *  neither applies one twice nor clamps or reformats the text under the caret. */
function idleValue(typed: string | null, read: (text: string) => number, bounds: Bounds): number | null {
  if (typed === null || typed.trim() === '' || offsetIn(typed, read) !== null) return null;
  const n = read(typed);
  return Number.isNaN(n) || settled(n, bounds) !== n ? null : n;
}

/** What `typed` offsets by when it reads as `+=` or `-=` and a number: NaN
 *  when the number does not read, and null for text that is no offset. */
function offsetIn(typed: string, read: (text: string) => number): number | null {
  const m = /^\s*([+-])=\s*(.*)$/.exec(typed);
  if (!m) return null;
  const n = read(m[2]);
  return m[1] === '-' ? -n : n;
}
