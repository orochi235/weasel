/**
 * Track DOM focus on a canvas (or any focusable host element). Returns the
 * live `focused` boolean, props to spread onto the focusable element, and a
 * stable `getFocused()` getter for use inside per-frame closures (notably
 * `RenderLayer.draw`, which is constructed once but called every frame).
 *
 * No Canvas/SceneCanvas integration. Consumers compose the hook with core's
 * `gateLayer` (or their own gate) to hide affordances when blurred.
 */
import { useCallback, useMemo, useRef, useState } from 'react';

/** Options for `useCanvasFocus`. */
export interface UseCanvasFocusOptions {
  /** Initial focus state. Default `false` — handles hidden until first click. */
  initial?: boolean;
  /** `tabIndex` to set on the focusable element. Default `0` (focusable in
   *  document tab order). Set to `-1` for programmatic-only focus. */
  tabIndex?: number;
}

/** What `useCanvasFocus` hands back: the focus state, the props that
 *  maintain it, and a getter for reading it from per-frame code. */
export interface UseCanvasFocusReturn {
  /** Live boolean — true when the element has DOM focus. Triggers re-renders
   *  when the focus state changes (set via React state). */
  focused: boolean;
  /** Spread onto the focusable element (e.g. the canvas). Includes
   *  `tabIndex`, `onFocus`, `onBlur`. A focus or blur bubbled from a
   *  child of the element is ignored: focus on a child is not focus on it. */
  focusProps: {
    tabIndex: number;
    onFocus: (event?: { target: EventTarget | null; currentTarget: EventTarget | null }) => void;
    onBlur: (event?: { target: EventTarget | null; currentTarget: EventTarget | null }) => void;
  };
  /** Stable getter for the live focused state. Use inside per-frame closures
   *  like `RenderLayer.draw`, where the layer is constructed once and
   *  reading `focused` directly would capture the value at construction
   *  time. The getter always returns the current value. */
  getFocused: () => boolean;
  /** Imperative focus / blur. Useful for tests and programmatic control. */
  setFocused: (next: boolean) => void;
}

/** Track DOM focus on the canvas, so chrome that should only show while the
 *  canvas is focused can be gated on it. */
export function useCanvasFocus(options: UseCanvasFocusOptions = {}): UseCanvasFocusReturn {
  const { initial = false, tabIndex = 0 } = options;
  const [focused, setFocusedState] = useState<boolean>(initial);
  // Every state change goes through a handler below that writes this first.
  const focusedRef = useRef<boolean>(initial);

  const onFocus = useCallback((event?: FocusTargets) => {
    if (event && !isOwn(event)) return;
    if (!focusedRef.current) {
      focusedRef.current = true;
      setFocusedState(true);
    }
  }, []);
  const onBlur = useCallback((event?: FocusTargets) => {
    if (event && !isOwn(event)) return;
    if (focusedRef.current) {
      focusedRef.current = false;
      setFocusedState(false);
    }
  }, []);
  const getFocused = useCallback(() => focusedRef.current, []);
  const setFocused = useCallback((next: boolean) => {
    if (focusedRef.current === next) return;
    focusedRef.current = next;
    setFocusedState(next);
  }, []);

  // Stable until tabIndex changes, so it can be spread onto memoized elements
  // without retriggering downstream effects.
  const focusProps = useMemo(() => ({ tabIndex, onFocus, onBlur }), [tabIndex, onFocus, onBlur]);

  return {
    focused,
    focusProps,
    getFocused,
    setFocused,
  };
}

type FocusTargets = { target: EventTarget | null; currentTarget: EventTarget | null };

const isOwn = (event: FocusTargets): boolean => event.target === event.currentTarget;
