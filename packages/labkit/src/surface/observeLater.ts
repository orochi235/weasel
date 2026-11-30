/**
 * Has `observer` watch `el` from the next task on. A commit can run inside another observer's delivery: windease
 * renders a zone's panes from its own callback, and the lab's lazy loupe can land in that render. An element observed
 * there that is no deeper than the element being delivered is skipped, which Chrome raises as a ResizeObserver loop.
 * A task never runs inside a delivery. Returns the function that stops watching, whether or not it has started.
 */
export function observeLater(observer: ResizeObserver, el: Element): () => void {
  const start = setTimeout(() => observer.observe(el), 0);
  return () => {
    clearTimeout(start);
    observer.unobserve(el);
  };
}
