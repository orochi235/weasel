import { act } from '@testing-library/react';

/** The middle of what a sweep reaches for `el`: the item marked with `data-sweep-index` around it, else `el`. */
function middleOf(el: Element): { x: number; y: number } {
  const r = (el.closest('[data-sweep-index]') ?? el).getBoundingClientRect();
  return { x: r.left + Math.min(8, r.width / 2), y: r.top + r.height / 2 };
}

/** Fires `type` at `target`, as the primary mouse at `at` with its button down; `init` adds to it, and a move says no
 *  button changed with `button: -1`. */
function fire(target: EventTarget, type: string, at: { x: number; y: number }, init: PointerEventInit): void {
  act(() => {
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: at.x, clientY: at.y, ...init,
    }));
  });
}

/** Fires `type` at whatever the page draws at `at`. */
function fireAt(type: string, at: { x: number; y: number }, init: PointerEventInit): void {
  const el = document.elementFromPoint(at.x, at.y);
  if (!el) throw new Error(`nothing is drawn at ${at.x}, ${at.y}`);
  fire(el, type, at, init);
}

/** A drag in real layout from the first of `path` through each of the others to the last, released there: a sweep
 *  across those switches. Each item is measured as the pointer reaches it, after what the events before did to the
 *  layout, and a move that fails still releases where the pointer last reached, so no gesture stays pressed. `init`
 *  adds to every event, `{ altKey: true }` for an Alt-drag. For browser tests. */
export function sweepAcross(path: readonly Element[], init: PointerEventInit = {}): void {
  const [first, ...rest] = path;
  if (!first) return;
  let at = middleOf(first);
  fireAt('pointerdown', at, init);
  try {
    for (const el of rest) {
      const next = middleOf(el);
      fireAt('pointermove', next, { button: -1, ...init });
      at = next;
    }
  } catch (error) {
    fire(document.elementFromPoint(at.x, at.y) ?? document, 'pointerup', at, { ...init, buttons: 0 });
    throw error;
  }
  fireAt('pointerup', at, { ...init, buttons: 0 });
}
