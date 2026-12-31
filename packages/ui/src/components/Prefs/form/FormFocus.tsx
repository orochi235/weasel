import { Component, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { activeNear, focusIsNowhere } from '../../../focusNear';
import { isHtmlElement } from '../../../isHtmlElement';
import { NOTE_ATTR } from '../row/RowNote';
import { drawnBy, PATH_ATTR } from '../schemaReads/selection';
import { makeStandIn, putStandIn, type Beside } from '../drag/standIn';

const ROW = `[data-pref-leaf][${PATH_ATTR}]`;
const CONTROLS = 'input, select, textarea, button, [tabindex]:not([tabindex="-1"])';

const isOff = (el: Element): boolean => el.matches(':disabled') || el.closest('[aria-disabled="true"], [inert]') !== null;

/** The rows a form draws, in order. */
const rowsOf = (form: Element): HTMLElement[] =>
  drawnBy(form, ROW).filter(isHtmlElement);

/** The first control of `row` a press or a key edits its value with: none of its label's, nor its note's. */
function controlOf(row: Element): HTMLElement | undefined {
  return [...row.querySelectorAll(CONTROLS)].filter(isHtmlElement).find((el) =>
    !isOff(el) && el.tabIndex >= 0 && !el.closest(`[${NOTE_ATTR}]`) && el.closest('[data-property-row]')?.firstElementChild?.contains(el) !== true);
}

/** What had focus in a form before an update. */
interface Held {
  el: HTMLElement;
  /** The row it was in. */
  path: string | null;
  /** What the form draws ahead of that row, or of the control where it is in none, the nearest first: rows, and the controls in
   *  no row. A row is known by its path too, since the update may draw it as another element. */
  before: readonly { el: Element; path: string | null }[];
  off: boolean;
  /** It was on a name in the row's note, which this update may put another name in. */
  left: boolean;
}

const isPast = (el: Element, from: Element): boolean => (from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

/** What `form` draws ahead of `el`, the nearest first: its rows, and the controls in none. */
const aheadOf = (form: Element, el: Element): Held['before'] =>
  [...form.querySelectorAll(`${ROW}, ${CONTROLS}`)].filter((each) => {
    const row = each.parentElement?.closest(ROW);
    return isPast(el, each) && !each.contains(el) && !(row && form.contains(row) && !row.contains(el));
  }).map((each) => ({ el: each, path: each.matches(ROW) ? each.getAttribute(PATH_ATTR) : null })).reverse();

/** Where in `form` the control of `place` stood: the element drawn there, and the side of it that Tab goes on from. */
function besideOf(form: HTMLElement, { el, path, before, left }: Held, isBack: boolean): Beside {
  const rows = new Map(rowsOf(form).reverse().map((each) => [each.getAttribute(PATH_ATTR), each]));
  const row = path === null ? undefined : rows.get(path);
  const side = isBack ? 'before' : 'after';
  // Shift+Tab goes to another field of the row, but never into one with nothing left to edit.
  if (!left && form.contains(el)) return { at: isBack && row && !controlOf(row) ? row : el, side };
  if (row) return { at: row, side };
  const ahead = before.map((each) => (form.contains(each.el) ? each.el : each.path === null ? undefined : rows.get(each.path)));
  return { at: ahead.find((each) => each !== undefined), side: 'after' };
}

/** What holds focus while a Tab from the root is handled: an element where the control of `place` stood. */
interface TabHold {
  standIn: HTMLElement;
  place: Held;
  isBack: boolean;
}

/** Props for {@link FormFocus}. */
export interface FormFocusProps {
  /** The form's root element, whose focus this keeps. */
  root: RefObject<HTMLElement | null>;
  /** The form edits a scope or a layer; one that does neither is left alone. */
  keeps: boolean;
  /** Names the scope and the layer. */
  target: string | undefined;
  /** The path of the row a name was last pressed in, which the form left for another scope or layer. Taken here. */
  leftFrom: RefObject<string | null>;
  children?: ReactNode;
}

/**
 * Keeps keyboard focus through a change of what a form edits, and through a row's control being disabled. It stays on the
 * control it is on, or goes to the same row's where that control is another element now; where the row is gone, or its
 * control takes no input, it goes to the form's root, from which {@link tabFrom} goes on from where the row was.
 */
export class FormFocus extends Component<FormFocusProps, object, Held | TabHold | null> {
  /** What had focus before the root took it, which Tab goes on from. */
  private place: Held | null = null;
  /** The Tab being handled. */
  private tab: TabHold | null = null;

  override getSnapshotBeforeUpdate(was: FormFocusProps): Held | TabHold | null {
    const form = this.props.root.current;
    if (!form || !this.props.keeps || !was.keeps) return null;
    const { leftFrom } = this.props;
    const el = activeNear(form);
    const isInside = isHtmlElement(el) && el !== form && form.contains(el);
    const pressed = was.target === this.props.target ? null : leftFrom.current;
    if (pressed !== null) leftFrom.current = null;
    if (this.tab && el === this.tab.standIn) return this.tab;
    // An app may turn a name down, or answer late, and focus has gone on from it by then.
    const isOnName = focusIsNowhere(form) || (isHtmlElement(el) && el.closest(`[${NOTE_ATTR}], [role="menu"]`) !== null);
    const left = isOnName ? pressed : null;
    // A name picked from a menu had focus in the menu, which is drawn outside the form.
    if (!isInside && left === null) return null;
    const rows = rowsOf(form);
    const row = left === null ? rows.find((each) => each.contains(el)) : rows.find((each) => each.getAttribute(PATH_ATTR) === left);
    const stood = row ?? (isInside ? el : null);
    return { el: el as HTMLElement, path: row?.getAttribute(PATH_ATTR) ?? null, before: stood ? aheadOf(form, stood) : [], off: isInside && isOff(el), left: left !== null };
  }

  override componentDidUpdate(_was: FormFocusProps, _state: object, held: Held | TabHold | null): void {
    const form = this.props.root.current;
    if (!form || !held) return;
    if ('standIn' in held) {
      // The key's move is still to come, from the same place as it is drawn now: the update may have taken the element with
      // the row it was in, or drawn the row again after it. A handler that moved focus somewhere of its own has the last word.
      const isStill = activeNear(form) === held.standIn || focusIsNowhere(form);
      if (isStill) putStandIn(held.standIn, form, besideOf(form, held.place, held.isBack));
      return;
    }
    const { el, path, off, left } = held;
    const isHere = el.isConnected && form.contains(el);
    if (!left && isHere && (off || !isOff(el))) return;
    // A handler that moved focus somewhere of its own has the last word.
    if (!left && !isHere && !focusIsNowhere(form)) return;
    const row = path === null ? undefined : rowsOf(form).find((each) => each.getAttribute(PATH_ATTR) === path);
    const control = row && !(isHere && !left) ? controlOf(row) : undefined;
    if (control) {
      control.focus({ preventScroll: true });
      return;
    }
    this.stand(form, held);
  }

  /** Focus left something in the form: the place it stood in, where that was the root. A window that loses focus keeps it. */
  readonly left = (): void => {
    const form = this.props.root.current;
    if (form && activeNear(form) !== form) this.place = null;
  };

  /** Focuses the root, standing at `place`. */
  private stand(form: HTMLElement, place: Held): void {
    form.focus({ preventScroll: true });
    // A control still in the page loses focus to the root here, and `left` hears it.
    if (activeNear(form) === form) this.place = place;
  }

  /**
   * Tab from the root goes on from where the control that had focus stood. An element put there holds focus while the key is
   * handled, so the browser, or the focus trap of a dialog around the form, makes the move by its own order.
   */
  readonly tabFrom = (e: KeyboardEvent): void => {
    const form = this.props.root.current;
    const { place } = this;
    if (e.key !== 'Tab' || !form || e.target !== form || !place) return;
    const tab: TabHold = { standIn: makeStandIn(form.ownerDocument), place, isBack: e.shiftKey };
    this.tab = tab;
    putStandIn(tab.standIn, form, besideOf(form, place, tab.isBack));
    // The move is made once every handler of the key has run. Something may have kept the key for itself.
    setTimeout(() => {
      // An update in between may have drawn another root.
      const now = this.props.root.current;
      const isLeft = activeNear(tab.standIn) === tab.standIn && tab.standIn.ownerDocument.hasFocus();
      if (isLeft && now) this.stand(now, place);
      tab.standIn.remove();
      if (this.tab === tab) this.tab = null;
    }, 0);
  };

  override render(): ReactNode {
    return this.props.children;
  }
}
