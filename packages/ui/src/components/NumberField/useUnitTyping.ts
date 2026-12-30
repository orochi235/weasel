import { type KeyboardEvent, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useOnRemoval } from '@weasel-js/react';
import { imeKey } from '@weasel-js/ui-input';
import { useIdleSettle } from '../../useIdleSettle';
import { idleValue, offsetIn, settled, stepFor, type Bounds, type FieldStep } from './typedNumber';
import { useTypedDraft } from './useTypedDraft';

/** What a field's text commits through. */
export interface TypingCallbacks {
  onChange: (value: number) => void;
  onInput?: (value: number) => void;
  onOffset?: (delta: number) => void;
  onCancel?: () => void;
  onClear?: () => void;
}

/**
 * The text a person is typing into a number field, from first keystroke to commit: the draft, what each
 * keystroke sends to `onInput`, what blur, Enter, Escape, and a pause commit, and the steps an arrow takes.
 */
export function useUnitTyping({ value, read, readOffset, bounds, disabled, mixed = false, settleWhenIdle, callbacks }: {
  value: number;
  read: (typed: string) => number;
  /** Reads the amount after `+=` or `-=`. */
  readOffset: (typed: string) => number;
  bounds: Bounds;
  disabled: boolean;
  /** The field stands for several values: with `onOffset`, a relative step moves each by its own amount. */
  mixed?: boolean;
  settleWhenIdle?: boolean;
  callbacks: TypingCallbacks;
}) {
  const { onChange, onInput, onCancel, onOffset, onClear } = callbacks;
  // React sends no blur for an input it removes, so typing still held at unmount settles as blur would settle it. Above
  // the hook, whose own cleanup cancels the edit.
  const settleNow = useRef<() => void>(() => {});
  const [settleLatest] = useState(() => () => settleNow.current());
  useOnRemoval(settleLatest);
  // An input method's text is no one's yet: it may still be replaced or canceled, so nothing reads it as typed — no
  // pause commits it, no step starts from it, and a removal or `settle` mid-composition settles the text as it stood
  // when the composition began (`before`), or cancels the edit where there was none.
  const composing = useRef(false);
  const before = useRef<string | null>(null);

  const { draft, typing, take, commit, type, pause, preview, owner } = useTypedDraft({
    value, disabled, mixed, provisional: () => composing.current, reads: (typed) => settled(read(typed), bounds), callbacks: { onInput, onChange, onCancel },
  });
  const canceled = useRef(false);
  const idle = useIdleSettle(() => {
    const n = disabled ? null : idleValue(typing.current?.text ?? null, read, bounds);
    if (n !== null) pause(n);
  }, settleWhenIdle);
  // Typing a field turning mixed has ended leaves no pause to commit.
  const ownerSeen = useRef(owner);
  useLayoutEffect(() => {
    if (ownerSeen.current === owner) return;
    ownerSeen.current = owner;
    idle.stop();
  });
  // The last step sent, until a render brings `value` up to it. A wheel's notches can arrive before that render, so
  // they step on from it; a key or a stepper waits for it, and never runs ahead of a caller that kept its value.
  const stepped = useRef<number | null>(null);
  useEffect(() => {
    stepped.current = null;
  });
  /** The step `key` takes from `text` in the field, or from `at` with none that reads: null where there is none. */
  const step = (key: string, text: string | null, at: number): FieldStep | null =>
    disabled ? null : stepFor(key, text === null ? Number.NaN : read(text), at, bounds, mixed && onOffset !== undefined);
  const next = (key: string, carry: boolean): FieldStep | null =>
    composing.current ? null : step(key, typing.current?.text ?? null, (carry ? stepped.current : null) ?? value);
  /** Steps by `key`'s name; `carry` steps on from a step not yet rendered, as a wheel's notches do. */
  const spin = (key: string, carry = false): boolean => {
    const to = next(key, carry);
    if (to === null) return false;
    const ahead = carry ? stepped.current : null;
    idle.stop();
    const typed = take(ahead ?? value);
    if ('by' in to) {
      typed.edit?.cancel();
      onOffset?.(to.by);
    } else {
      stepped.current = to.to;
      // A step from one not yet rendered is a change though it comes back to the value the caller still shows.
      commit(typed, to.to, ahead !== null);
    }
    return true;
  };

  /** Settles the typing as blur does: its own text, or `own` in its place. */
  const leave = (own?: string | null) => {
    idle.stop();
    const typed = take();
    const { edit, at } = typed;
    // A field that came to refuse input while holding a draft drops it, as Escape does.
    const text = canceled.current || disabled ? null : own === undefined ? typed.text : own;
    const by = text === null ? null : offsetIn(text, readOffset);
    if (text?.trim() === '' && !Number.isNaN(at) && onClear) {
      edit?.cancel();
      onClear();
    } else if (by !== null && onOffset) {
      // A caller taking offsets gets one or nothing: an amount it cannot use commits no absolute value instead.
      edit?.cancel();
      if (Number.isFinite(by)) onOffset(by);
    } else {
      const n = text === null ? Number.NaN : settled(by !== null ? at + by : read(text), bounds);
      if (Number.isNaN(n)) edit?.cancel();
      else commit(typed, n);
    }
  };
  /** Settle typing still held as blur would, less any text an input method has yet to finish; nothing once it has settled. */
  const settle = () => {
    if (typing.current !== null) leave(composing.current ? before.current : undefined);
  };
  useLayoutEffect(() => {
    settleNow.current = settle;
  });
  /** The number the text drawn would settle to as blur settles it, NaN for text that reads as none; `value` with no
   *  text, or for an offset, which a caller taking offsets applies to values of its own. */
  const pending = (): number => {
    if (draft === null || disabled) return value;
    const by = offsetIn(draft, readOffset);
    if (by !== null) return onOffset ? value : settled(value + by, bounds);
    return draft.trim() === '' ? Number.NaN : settled(read(draft), bounds);
  };
  return {
    draft, spin, settle,
    pending: pending(),
    /** Whether `key` has nowhere left to step to, as it has nowhere while the field refuses input: that ends a hold. */
    spent: (key: string, carry = false): boolean => next(key, carry) === null,
    atMax: step('ArrowUp', draft, value) === null,
    atMin: step('ArrowDown', draft, value) === null,
    type: (text: string) => {
      type(text);
      if (!composing.current) idle.typed();
    },
    composition: {
      onCompositionStart: () => {
        composing.current = true;
        before.current = typing.current?.text ?? null;
        idle.stop();
      },
      onCompositionEnd: () => {
        composing.current = false;
        if (typing.current?.text !== before.current) preview();
        if (typing.current !== null) idle.typed();
      },
    },
    focus: () => {
      canceled.current = false;
    },
    blur: () => {
      composing.current = false;
      leave();
    },
    key: (e: KeyboardEvent<HTMLInputElement>) => fieldKey(e, typing.current !== null, canceled, spin),
  };
}

/** Enter commits, Escape cancels, going no further where there is typing to end, and an unmodified arrow steps; an input method's keys, and a step key
 *  with a modifier held, keep their text-editing meaning, as React Aria's spin button leaves them. */
function fieldKey(e: KeyboardEvent<HTMLInputElement>, typing: boolean, canceled: RefObject<boolean>, spin: (key: string) => boolean): void {
  if (imeKey(e.nativeEvent)) return;
  if (e.key === 'Enter') {
    e.currentTarget.blur();
  } else if (e.key === 'Escape') {
    if (typing) e.stopPropagation();
    canceled.current = true;
    e.currentTarget.blur();
  } else if (!(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) && spin(e.key)) {
    e.preventDefault();
  }
}
