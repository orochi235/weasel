import type { RowListLayout } from '@weasel-js/ui-logic';
import type { WidgetBounds } from '../../widget';
import type { ListCuts } from './listCuts';
import type { ListNav } from './listNav';
import type { ListView } from './listView';

/** Where the keyboard is: the bar of the cut it is on, else its row. */
function keyboardRect(layout: RowListLayout, cuts: ListCuts, active: number | null): WidgetBounds | undefined {
  if (cuts.focused !== null) return layout.cuts.find((b) => b.slot === cuts.focused)?.rect;
  return active === null ? undefined : layout.rows[active]?.rect;
}

/** What a reveal is keyed to: which target the keyboard is on, where it lies, and how tall the view is. */
interface KeyboardSpot { readonly id: string | null; readonly rect: WidgetBounds | undefined; readonly viewH: number }

const sameRect = (a: WidgetBounds | undefined, b: WidgetBounds | undefined): boolean =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
const sameSpot = (a: KeyboardSpot, b: KeyboardSpot): boolean => a.id === b.id && a.viewH === b.viewH && sameRect(a.rect, b.rect);

/** How a list keeps what the keyboard and a drag are on in view as its layout changes. */
export interface ListReveal {
  /** Scroll the keyboard's row or cut into view, as a focused DOM row or bar scrolls itself, and take its place as
   *  where it last was. */
  reveal(): void;
  /** Take where the keyboard's target is now as where it last was, scrolling nothing. */
  settle(): void;
  /**
   * Every change to what the list lays out goes through here: `change` makes it, a drag is placed again, the list
   * refits, and then a focused list reveals the keyboard's target if that target, its rect, or the view's height moved
   * since the last layout. When none did the scroll holds, so a change elsewhere does not undo a wheel scroll. Answers
   * what `change` answers.
   */
  relayout<T>(change: () => T): T;
  /** Scroll the bar being dragged into view, and place the drag again if that scrolled; answers whether it did. */
  revealDragged(): boolean;
}

/** A list's reveal over its `view`, `cuts`, and `nav`, with `rowId` naming the row at an index. */
export function createListReveal(view: ListView, cuts: ListCuts, nav: ListNav, rowId: (i: number) => string | undefined): ListReveal {
  const spot = (): KeyboardSpot => ({
    id: cuts.focused !== null ? `cut:${cuts.focused}` : nav.active !== null ? `row:${rowId(nav.active)}` : null,
    rect: keyboardRect(view.measure(), cuts, nav.active), viewH: view.bounds.height,
  });
  // Where the keyboard's target was at the last layout a focused list settled. Kept rather than read before a change,
  // since what the layout reads (a head's text, the theme) can change before the list hears of it.
  let last: KeyboardSpot | null = null;
  const out: ListReveal = {
    reveal() {
      view.reveal(keyboardRect(view.measure(), cuts, nav.active));
      last = spot();
    },
    settle() { last = nav.focused ? spot() : null; },
    relayout(change) {
      const result = change();
      cuts.sync();
      view.refit();
      if (!nav.focused) { last = null; return result; }
      const now = spot();
      if (last && !sameSpot(last, now)) view.reveal(now.rect);
      last = now;
      return result;
    },
    revealDragged() {
      if (cuts.dragging === null) return false;
      const before = view.scrollTop;
      view.reveal(view.measure().cuts.find((b) => b.slot === cuts.dragging)?.rect);
      if (view.scrollTop === before) return false;
      out.relayout(() => undefined);
      return true;
    },
  };
  return out;
}
