import { Component, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createDomFocusScope } from '../../createDomFocusScope';
import { activeNear, focusIsNowhere, rootOf } from '../../focusNear';
import { isHtmlElement } from '../../isHtmlElement';
import { NOTE_ATTR } from './RowNote';
import { drawnBy, PATH_ATTR } from './selection';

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
  /** The rows up to and including that one, the nearest first. */
  before: readonly HTMLElement[];
  off: boolean;
  /** It was on a name in the row's note, which this update may put another name in. */
  left: boolean;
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
export class FormFocus extends Component<FormFocusProps, object, Held | null> {
  /** Where the root's focus stands among its rows: Tab goes on after `after`, or before them all, and Shift+Tab before `row`,
   *  the one that had focus. Where that row is gone, `after` is the row before it, which Shift+Tab goes into. */
  private place: { after: HTMLElement | null; row: HTMLElement | null } | null = null;

  override getSnapshotBeforeUpdate(was: FormFocusProps): Held | null {
    const form = this.props.root.current;
    if (!form || !this.props.keeps || !was.keeps) return null;
    const { leftFrom } = this.props;
    const el = activeNear(form);
    const isInside = isHtmlElement(el) && el !== form && form.contains(el);
    const pressed = was.target === this.props.target ? null : leftFrom.current;
    if (pressed !== null) leftFrom.current = null;
    // An app may turn a name down, or answer late, and focus has gone on from it by then.
    const isOnName = focusIsNowhere(form) || (isHtmlElement(el) && el.closest(`[${NOTE_ATTR}], [role="menu"]`) !== null);
    const left = isOnName ? pressed : null;
    // A name picked from a menu had focus in the menu, which is drawn outside the form.
    if (!isInside && left === null) return null;
    const rows = rowsOf(form);
    const row = left === null ? rows.find((each) => each.contains(el)) : rows.find((each) => each.getAttribute(PATH_ATTR) === left);
    const before = row ? rows.slice(0, rows.indexOf(row) + 1).reverse() : [];
    return { el: el as HTMLElement, path: row?.getAttribute(PATH_ATTR) ?? null, before, off: isInside && isOff(el), left: left !== null };
  }

  override componentDidUpdate(_was: FormFocusProps, _state: object, held: Held | null): void {
    const form = this.props.root.current;
    if (!form || !held) return;
    const { el, path, before, off, left } = held;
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
    const place = isHere && !left ? { after: el, row: row ?? el } : { after: row ?? before.find((each) => form.contains(each)) ?? null, row: row ?? null };
    form.focus({ preventScroll: true });
    // A control still in the page loses focus to the root here, and `left` hears it.
    if (activeNear(form) === form) this.place = place;
  }

  /** Focus left something in the form: the place it stood in, where that was the root. A window that loses focus keeps it. */
  readonly left = (): void => {
    const form = this.props.root.current;
    if (form && activeNear(form) !== form) this.place = null;
  };

  /** Tab from the root goes on from the row that had focus, and not from the form's start. */
  readonly tabFrom = (e: KeyboardEvent): void => {
    const form = this.props.root.current;
    if (e.key !== 'Tab' || !form || e.target !== form || !this.place) return;
    const { after, row } = this.place;
    this.place = null;
    // Of the whole page: past the form's last row, Tab leaves it.
    const order = createDomFocusScope(rootOf(form) as unknown as HTMLElement).tabOrder(e.shiftKey ? 'prev' : 'next');
    const inPage = (el: HTMLElement | null): HTMLElement | null => (el?.isConnected ? el : null);
    const [stood, from] = [inPage(row), inPage(after) ?? inPage(row)];
    // With no row before it, the place is the form's own start.
    const isPast = (el: HTMLElement): boolean =>
      from === null ? form.contains(el) : !from.contains(el) && (from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    const isBefore = (el: HTMLElement): boolean =>
      stood ? !stood.contains(el) && (stood.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) !== 0
        : from === null ? (form.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) !== 0 && !el.contains(form)
          : from.contains(el) || (from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
    const to = e.shiftKey ? order.filter(isBefore).at(-1) : order.find(isPast);
    if (!to) {
      // Nothing on the page is further on. From its last stop the browser's own Tab leaves the page; from the root it
      // would go into the form again.
      const last = order.at(-1);
      if (!e.shiftKey && last && form.contains(last)) last.focus({ preventScroll: true });
      return;
    }
    e.preventDefault();
    to.focus();
  };

  override render(): ReactNode {
    return this.props.children;
  }
}
