import { useEffect, useState } from 'react';
import { containsComposed, isApplePlatform, isNode } from '@weasel-js/gestures';

const MODIFIER_CODE = /^(Shift|Control|Alt|Meta)(Left|Right)$/;

/** The window `on` lives in: its own document's for a node, itself for a window, this one otherwise. */
function windowOf(on: EventTarget): Window | null {
  if (isNode(on)) return (on.ownerDocument ?? (on as Document)).defaultView;
  if ((on as Window).window === on) return on as Window;
  return typeof window === 'undefined' ? null : window;
}

/**
 * The `KeyboardEvent.code`s of the keys held down on `target` (the window by default), for a
 * `KeyDiagram`'s `held`. Losing focus lets go of every key, since their key-ups go elsewhere; a target in another
 * window, as a popout's, loses it with that window.
 */
export function useHeldKeys(target?: EventTarget | null): ReadonlySet<string> {
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    const on = target === undefined ? (typeof window === 'undefined' ? null : window) : target;
    if (!on) return;
    const down = (e: Event) => {
      // A repeat counts too: it is the first key-down heard for a key held before tracking began.
      const { code } = e as KeyboardEvent;
      if (!code) return;
      setHeld((prev) => (prev.has(code) ? prev : new Set(prev).add(code)));
    };
    const apple = isApplePlatform();
    const up = (e: Event) => {
      const { code } = e as KeyboardEvent;
      setHeld((prev) => {
        const next = new Set(prev);
        next.delete(code);
        // macOS sends no key-up for a key released while Command is down, so letting go of the last Command
        // lets go of everything but the other modifiers, whether or not Command's key-down was seen.
        const lastMeta = !next.has('MetaLeft') && !next.has('MetaRight');
        if (apple && code.startsWith('Meta') && lastMeta) for (const c of prev) if (!MODIFIER_CODE.test(c)) next.delete(c);
        return next.size === prev.size ? prev : next;
      });
    };
    const clear = () => setHeld((prev) => (prev.size === 0 ? prev : new Set()));
    // Focus leaving an element target sends the key-ups to wherever it went.
    const left = (e: Event) => {
      const to = (e as FocusEvent).relatedTarget;
      if (!(isNode(on) && isNode(to) && containsComposed(on, to))) clear();
    };
    const view = windowOf(on);
    // Captured, so a handler under the target that stops an event's propagation cannot hide it.
    on.addEventListener('keydown', down, true);
    on.addEventListener('keyup', up, true);
    if (on !== view) {
      on.addEventListener('focusout', left, true);
      view?.addEventListener('keyup', up, true);
    }
    view?.addEventListener('blur', clear);
    return () => {
      on.removeEventListener('keydown', down, true);
      on.removeEventListener('keyup', up, true);
      on.removeEventListener('focusout', left, true);
      if (on !== view) view?.removeEventListener('keyup', up, true);
      view?.removeEventListener('blur', clear);
      clear();
    };
  }, [target]);
  return held;
}
