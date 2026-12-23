import { isRow, type MenuController, type MenuEntry } from '@weasel-js/menu';
import type { MenuPanelLayout, MenuPanelMetrics } from '@weasel-js/ui-logic';
import type { HudPointerEvent } from '../widget';
import { levelAt, type ChipHold } from './chipRepeat';
import { rowUnder } from './menuScroll';
import type { PlacedPanel } from './placePanels';
import { draftOffset, shownEdit, type createTextEditor } from './textEdit';
import type { TextLine } from './textWidth';
import { caretAt, valueEdge } from './valueRows';

/** A row of an open level. */
export interface MenuRowAt { level: number; index: number }

/** What a menu's pointer reads and drives: its controller, the row being typed into, its number chips, its panels as
 *  placed now in its metrics, how a row's text lays out, how a level scrolls, and what hears a redraw. */
export interface MenuPointerDeps {
  c: MenuController;
  typing: ReturnType<typeof createTextEditor>;
  chips: ChipHold;
  placed(): readonly PlacedPanel[];
  metrics(): MenuPanelMetrics;
  lineOf(text: string): TextLine;
  scrollTo(level: number, y: number): void;
  changed(): void;
  /** Whether the menu has closed. */
  closed(): boolean;
}

/** Where `e` is drawn, or null when it is on no open level. */
export function rowOf(c: Pick<MenuController, 'stack' | 'entriesAt'>, e: MenuEntry): MenuRowAt | null {
  for (let level = 0; level < c.stack().length; level++) {
    const index = c.entriesAt(level).indexOf(e);
    if (index >= 0) return { level, index };
  }
  return null;
}

/** The panel-local edge, next to the label, of row `i`'s value column, which typed text stays in. */
export function fieldEdge(layout: MenuPanelLayout, i: number): number | undefined {
  const box = layout.rows[i];
  return box?.kind === 'row' ? valueEdge(box.trailing, layout.metrics) : undefined;
}

/** A menu's pointer: hovering highlights the row under it, a press and release there chooses it (a press on a number
 *  row's chips steps it instead), and the wheel scrolls the panel under it. `overRow` is the row it is over, and
 *  `carry` hears each redraw of the menu, old row to new. */
export function createMenuPointer(d: MenuPointerDeps): {
  handle(evt: HudPointerEvent): void; overRow(): MenuRowAt | null; carry(carried: ReadonlyMap<MenuEntry, MenuEntry>): void;
} {
  const { c, typing, chips } = d;
  let armed = false;
  let hoverPanel: number | null = null;
  // The row the pointer is over, if any: a disabled one keeps its highlight there but does not paint it.
  let overRow: MenuRowAt | null = null;
  // The row being chosen: ending another row's edit runs its setter, which can redraw the menu under the press.
  let pressing: MenuEntry | undefined;
  const panels = () => d.placed().map((p) => p.rect);
  const indexIn = (level: number, y: number) => rowUnder(c.entriesAt(level), d.metrics(), d.placed()[level]!, y);
  /** The pointer is now over `level` (null: no panel). Leaving a panel clears
   *  its row, as the DOM menu's per-panel `pointerleave` does. */
  const enter = (level: number | null) => {
    if (hoverPanel !== null && hoverPanel !== level) c.hover(hoverPanel, null);
    hoverPanel = level;
  };

  /** The pointer is now over row `at`; a move onto the row the keys highlighted redraws it with no change to the menu. */
  const point = (at: MenuRowAt | null) => {
    if (at?.level === overRow?.level && at?.index === overRow?.index) return;
    overRow = at;
    d.changed();
  };

  const pointer = (evt: HudPointerEvent) => {
    if (evt.type === 'hoverleave') { point(null); enter(null); return; }
    if (evt.type === 'wheel') {
      const level = levelAt(panels(), evt.x, evt.y);
      if (level >= 0) d.scrollTo(level, d.placed()[level]!.scroll + evt.deltaY);
      return;
    }
    if (evt.type === 'cancel') { armed = false; chips.stop(); return; }
    if (evt.type === 'down') {
      // A number row's chips step it, since this menu has no field to type in: once on the press, then
      // repeating while held, as a number field's steppers do. A press a chip takes, or one on no row, chooses none
      // on release.
      const level = levelAt(panels(), evt.x, evt.y);
      const index = level < 0 ? null : indexIn(level, evt.y);
      const onRow = index !== null && isRow(c.entriesAt(level)[index]!);
      armed = !chips.press(evt.x, evt.y) && onRow;
      return;
    }
    if (evt.type !== 'hovermove' && evt.type !== 'move' && evt.type !== 'up') return;
    chips.follow(evt.type === 'up' ? null : evt);
    const level = levelAt(panels(), evt.x, evt.y);
    // Only a release that follows a press here chooses: the release of the
    // right-click or long-press that opened the menu must not.
    const choose = evt.type === 'up' && armed;
    if (evt.type === 'up') armed = false;
    if (!choose) enter(level < 0 ? null : level);
    if (level < 0) { point(null); return; }
    const index = indexIn(level, evt.y);
    point(index === null ? null : { level, index });
    if (!choose) c.hover(level, index, { x: evt.x, y: evt.y });
    else if (index !== null) {
      pressing = c.entriesAt(level)[index];
      typing.leave(pressing);
      if (pressing && !d.closed()) pressRow(d, pressing, evt.x);
    }
  };

  return {
    handle: pointer, overRow: () => overRow,
    carry(carried) { pressing = pressing && carried.get(pressing); chips.carry(carried); },
  };
}

/** Choose row `e`, pressed at canvas `x`: press it, and when it is a text row, type into it with the caret where `x`
 *  falls. Nothing when it is no longer drawn. */
function pressRow({ c, typing, placed, metrics, lineOf }: MenuPointerDeps, e: MenuEntry, x: number): void {
  const at = rowOf(c, e);
  if (!at) return;
  c.press(at.level, at.index);
  typing.start(e);
  const panel = placed()[at.level];
  if (!panel) return;
  const edge = fieldEdge(panel.layout, at.index);
  // Hit the text as it is drawn, with any composition in it, then find that place in the draft.
  typing.place(e, (edit) => {
    const shown = shownEdit(edit).edit;
    const field = edge === undefined ? undefined : { edge, caret: shown.caret, onNext: shown.onNext === true };
    const hit = caretAt(shown.draft, panel.rect.width, metrics(), x - panel.rect.x, lineOf, field);
    if (hit === undefined) return undefined;
    const to = draftOffset(edit, hit.at);
    return to === hit.at ? hit : { at: to };
  });
}
