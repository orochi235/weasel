import { pressedElementOf } from '@weasel-js/gestures';
import { rootOf } from '../../focusNear';
import { viewOf } from './menuDom';

/** Capture input in each menu surface, resolving closed-root retargeting before reporting it. */
export function observeMenuInput<K extends keyof WindowEventMap>(
  elements: readonly (Element | null | undefined)[],
  type: K,
  report: (event: WindowEventMap[K], target: EventTarget | null) => void,
): () => void {
  const roots = new Set<ShadowRoot>();
  const windows = new Set<Window>();
  for (const el of elements) {
    if (!el) continue;
    windows.add(viewOf(el));
    for (let root = rootOf(el); 'host' in root; root = rootOf(root.host)) {
      if (root.mode === 'closed') roots.add(root);
    }
  }
  const hosts = new Set([...roots].map((root) => root.host));
  const seen = new WeakSet<Event>();
  const pending = new Map<Event, ReturnType<typeof setTimeout>>();
  const listener = (event: Event) => {
    if (seen.has(event)) return;
    const target = pressedElementOf(event);
    const timer = pending.get(event);
    if (timer !== undefined) clearTimeout(timer);
    pending.delete(event);
    const deliver = () => {
      pending.delete(event);
      seen.add(event);
      report(event as WindowEventMap[K], target);
    };
    if (event.composed && hosts.has(target as Element)) {
      // The host itself can also be the target, so keep a fallback if no deeper listener sees the event.
      pending.set(event, setTimeout(deliver, 0));
    } else deliver();
  };
  const surfaces: EventTarget[] = [...windows, ...roots];
  for (const surface of surfaces) surface.addEventListener(type, listener, { capture: true, passive: type === 'wheel' });
  return () => {
    for (const surface of surfaces) surface.removeEventListener(type, listener, true);
    for (const timer of pending.values()) clearTimeout(timer);
    pending.clear();
  };
}
