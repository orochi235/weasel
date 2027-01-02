import { type CompositionEvent, type KeyboardEvent, type RefObject, useInsertionEffect, useLayoutEffect, useRef, useState } from 'react';
import { useOnRemoval } from '@weasel-js/react';
import { imeKey } from '@weasel-js/ui-input';
import { useIdleSettle } from '../../useIdleSettle';
import { useEditTarget } from '../../editTarget';
import { idleValue, numberDraft, settled, stepFor, type Bounds, type FieldStep } from './typedNumber';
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
  useEditTarget(settleLatest);
  const composition = useComposition();
  const { draft, base, typing, take, commit, type, pause, preview, owner } = useTypedDraft({
    value, disabled, mixed, provisional: () => composition.current.current !== null, reads: (typed) => settled(read(typed), bounds), callbacks: { onInput, onChange, onCancel },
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
  useInsertionEffect(() => {
    stepped.current = null;
  });
  /** The step `key` takes from `text` in the field, or from `at` with none that reads: null where there is none. */
  const step = (key: string, text: string | null, at: number): FieldStep | null =>
    disabled ? null : stepFor(key, text === null ? Number.NaN : read(text), at, bounds, mixed && onOffset !== undefined);
  const next = (key: string, carry: boolean): FieldStep | null =>
    composition.current.current !== null ? null : step(key, typing.current?.text ?? null, (carry ? stepped.current : null) ?? value);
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

  const resolve = (text: string | null, at: number) => numberDraft(disabled ? null : text, at, {
    read, readOffset, bounds, clears: onClear !== undefined, offsets: onOffset !== undefined,
  });
  /** Settles the typing as blur does: its own text, or `own` in its place. */
  const leave = (own?: string | null) => {
    idle.stop();
    const typed = take();
    const result = resolve(canceled.current ? null : own === undefined ? typed.text : own, typed.at);
    if (result.kind === 'commit') commit(typed, result.number);
    else {
      typed.edit?.cancel();
      if (result.kind === 'clear') onClear?.();
      if (result.kind === 'offset') onOffset?.(result.number);
    }
  };
  /** Settle typing still held as blur would, less any text an input method has yet to finish; nothing once it has settled. */
  const settle = () => {
    if (typing.current !== null) leave(composition.current.current?.before);
  };
  useLayoutEffect(() => {
    settleNow.current = settle;
  });
  const result = resolve(draft === null || composition.rendered === null ? draft : composition.rendered.before, base);
  const pending = result.kind === 'commit' ? result.number
    : result.kind === 'clear' ? Number.NaN
    : draft === null || disabled ? value
    : base;
  return {
    draft, spin, settle, pending,
    cancel: () => {
      idle.stop();
      composition.end();
      take().edit?.cancel();
    },
    spokenValue: draft === null ? value : result.kind === 'commit' && composition.rendered === null ? result.number : Number.NaN,
    /** Whether `key` has nowhere left to step to, as it has nowhere while the field refuses input: that ends a hold. */
    spent: (key: string, carry = false): boolean => next(key, carry) === null,
    atMax: step('ArrowUp', draft, value) === null,
    atMin: step('ArrowDown', draft, value) === null,
    type: (text: string) => {
      type(text);
      if (composition.current.current === null) idle.typed();
    },
    composition: {
      onCompositionStart: (event: CompositionEvent<HTMLInputElement>) => {
        composition.start(typing.current?.text ?? null, event.currentTarget.value);
        idle.stop();
      },
      onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
        finishComposition(event.currentTarget.value, composition.end(), { typing, type, take, preview });
        if (typing.current !== null) idle.typed();
      },
    },
    focus: () => {
      canceled.current = false;
    },
    blur: () => {
      composition.end();
      leave();
    },
    key: (e: KeyboardEvent<HTMLInputElement>) => fieldKey(e, typing.current !== null, canceled, spin),
  };
}

interface Composition {
  before: string | null;
  shown: string;
}

/** The draft before provisional IME text, shared by native events and the rendered form value. */
function useComposition() {
  const current = useRef<Composition | null>(null);
  const [rendered, set] = useState<Composition | null>(null);
  return {
    current,
    rendered,
    start(before: string | null, shown: string): void {
      current.current = { before, shown };
      set(current.current);
    },
    end() {
      const previous = current.current;
      current.current = null;
      set(null);
      return previous;
    },
  };
}

function finishComposition(text: string, previous: Composition | null, draft: Pick<ReturnType<typeof useTypedDraft>, 'typing' | 'type' | 'take' | 'preview'>): void {
  if (previous === null) return;
  const held = draft.typing.current?.text ?? null;
  if (text === previous.shown) {
    if (held === previous.before) return;
    if (previous.before === null) draft.take();
    else draft.type(previous.before, false);
  } else if (text !== held) {
    draft.type(text);
  } else {
    draft.preview();
  }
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
