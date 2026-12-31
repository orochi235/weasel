import { activeNear } from '../../../focusNear';

/** A place in a form: the element drawn there, and the side of it that Tab goes on from. With no element, the form's start. */
export interface Beside {
  at: Element | undefined;
  side: 'before' | 'after';
}

/**
 * An empty element to hold focus where a control stood while a Tab is handled, so the browser, or the focus trap of a dialog
 * around the form, moves focus on from there by its own order. Whoever makes one removes it.
 */
export function makeStandIn(doc: Document): HTMLElement {
  const standIn = doc.createElement('span');
  standIn.tabIndex = -1;
  standIn.style.position = 'absolute';
  // The reader never stopped here, so the row it is in isn't one they picked.
  standIn.addEventListener('focusin', (focus) => focus.stopPropagation());
  return standIn;
}

/** Puts `standIn` at `beside` in `form`, and focuses it. One that holds focus there already is left as it is. */
export function putStandIn(standIn: HTMLElement, form: HTMLElement, { at, side }: Beside): void {
  const holds = (): boolean => activeNear(form) === standIn;
  const there = at ? (side === 'after' ? at.nextSibling : at.previousSibling) : form.firstChild;
  if (there === standIn && holds()) return;
  const stand = (put: () => void): boolean => {
    put();
    standIn.focus({ preventScroll: true });
    return holds();
  };
  // What is inert or hidden takes no focus, nor does anything in it.
  for (let to: Element | null = at ?? null; to && to !== form; to = to.parentElement) {
    const beside = to;
    if (stand(() => beside[side](standIn))) return;
  }
  stand(() => form.prepend(standIn));
}
