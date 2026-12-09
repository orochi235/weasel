import { createElement, useCallback, useContext, useEffect, useLayoutEffect, useRef, type Context, type ReactElement, type RefCallback, type RefObject } from 'react';
import type { Key } from 'react-aria-components';

/**
 * React Aria props that keep a disabled list row in reach of the arrow keys but out of selection, as the ARIA guide
 * has a listbox do: the item's own `disabledBehavior`, which React Aria reads off an item though its types leave it
 * out. React Aria then marks the row neither `aria-disabled` nor `data-disabled`; {@link useHeldAriaRef} marks it.
 */
export function heldItemProps(disabled: boolean | undefined): { isDisabled?: boolean } {
  return disabled ? ({ isDisabled: true, disabledBehavior: 'selection' } as { isDisabled?: boolean }) : {};
}

/** Sets `name` on `el` to `value`, returning what puts back the value it had before, or its absence. */
function markAttribute(el: HTMLElement, name: string, value: string): () => void {
  const was = el.getAttribute(name);
  el.setAttribute(name, value);
  return () => {
    if (was === null) el.removeAttribute(name);
    else el.setAttribute(name, was);
  };
}

/** A ref that marks its element `aria-disabled` and `data-disabled`, the kit's styling hook, while `held`, with
 *  `reason` as its `aria-description`, and keeps it on `intoRef`: React Aria writes none of them on a row or tab it
 *  lets focus land on, and passes none through as a prop.
 *  A callback, since React Aria renders a collection's element after the item component that declared it, and the
 *  same one while `held` and `reason` stay, since React Aria rebuilds its press handling on a new ref. */
export function useHeldAriaRef(
  held: boolean | undefined, reason?: string, intoRef?: RefObject<HTMLElement | null>,
): RefCallback<HTMLElement> {
  const unmark = useRef<(() => void) | null>(null);
  return useCallback((el: HTMLElement | null) => {
    // React 18 ignores the returned cleanup and calls the old ref with null instead; React 19 does the reverse.
    unmark.current?.();
    unmark.current = null;
    if (intoRef) intoRef.current = el;
    if (!el || !held) return;
    const restores = [
      markAttribute(el, 'aria-disabled', 'true'),
      markAttribute(el, 'data-disabled', ''),
      ...(reason ? [markAttribute(el, 'aria-description', reason)] : []),
    ];
    const undo = (): void => {
      if (unmark.current === undo) unmark.current = null;
      if (intoRef?.current === el) intoRef.current = null;
      for (const restore of restores) restore();
    };
    unmark.current = undo;
    return undo;
  }, [held, reason, intoRef]);
}

/** The items of a React Aria collection, enough of it to walk. */
interface Walkable {
  getItem(key: Key): { type: string; props?: { isDisabled?: boolean; 'aria-disabled'?: boolean } } | null | undefined;
  getKeyAfter(key: Key): Key | null;
  getKeyBefore(key: Key): Key | null;
  getKeys(): Iterable<Key>;
}

/** Whether the row at `key` is held disabled: a list row by {@link heldItemProps}, a tab by an `aria-disabled` prop,
 *  which React Aria keeps on the item and leaves off the DOM. */
export function isHeldKey(collection: Walkable, key: Key): boolean {
  const props = collection.getItem(key)?.props;
  return props?.isDisabled === true || props?.['aria-disabled'] === true;
}

/** The first row from `key` on, `dir` 1 forward and -1 back, that is not held disabled nor in `skip`, or null. */
export function freeKeyFrom(collection: Walkable, key: Key | null, dir: 1 | -1, skip?: ReadonlySet<Key>): Key | null {
  for (let at = key; at !== null; at = dir === 1 ? collection.getKeyAfter(at) : collection.getKeyBefore(at)) {
    const item = collection.getItem(at);
    if (item?.type === 'item' && !isHeldKey(collection, at) && !skip?.has(at)) return at;
  }
  return null;
}

/** The key of `collection` that `key` names: itself, or, for a string no key is, the key that reads as it. A form
 *  control's change, as autofill makes on a select's native `<select>`, hands React Aria the option's value as text. */
export function keyIn(collection: Walkable, key: Key): Key {
  if (typeof key !== 'string' || collection.getItem(key)) return key;
  for (const k of collection.getKeys()) if (String(k) === key) return k;
  return key;
}

/** Where a change of value from `from` to the held row `to` lands instead: on the first free row past `to` the way it
 *  was going, as a closed select's arrow keys pass over a held row, or null for none. */
export function pastHeld(collection: Walkable, from: Key | null, to: Key): Key | null {
  const keys = [...collection.getKeys()];
  const dir = from === null || keys.indexOf(to) > keys.indexOf(from) ? 1 : -1;
  return freeKeyFrom(collection, to, dir);
}

/** Keeps `intoRef` on the React Aria state `context` provides where this renders, for a handler above it to read. */
export function StateProbe<S>({ context, intoRef }: { context: Context<S | null>; intoRef: RefObject<S | null> }): null {
  const state = useContext(context);
  // React Aria renders a collection's children twice, once with no state to build it; that copy leaves the ref be.
  useLayoutEffect(() => {
    if (state) intoRef.current = state;
  });
  return null;
}

/** A probe to render under a React Aria select-like `context`, and what a pick of `picked` from `from` comes to there,
 *  `picked` read as the collection's key ({@link keyIn}): itself; when it is held, the first free row past it the way
 *  it was going if an arrow key on `trigger` made the pick ({@link pastHeld}); or `undefined` for none, as for a held
 *  row typeahead lands on. */
export function useHeldPick<S extends { collection: Walkable }>(context: Context<S | null>, trigger: RefObject<HTMLElement | null>): {
  probe: ReactElement;
  pick(from: Key | null, picked: Key | null): Key | null | undefined;
} {
  const stateRef = useRef<S | null>(null);
  const lastKey = useRef('');
  useEffect(() => {
    const el = trigger.current;
    // Forgotten once the event is handled, so a later change from elsewhere, as autofill makes, is not read as a step.
    const note = (e: KeyboardEvent): void => {
      lastKey.current = e.key;
      queueMicrotask(() => { lastKey.current = ''; });
    };
    // Capturing, so the key is noted before React Aria changes the value from it.
    el?.addEventListener('keydown', note, true);
    return () => el?.removeEventListener('keydown', note, true);
  }, [trigger]);
  return {
    probe: createElement(StateProbe<S>, { context, intoRef: stateRef }),
    pick(from, given) {
      const coll = stateRef.current?.collection;
      const picked = given === null || !coll ? given : keyIn(coll, given);
      if (picked === null || !coll || !isHeldKey(coll, picked)) return picked;
      const step = lastKey.current === 'ArrowLeft' || lastKey.current === 'ArrowRight';
      return step ? (pastHeld(coll, from, picked) ?? undefined) : undefined;
    },
  };
}
