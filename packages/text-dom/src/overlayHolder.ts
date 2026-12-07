/**
 * Which overlays end in a caret holder: a line feed kept after a trailing break so the browser draws the empty last
 * line, which is not the node's text. Every writer reads it here, so a lone CR before the holder is not taken for
 * the CR of a CRLF.
 */

const held = new WeakSet<Element>();

/** Note whether a line feed `overlay`'s text ends in is the caret holder. */
export function markHolder(overlay: Element, on: boolean): void {
  if (on) held.add(overlay);
  else held.delete(overlay);
}

/** Whether `text`, the whole of what `overlay` shows, ends in its caret holder. */
export function endsInHolder(overlay: Element, text: string): boolean {
  return held.has(overlay) && text.endsWith('\n');
}
