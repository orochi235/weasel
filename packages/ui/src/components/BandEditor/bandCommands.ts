import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { focusedControlOwnsKey, instanceRootOf, isContextPress, isEditableTarget, isPrimaryPress, ownClosest, ownMatches } from '@weasel-js/gestures';
import { bandBounds, mergeBand, splitBands, toggleLock, type Band } from '@weasel-js/quantity';
import type { BandStructure } from './retag';
import { activeNear } from '../../focusNear';

/** The band key `e` presses: `x`, Delete or Backspace (the Mac's delete key) merges, `l` locks, `s` splits. Null
 *  with a modifier held: `x` is a bare letter and Cmd/Ctrl+X is cut, which must not be swallowed. Caps Lock reports
 *  the letters capitalized with no Shift. */
function bandKey(e: { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }): 'x' | 'l' | 's' | 'Delete' | null {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === 'Backspace') return 'Delete';
  return key === 'x' || key === 'l' || key === 's' || key === 'Delete' ? key : null;
}

/** A `contextmenu` a long touch or pen press fired, which Chrome sends as a pointer event; a right-click is a mouse's. */
function isLongPress(e: MouseEvent): boolean {
  const pointerType = (e as Partial<PointerEvent>).pointerType;
  return pointerType === 'touch' || pointerType === 'pen';
}

/** A primary press that does not open the context menu, as Ctrl with the primary button does on an Apple platform. */
const isPlainPress = (e: ReactPointerEvent): boolean => isPrimaryPress(e) && !isContextPress(e);

/** Marks a band editor's root, so one its label or a band holds keeps its bands to itself. */
export const BAND_EDITOR = 'data-band-editor';
const EDITOR = `[${BAND_EDITOR}]`;

const bandSlot = (root: HTMLElement | null, index: number): HTMLElement | null =>
  (root && ownMatches(root, `[data-band-index="${index}"]`, EDITOR)[0]) ?? null;

/** Whether `e` came from an editor nested in the one it bubbled to, which has answered it itself. */
function fromNested(e: ReactKeyboardEvent<HTMLDivElement>): boolean {
  if (e.target === e.currentTarget) return false;
  const editor = instanceRootOf(e.target as Element, EDITOR);
  return editor !== null && editor !== e.currentTarget;
}

/** Where a band editor's focus is, by band, and focus handed to a band once the render that draws it commits. */
export interface BandFocus {
  rootRef: RefObject<HTMLDivElement | null>;
  /** The index of the band holding focus, or null where no band does. */
  focused: () => number | null;
  /** Focus band `index` after the next render, if that render draws `count` bands. */
  handOff: (index: number, count: number) => void;
}

/** A band's slot is its index, so an edit that shifts indices under a focused band hands focus on by hand. */
export function useBandFocus(bandCount: number): BandFocus {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const pending = useRef<{ index: number; count: number } | null>(null);
  useLayoutEffect(() => {
    const handOff = pending.current;
    pending.current = null;
    // A caller that refused the edit draws the old count, where the slot shows some other band.
    if (handOff && handOff.count === bandCount) bandSlot(rootRef.current, handOff.index)?.focus();
  });
  const focused = (): number | null => {
    const root = rootRef.current;
    const slot = root && ownClosest(root, activeNear(root), '[data-band-index]', EDITOR);
    return slot ? Number(slot.getAttribute('data-band-index')) : null;
  };
  return { rootRef, focused, handOff: (index, count) => { pending.current = { index, count }; } };
}

/** What the one-shot edits read, all of it as of this render. */
export interface BandCommandInputs<T> {
  committed: Band<T>[];
  min: number;
  max: number;
  selectedIndex: number | null | undefined;
  onSelectionChange?: (index: number) => void;
  onChange: (next: Band<T>[], structure?: BandStructure) => void;
  /** Locking is offered only where the range can be rescaled, the one thing a lock holds against. */
  canLock: boolean;
  splitBand: (at: number, from: T) => T;
  /** Track position as drawn, `[0, 1]`, and back. */
  toUnit: (value: number) => number;
  fromUnit: (unit: number) => number;
  /** The value under the pointer, snapped as a seam drag snaps and held to the track. */
  valueAt: (clientX: number, altKey: boolean) => number;
  focus: BandFocus;
  /** An edit is open, so no one-shot edit runs until it ends. */
  editing: () => boolean;
}

/**
 * What a band editor does on a press, a focus or a key that is not a drag: selecting a band, and the one-shot
 * edits, each a single `onChange` — splitting from the ruler or `s`, locking from a right-click or `l`, and merging
 * from `x` or Delete — which keep the selection on the band it was on.
 */
export function createBandCommands<T>(inputs: BandCommandInputs<T>) {
  const { committed, min, max, selectedIndex, onSelectionChange, onChange, toUnit, fromUnit } = inputs;

  const splitAt = (at: number): boolean => {
    const next = splitBands(committed, at, min, max, inputs.splitBand);
    if (next === committed) return false;
    const split = next.findIndex((b) => b.from === at) - 1;
    onChange(next, { kind: 'split', index: split });
    // The new band takes the next index, so a selection to its right moves up one to stay on its band.
    if (selectedIndex !== null && selectedIndex !== undefined && selectedIndex > split) onSelectionChange?.(selectedIndex + 1);
    // A focused band to its right moves up one too, or its slot would keep focus while drawing its left neighbor.
    const focused = inputs.focus.focused();
    if (focused !== null && focused > split) inputs.focus.handOff(focused + 1, next.length);
    return true;
  };

  const onTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!isPlainPress(e) || inputs.editing()) return;
    e.preventDefault();
    splitAt(inputs.valueAt(e.clientX, e.altKey));
  };

  // A press focuses its band before the caller's answer renders, so both ask from this render: ask once.
  let requested = selectedIndex;
  const select = (index: number): void => {
    if (index === requested) return;
    requested = index;
    onSelectionChange?.(index);
  };

  const onBandPointerDown = (index: number) => (e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (isPlainPress(e)) select(index);
  };

  const onBandFocus = (index: number) => (): void => { select(index); };

  // Activation that came with no press or focus, as assistive technology invokes a button.
  const onBandClick = (index: number) => (): void => { select(index); };

  const lockAt = (index: number): void => {
    const next = toggleLock(committed, index);
    if (next !== committed) onChange(next);
  };

  const onBandContextMenu = (index: number) => (e: ReactMouseEvent<HTMLButtonElement>): void => {
    if (!inputs.canLock || inputs.editing() || isLongPress(e.nativeEvent)) return;
    e.preventDefault();
    lockAt(index);
  };

  const mergeSelected = (e: ReactKeyboardEvent<HTMLDivElement>, selected: number): void => {
    const next = mergeBand(committed, selected);
    if (next === committed) return;
    e.preventDefault();
    const root = e.currentTarget;
    const merged = bandSlot(root, selected);
    const absorbing = bandSlot(root, selected - 1);
    onChange(next, { kind: 'merge', index: selected });
    // Focusing a band selects it, so a merged band that held focus hands over both at once.
    if (absorbing && merged?.contains(activeNear(root))) absorbing.focus();
    else onSelectionChange?.(selected - 1);
  };

  const onRootKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const key = bandKey(e);
    if (key === null || fromNested(e)) return;
    if (isEditableTarget(e.target) || (focusedControlOwnsKey(e.nativeEvent) && !(e.target as Element).hasAttribute('data-range-edge'))) return;
    if (selectedIndex === null || selectedIndex === undefined) return;
    if (inputs.editing()) {
      e.preventDefault();
      return;
    }
    if (key === 'l') {
      if (!inputs.canLock) return;
      e.preventDefault();
      lockAt(selectedIndex);
      return;
    }
    if (key === 's') {
      if (selectedIndex >= committed.length) return;
      // The middle of the band as drawn, so on a log scale the halves look equal.
      const [from, to] = bandBounds(committed, selectedIndex, min, max);
      if (splitAt(fromUnit((toUnit(from) + toUnit(to)) / 2))) e.preventDefault();
      return;
    }
    mergeSelected(e, selectedIndex);
  };

  return { onTrackPointerDown, onBandPointerDown, onBandFocus, onBandClick, onBandContextMenu, onRootKeyDown };
}
