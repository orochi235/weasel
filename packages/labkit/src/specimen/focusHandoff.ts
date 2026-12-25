import { useCallback, useLayoutEffect, useRef } from 'react';

/** Where focus goes once the next commit has mounted it. */
type Target = () => HTMLElement | null | undefined;

/**
 * For a control its own action replaces with the one that reverses it: hand focus to that one once it has mounted.
 * Call the returned function from the action, before it changes state, with the element holding the activated
 * control and the way to find its replacement. It takes focus only where `from` held it as the action ran, so a
 * press that left focus elsewhere, a first mount, or a change made some other way moves nothing.
 */
export function useFocusHandoff(): (from: HTMLElement | null, to: Target) => void {
  const pending = useRef<Target | null>(null);
  // After every commit: the one that mounts the replacement is the one the action asked for.
  useLayoutEffect(() => {
    const to = pending.current;
    if (!to) return;
    pending.current = null;
    to()?.focus();
  });
  return useCallback((from, to) => {
    const active = from?.ownerDocument.activeElement;
    if (from && active && from.contains(active)) pending.current = to;
  }, []);
}
