/**
 * Does the press report button state at all?
 *
 * Synthesized events routinely carry `buttons: 0`, or nothing. Reading a
 * missed release out of those would end every such press on its first move, so
 * a press that reports no buttons disarms {@link isMissedRelease} entirely.
 */
export function reportsButtons(down: { buttons?: number }): boolean {
  return !!down.buttons;
}

/**
 * A move no longer holding any button the press held is the release the document never saw — the pointer
 * came up over another window, a native drag, or an element that swallowed it, or the pressing button came up
 * while another was still held, which browsers report as a move. Only ask this when {@link reportsButtons} was
 * true for the press.
 */
export function isMissedRelease(move: { buttons?: number }, down: { buttons?: number }): boolean {
  return typeof move.buttons === 'number' && (move.buttons & (down.buttons ?? 0)) === 0;
}
