const PRESSED = new Set<Element>();

/** Marks whether a pointer is down on a kit range, or on a thumb of a slider's track, from its press to its release. */
export function markPressed(range: Element, pressed: boolean): void {
  if (pressed) PRESSED.add(range);
  else PRESSED.delete(range);
}

export const rangeIsPressed = (range: Element | null): boolean => range !== null && PRESSED.has(range);

/** The range or slider track in `root`, or `root` itself, that a pointer is down on, the first pressed of several. Its
 *  drag may not have sent anything yet, and a control around it refuses its own steps from the press on. */
export function pressedRangeIn(root: Element | null): Element | null {
  if (root === null) return null;
  for (const range of PRESSED) if (root.contains(range)) return range;
  return null;
}
