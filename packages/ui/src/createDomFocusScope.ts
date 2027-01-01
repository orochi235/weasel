import { tabBefore, tabSort, tabStep } from '@weasel-js/ui-input';
import { type FocusScope, type FocusScopeOptions } from '@weasel-js/ui-logic';
import { drawnParentOf } from './drawnParentOf';
import { activeNear, rootOf } from './focusNear';
import { isHtmlElement } from './isHtmlElement';
import { isRendered } from './isRendered';

const EDITABLE = '[contenteditable]';
/** Matches every element that may take a Tab stop; {@link isTabbable} says whether one does. */
export const TABBABLE = `a[href], area[href], button, input, select, textarea, iframe, summary, audio[controls], video[controls], [tabindex], ${EDITABLE}`;


const closedAbove = (el: Element): Element | null => el.parentElement?.closest('details:not([open])') ?? null;

/** Whether a closed `<details>` hides `el`: everything in one but its own summary, and never the details itself. */
const inClosedDetails = (el: HTMLElement): boolean => {
  for (let d = closedAbove(el); d; d = closedAbove(d)) {
    if (!d.querySelector(':scope > summary')?.contains(el)) return true;
  }
  return false;
};

const editability = (el: Element): boolean | undefined => {
  const value = el.getAttribute('contenteditable')?.toLowerCase();
  if (value === '' || value === 'true' || value === 'plaintext-only') return true;
  if (value === 'false') return false;
  return undefined;
};

const isEditingHost = (el: HTMLElement): boolean => {
  if (editability(el) !== true) return false;
  for (let parent = el.parentElement?.closest(EDITABLE); parent; parent = parent.parentElement?.closest(EDITABLE)) {
    const editable = editability(parent);
    if (editable !== undefined) return !editable;
  }
  return true;
};

/** A player showing its controls and an editing host take a Tab stop, though `tabIndex` reads -1 for either with
 *  no `tabindex`. */
const tabIndexOf = (el: HTMLElement): number => {
  if (el.hasAttribute('tabindex')) return el.tabIndex;
  return el.matches('audio[controls], video[controls]') || isEditingHost(el) ? 0 : el.tabIndex;
};

const isInert = (el: Element): boolean => {
  for (let at: Element | null = el; at; at = drawnParentOf(at)) {
    if (at.hasAttribute('inert')) return true;
  }
  return false;
};

/** Whether Tab stops on `el`: it is focusable by Tab, enabled, rendered, and under nothing hidden, inert or closed. */
export const isTabbable = (el: HTMLElement): boolean =>
  tabIndexOf(el) >= 0 && !el.matches(':disabled') && el.closest('[hidden]') === null && !isInert(el)
  && (el as HTMLInputElement).type !== 'hidden' && !inClosedDetails(el) && isRendered(el);

/** The place a positive `tabindex` declares in tab order, as `tabSort` reads it. */
const placeOf = (el: HTMLElement): number | undefined => (el.tabIndex > 0 ? el.tabIndex : undefined);

/** `els`, in tab order, with each named radio group down to the one radio Tab stops on: the checked one, else the
 *  first in tab order going forward and the last going back, as Shift+Tab enters it. */
function oneRadioPerGroup(els: readonly HTMLElement[], direction: 'next' | 'prev'): HTMLElement[] {
  const groups = new Map<HTMLFormElement | null, Map<string, HTMLInputElement>>();
  for (const el of direction === 'next' ? els : [...els].reverse()) {
    if (el.localName !== 'input') continue;
    const radio = el as HTMLInputElement;
    if (radio.type !== 'radio' || radio.name === '') continue;
    let names = groups.get(radio.form);
    if (!names) groups.set(radio.form, names = new Map());
    if (radio.checked || !names.has(radio.name)) names.set(radio.name, radio);
  }
  return els.filter((el) => {
    if (el.localName !== 'input') return true;
    const radio = el as HTMLInputElement;
    return radio.type !== 'radio' || radio.name === '' || groups.get(radio.form)?.get(radio.name) === radio;
  });
}

const follows = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
const inTabOrder = tabBefore(placeOf, follows);

/** Focus the next tab stop in the element's root, or the closest preceding one. */
export function focusBeside(el: HTMLElement): void {
  const root = rootOf(el);
  const menuPanel = '[role="menu"][data-weasel-overlay]';
  const parentMenu = el.closest(menuPanel);
  const candidates = [...root.querySelectorAll(TABBABLE)].filter(isHtmlElement).filter((candidate) =>
    candidate !== el && candidate.closest(menuPanel) === parentMenu && isTabbable(candidate));
  const after = candidates.filter((candidate) => follows(el, candidate));
  const before = candidates.filter((candidate) => follows(candidate, el)).reverse();
  for (const candidate of [...after, ...before]) {
    candidate.focus();
    if (root.activeElement === candidate) return;
  }
}

/**
 * Keyboard focus inside `root` as a headless `FocusScope`, the contract a HUD's widget focus answers too. Its
 * targets are the HTML elements under `root`, so an SVG element with a `tabindex` is not one; Tab order is the browser's — a positive `tabindex` first, ascending, then
 * document order — over those not disabled, hidden, inert, unrendered (`display: none`, `visibility: hidden`) or
 * in a closed `<details>`, and one radio per named group: its checked one, else the first, or the last going back. Holds no state: it reads and moves the DOM's own focus.
 */
export function createDomFocusScope(root: HTMLElement): FocusScope<HTMLElement> {
  const isTarget = (value: unknown): value is HTMLElement => isHtmlElement(value) && root.contains(value);
  const focusedIn = (): HTMLElement | null => {
    const active = activeNear(root);
    return isTarget(active) ? active : null;
  };
  const focusEl = (el: HTMLElement, visible: boolean): boolean => {
    el.focus({ focusVisible: visible });
    return activeNear(root) === el;
  };
  const orderFor = (direction: 'next' | 'prev') => {
    const local = [...root.querySelectorAll(TABBABLE)].filter(isHtmlElement).filter(isTabbable);
    if (!local.some((el) => el.localName === 'input' && (el as HTMLInputElement).type === 'radio')) {
      return tabSort(local, placeOf);
    }
    const outside = [...rootOf(root).querySelectorAll('input')].filter(isHtmlElement).filter((el) =>
      !root.contains(el) && (el as HTMLInputElement).type === 'radio' && isTabbable(el));
    const ordered = [...local, ...outside].sort((a, b) => a === b ? 0 : inTabOrder(a, b) ? -1 : 1);
    return oneRadioPerGroup(ordered, direction).filter(isTarget);
  };

  return {
    get focused() { return focusedIn(); },
    get focusVisible() {
      const f = focusedIn();
      try { return f?.matches(':focus-visible') ?? false; } catch { return false; }
    },
    focus(target: HTMLElement | null, options?: FocusScopeOptions) {
      if (target === null) { focusedIn()?.blur(); return false; }
      return root.contains(target) && focusEl(target, options?.visible ?? false);
    },
    // A target that will not take focus is passed over, as Tab passes it, so what comes back is what `focused` reads.
    moveFocus(direction, options) {
      const from = focusedIn();
      const order = orderFor(direction);
      for (let next = tabStep(order, from, direction, inTabOrder); next; next = tabStep(order, next, direction)) {
        if (focusEl(next, options?.visible ?? true)) return next;
      }
      focusedIn()?.blur();
      return null;
    },
    tabOrder: (direction = 'next') => orderFor(direction),
    subscribeFocus(fn) {
      const onIn = (e: FocusEvent) => { if (isTarget(e.target)) fn(e.target); };
      const onOut = (e: FocusEvent) => {
        if (isTarget(e.target) && !isTarget(e.relatedTarget)) fn(null);
      };
      root.addEventListener('focusin', onIn);
      root.addEventListener('focusout', onOut);
      return () => {
        root.removeEventListener('focusin', onIn);
        root.removeEventListener('focusout', onOut);
      };
    },
  };
}
