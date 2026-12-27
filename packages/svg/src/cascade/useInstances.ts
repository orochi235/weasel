/** The `<use>` copies being drawn now, which what a copy reads walks through in place of the document's tree. */

/** The `<use>` elements being drawn now, outermost first: one met again is a reference cycle. */
const drawing: Element[] = [];
/** The element each of `drawing` references. */
const targets: Element[] = [];

/** Whether a `<use>` is being drawn: what is read now is a copy of its target, not the element. */
export const insideUse = (): boolean => drawing.length > 0;

/** Whether `use` is being drawn now, so drawing it again would be a reference cycle. */
const isDrawingUse = (use: Element): boolean => drawing.includes(use);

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
  return drawingUseOf(el) ?? el.parentElement;
}

/** The `<use>` drawing `target` now, if one is: the copy it draws is sized by it. */
export function drawingUseOf(target: Element): Element | null {
  const at = targets.lastIndexOf(target);
  return at >= 0 ? drawing[at]! : null;
}

/** Whether `use` drawing `target` would draw itself again. */
export const isUseCycle = (use: Element, target: Element): boolean => isDrawingUse(use) || target.contains(use) || isInstanceAncestor(target, use);

/** Whether referencing `target` would put an element above itself in the instance tree. */
function isInstanceAncestor(target: Element, use: Element): boolean {
  if (!insideUse()) return false;
  for (let at: Element | null = use; at; at = instanceParentOf(at)) {
    if (at === target) return true;
  }
  return false;
}
