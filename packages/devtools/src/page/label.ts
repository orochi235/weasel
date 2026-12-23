/** The name a panel lists a canvas under, and how a root hears it change. */

/** What `el`'s DOM says of its name: its own `aria-label` or id, and the nearest labeled ancestor's `aria-label`.
 *  `closest` stops at a shadow root, so both come from the tree `el` is in. */
function domLabel(el: HTMLElement): { own: string; ancestor: string } {
  return {
    own: el.getAttribute('aria-label') || el.id,
    ancestor: el.parentElement?.closest('[aria-label]')?.getAttribute('aria-label') || '',
  };
}

/** The name a panel lists `el`'s canvas under: its own `aria-label` or id, the nearest `<DevtoolsLabel>`'s
 *  value (`framed`), then the nearest labeled ancestor's `aria-label`. */
export function labelOf(el: HTMLElement | null, framed: string | null | undefined): string {
  const dom = el ? domLabel(el) : null;
  return dom?.own || framed || dom?.ancestor || '';
}

const domKey = (el: HTMLElement): string => {
  const { own, ancestor } = domLabel(el);
  return `${own}\u0000${ancestor}`;
};

const OBSERVED = { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label', 'id'] };

/** Call `listener` when what `el`'s DOM says of its name changes: an `aria-label` or `id` on it or an ancestor, or
 *  `el` moved under other ancestors, in its document or the shadow root it is in. Returns the stop. */
export function watchLabel(el: HTMLElement | null, listener: () => void): () => void {
  if (!el || typeof MutationObserver === 'undefined') return () => {};
  let key = domKey(el);
  let root: Node | null = null;
  const observer = new MutationObserver(() => {
    observe();
    const next = domKey(el);
    if (next === key) return;
    key = next;
    listener();
  });
  // The document hears `el` taken out of a shadow tree or put into one; the shadow root hears what happens inside.
  const observe = (): void => {
    const next = el.getRootNode();
    if (next === root) return;
    root = next;
    observer.disconnect();
    observer.observe(el.ownerDocument.documentElement, OBSERVED);
    if (next !== el.ownerDocument) observer.observe(next, OBSERVED);
  };
  observe();
  return () => observer.disconnect();
}
