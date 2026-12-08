const claimed = new WeakSet<Event>();

/**
 * Take an Escape keydown for one drag, keeping it from the page: false, doing nothing, when another drag already
 * took it, since `stopPropagation` still lets every other listener on the same window run. One press backs out of
 * one drag.
 */
export function claimEscape(e: KeyboardEvent): boolean {
  if (claimed.has(e)) return false;
  claimed.add(e);
  e.preventDefault();
  e.stopPropagation();
  return true;
}
