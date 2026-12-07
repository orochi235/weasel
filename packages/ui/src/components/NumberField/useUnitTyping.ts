import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { useLatest } from '@weasel-js/react';
import { canSpin, clampToBounds, endlessAllows, spinKey, type Endless } from '@weasel-js/quantity';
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

/** The value typing began from, and whether any keystroke reached `onInput`. */
interface Typing {
  from: number;
  sent: boolean;
}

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
  const { onChange, onInput, onOffset, onClear } = callbacks;
  const [draft, setDraft] = useState<string | null>(null);
  const canceled = useRef(false);
  const typing = useRef<Typing | null>(null);
  const idle = useIdleSettle(() => {
    const n = disabled ? null : idleValue(draft, read, bounds);
    if (n === null) return;
    const began = typing.current?.from ?? value;
    typing.current = { from: n, sent: false };
    if (n !== began) onChange(n);
  }, settleWhenIdle);

  // The last step sent, until a render brings `value` up to it. A wheel's notches can arrive before that render, so
  // they step on from it; a key or a stepper waits for it, and never runs ahead of a caller that kept its value.
  const stepped = useRef<number | null>(null);
  useEffect(() => {
    stepped.current = null;
  });
  const from = (carry = false): number =>
    stepStart(draft === null ? (carry ? stepped.current : null) ?? value : read(draft), value, bounds.endless);
  /** What `key` moves each of a mixed field's values by, while no typed value stands for them all: none for Home
   *  and End, which go to a bound, or for a field with no `onOffset` to send it to. */
  const offsetStep = (key: string): number | null =>
    mixed && onOffset && (draft === null || !holds(read(draft), bounds.endless)) ? spinKey(key, 0, { step: bounds.step }) : null;
  /** Steps by `key`'s name; `carry` steps on from a step not yet rendered, as a wheel's notches do. */
  const spin = (key: string, carry = false): boolean => {
    const by = disabled ? null : offsetStep(key);
    if (by !== null && onOffset) {
      idle.stop();
      setDraft(null);
      typing.current = null;
      onOffset(by);
      return true;
    }
    const next = disabled ? null : spinKey(key, from(carry), bounds);
    if (next === null) return false;
    const began = typing.current?.from ?? (carry ? stepped.current : null) ?? value;
    stepped.current = next;
    idle.stop();
    setDraft(null);
    typing.current = null;
    onInput?.(next);
    if (next !== began) onChange(next);
    return true;
  };
  /** Whether `key` has nowhere left to step to, as it has nowhere while the field refuses input: that ends a hold. */
  const spent = (key: string, carry = false): boolean =>
    disabled || (offsetStep(key) === null && !canSpin(key, from(carry), bounds));

  const type = (typed: string) => {
    setDraft(typed);
    idle.typed();
    typing.current ??= { from: value, sent: false };
    const n = settled(read(typed), bounds);
    if (onInput && typed.trim() !== '' && !Number.isNaN(n)) {
      typing.current.sent = true;
      onInput(n);
    }
  };
  const focus = () => {
    canceled.current = false;
  };
  const leave = () => {
    idle.stop();
    // A field that came to refuse input while holding a draft drops it, as Escape does.
    const typedText = canceled.current || disabled ? null : draft;
    const by = typedText === null ? null : offsetIn(typedText, read);
    const began = typing.current?.from ?? value;
    if (typedText?.trim() === '' && !Number.isNaN(began) && onClear) onClear();
    else if (by !== null && Number.isFinite(by) && onOffset) {
      if (typing.current?.sent && !Number.isNaN(began)) onInput?.(began);
      onOffset(by);
    } else commitTyped(typedText === null ? Number.NaN : by !== null ? began + by : read(typedText), { bounds, value, typing: typing.current, callbacks });
    typing.current = null;
    setDraft(null);
  };
  const key = (e: KeyboardEvent<HTMLInputElement>) => fieldKey(e, canceled, spin);
  /** Settle typing still held as blur would; nothing once it has settled. */
  const settle = () => {
    if (typing.current !== null) leave();
  };
  // React sends no blur for an input it removes, so typing still held at unmount settles as blur would settle it.
  const settleNow = useLatest(settle);
  useEffect(() => () => settleNow.current(), [settleNow]);
  return { draft, spin, spent, type, focus, leave, settle, key };
}

/** Commit a typed `n`, or give back the value typing began from when `n` is no number. */
function commitTyped(
  n: number,
  { bounds, value, typing, callbacks: { onChange, onInput, onCancel } }: {
    bounds: Bounds;
    value: number;
    typing: Typing | null;
    callbacks: TypingCallbacks;
  },
): void {
  const next = settled(n, bounds);
  if (!Number.isNaN(next)) {
    // Against where typing began: a caller previewing through `onInput` already holds `next` as its value.
    if (next !== (typing?.from ?? value)) onChange(next);
    else if (typing?.sent) onInput?.(next);
  } else if (typing?.sent) {
    if (!Number.isNaN(typing.from)) onInput?.(typing.from);
    onCancel?.();
  }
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
