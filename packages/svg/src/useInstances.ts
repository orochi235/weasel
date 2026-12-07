/** The `<use>` copies being drawn now, which what a copy reads walks through in place of the document's tree. */

/** The `<use>` elements being drawn now, outermost first: one met again is a reference cycle. */
const drawing: Element[] = [];
/** The element each of `drawing` references. */
const targets: Element[] = [];

/** Whether a `<use>` is being drawn: what is read now is a copy of its target, not the element. */
export const insideUse = (): boolean => drawing.length > 0;

/** Whether `use` is being drawn now, so drawing it again would be a reference cycle. */
export const isDrawingUse = (use: Element): boolean => drawing.includes(use);

/** Mark `use` as drawing `target` until {@link leaveUse}. */
export function enterUse(use: Element, target: Element): void {
  drawing.push(use);
  targets.push(target);
}

/** End the innermost {@link enterUse}. */
export function leaveUse(): void {
  drawing.pop();
  targets.pop();
}

/** `el`'s parent as the copy being drawn inherits: the `<use>` drawing it, for the element a `<use>` references. */
export function instanceParentOf(el: Element): Element | null {
  const at = targets.lastIndexOf(el);
  return at >= 0 ? drawing[at] : el.parentElement;
}
