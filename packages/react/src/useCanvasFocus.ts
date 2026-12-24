/**
 * Track DOM focus on a canvas (or any focusable host element). Returns the
 * live `focused` boolean, props to spread onto the focusable element, and a
 * stable `getFocused()` getter for use inside per-frame closures (notably
 * `RenderLayer.draw`, which is constructed once but called every frame).
 *
 * No Canvas/SceneCanvas integration. Consumers compose the hook with core's
 * `gateLayer` (or their own gate) to hide affordances when blurred.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rootsOf, watchRoots } from './elementRoots';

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
   *  child of the element is ignored: focus on a child is not focus on it.
   *  Nor is focus inside its open shadow root. A closed one cannot be looked
   *  into, so focus inside it counts as focus on the element. */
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

  const unwatch = useRef<(() => void) | null>(null);
  const elementRef = useRef<Element | null>(null);
  const stopWatching = useCallback(() => {
    unwatch.current?.();
    unwatch.current = null;
  }, []);

  const show = useCallback((next: boolean) => {
    if (focusedRef.current === next) return;
    focusedRef.current = next;
    setFocusedState(next);
  }, []);
  const change = useCallback((next: boolean) => {
    if (!next) {
      elementRef.current = null;
      stopWatching();
    }
    show(next);
  }, [show, stopWatching]);
  /** Follows `elementRef`'s element until focus leaves it and its shadow tree. */
  const watch = useCallback(() => {
    stopWatching();
    const element = elementRef.current;
    if (!element) return;
    const check = () => {
      if (elementRef.current !== element) return;
      if (isActive(element)) show(!shadowHoldsFocus(element));
      else change(false);
    };
    check();
    if (elementRef.current !== element) return;
    const unwatchRoots = watchRoots(rootsOf(element), check);
    const unwatchShadow = watchShadowFocus(element, show);
    unwatch.current = () => { unwatchRoots(); unwatchShadow(); };
  }, [change, show, stopWatching]);

  const onFocus = useCallback((event?: FocusTargets) => {
    if (event && !isOwn(event)) return;
    const element = event ? elementOf(event.currentTarget) : null;
    show(!element || !shadowHoldsFocus(element));
    if (element && element !== elementRef.current) {
      elementRef.current = element;
      watch();
    }
  }, [show, watch]);
  const onBlur = useCallback((event?: FocusTargets) => {
    if (event && !isOwn(event)) return;
    change(false);
  }, [change]);
  const getFocused = useCallback(() => focusedRef.current, []);
  const setFocused = useCallback((next: boolean) => change(next), [change]);
  useEffect(() => {
    watch();
    return stopWatching;
  }, [stopWatching, watch]);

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

const elementOf = (target: EventTarget | null): Element | null =>
  target !== null && typeof (target as Node).getRootNode === 'function' ? (target as Element) : null;

/** Whether focus is on `element` or in its shadow tree, which its root cannot tell apart. */
const isActive = (element: Element): boolean =>
  element.isConnected && (element.getRootNode() as Document | ShadowRoot).activeElement === element;

/** Whether focus is on something inside `element`'s open shadow root rather than on `element`. */
const shadowHoldsFocus = (element: Element): boolean => Boolean(element.shadowRoot?.activeElement);

/** Reports focus moving between `element` and its open shadow tree, a move `element` itself gets no event for. */
function watchShadowFocus(element: Element, onOwnFocus: (own: boolean) => void): () => void {
  const root = element.shadowRoot;
  if (!root) return () => {};
  const onIn = () => onOwnFocus(false);
  // Focus has left the tree and not yet arrived, so only the event knows where it goes.
  const onOut = (event: Event) => onOwnFocus((event as FocusEvent).relatedTarget === element);
  root.addEventListener('focusin', onIn);
  root.addEventListener('focusout', onOut);
  return () => {
    root.removeEventListener('focusin', onIn);
    root.removeEventListener('focusout', onOut);
  };
}
