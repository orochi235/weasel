import type { MenuBarHandle } from './menuBarHandle';

/** Every mounted bar with a title to focus, across documents. */
const bars = new Set<MenuBarHandle>();

/** Counts `bar` among the bars F10 picks from, until the returned release runs. */
export function joinBars(bar: MenuBarHandle): () => void {
  bars.add(bar);
  return () => { bars.delete(bar); };
}

/**
 * The bar F10 focuses, of every bar mounted in `own`'s document: the one sharing the deepest ancestor with focus, so
 * the bar holding focus keeps it and a pane's bar answers from that pane's fields; the first in document order on a
 * tie. `own` when it alone is mounted or nothing has focus to measure from.
 */
export function barNearestFocus(own: MenuBarHandle): MenuBarHandle {
  const doc = own.element()?.ownerDocument;
  const active = doc?.activeElement;
  if (!doc || !active) return own;
  const up = new Map<Node, number>();
  for (let n: Node | null = active, i = 0; n; n = n.parentNode, i++) up.set(n, i);
  const mounted = [...bars].flatMap((bar) => {
    const el = bar.element();
    return el && el.ownerDocument === doc ? [{ bar, el }] : [];
  });
  mounted.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  let best = own;
  let bestRise = Infinity;
  for (const { bar, el } of mounted) {
    let n: Node | null = el;
    while (n && !up.has(n)) n = n.parentNode;
    const rise = n ? up.get(n)! : Infinity;
    if (rise < bestRise) {
      best = bar;
      bestRise = rise;
    }
  }
  return best;
}
