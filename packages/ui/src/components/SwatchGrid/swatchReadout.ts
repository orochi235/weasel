import { useRef, type FocusEvent } from 'react';
import type { SwatchGridOption } from './SwatchGrid';

/** The handlers that feed a palette's `onHoverChange`: each swatch's pointer and focus, and its root's blur and
 *  pointer leave. */
export interface SwatchReadout {
  enter: (option: SwatchGridOption) => void;
  leave: (option: SwatchGridOption) => void;
  focus: (option: SwatchGridOption) => void;
  /** On the palette's root: focus leaving it. */
  blur: (e: FocusEvent<HTMLElement>) => void;
  /** On the palette's root: the pointer leaving it, off whichever swatch it was over. */
  leaveAll: () => void;
}

/**
 * What a palette reports to `report`: the swatch under the pointer or the one holding focus, whichever moved last, and
 * the other once that one lets go, so the pointer leaving a swatch or focus leaving the palette shows what the other
 * still holds. `null` once neither holds one. Each change is reported once.
 */
export function useSwatchReadout(report: ((option: SwatchGridOption | null) => void) | undefined): SwatchReadout {
  const state = useRef({
    hovered: null as SwatchGridOption | null,
    focused: null as SwatchGridOption | null,
    byFocus: false,
    shown: undefined as SwatchGridOption | null | undefined,
  }).current;
  const tell = (): void => {
    const next = state.byFocus ? state.focused ?? state.hovered : state.hovered ?? state.focused;
    if (next === state.shown) return;
    state.shown = next;
    report?.(next);
  };
  return {
    enter: (o) => {
      state.hovered = o;
      state.byFocus = false;
      tell();
    },
    leave: (o) => {
      if (state.hovered !== o) return;
      state.hovered = null;
      tell();
    },
    focus: (o) => {
      state.focused = o;
      state.byFocus = true;
      tell();
    },
    blur: (e) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      state.focused = null;
      tell();
    },
    leaveAll: () => {
      state.hovered = null;
      tell();
    },
  };
}
