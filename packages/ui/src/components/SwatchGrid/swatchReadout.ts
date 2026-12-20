import { useLayoutEffect, useRef, type FocusEvent } from 'react';
import type { SwatchGridOption } from './SwatchGrid';

/** The handlers that feed a palette's `onHoverChange`: each swatch's pointer and focus, with its button, and its root's
 *  blur and pointer leave. */
export interface SwatchReadout {
  enter: (option: SwatchGridOption, button: HTMLElement) => void;
  leave: (button: HTMLElement) => void;
  focus: (option: SwatchGridOption, button: HTMLElement) => void;
  /** On the palette's root: focus leaving a swatch, or anything else in it. */
  blur: (e: FocusEvent<HTMLElement>) => void;
  /** On the palette's root: the pointer leaving it, off whichever swatch it was over. */
  leaveAll: () => void;
}

/** A swatch the pointer or focus is on. Told apart by its button, since a render may rebuild every option. */
interface Held {
  button: HTMLElement;
  option: SwatchGridOption;
}

/**
 * What a palette whose own buttons are `swatches()` reports to `report`: the swatch under the pointer or the one holding focus, whichever moved last, and
 * the other once that one lets go, so the pointer leaving a swatch or focus leaving the palette shows what the other
 * still holds. `null` once neither holds one, a swatch removed with no blur or pointer leave included. Each change is
 * reported once.
 */
export function useSwatchReadout(
  report: ((option: SwatchGridOption | null) => void) | undefined, swatches: () => HTMLElement[],
): SwatchReadout {
  const state = useRef({
    hovered: null as Held | null,
    focused: null as Held | null,
    byFocus: false,
    shown: undefined as HTMLElement | null | undefined,
  }).current;
  const tell = (): void => {
    const next = state.byFocus ? state.focused ?? state.hovered : state.hovered ?? state.focused;
    const button = next?.button ?? null;
    if (button === state.shown) return;
    state.shown = button;
    report?.(next?.option ?? null);
  };
  useLayoutEffect(() => {
    const gone = (held: Held | null): boolean => held !== null && !held.button.isConnected;
    if (!gone(state.hovered) && !gone(state.focused)) return;
    if (gone(state.hovered)) state.hovered = null;
    if (gone(state.focused)) state.focused = null;
    tell();
  });
  return {
    enter: (option, button) => {
      state.hovered = { button, option };
      state.byFocus = false;
      tell();
    },
    leave: (button) => {
      if (state.hovered?.button !== button) return;
      state.hovered = null;
      tell();
    },
    focus: (option, button) => {
      state.focused = { button, option };
      state.byFocus = true;
      tell();
    },
    blur: (e) => {
      // Focus on its way to another swatch is reported as it lands there; anywhere else, a lead included, holds none.
      if (swatches().some((button) => button === e.relatedTarget)) return;
      state.focused = null;
      tell();
    },
    leaveAll: () => {
      state.hovered = null;
      tell();
    },
  };
}
