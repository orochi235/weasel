import { createMenuController, isChoosable, withLinks, type MenuController, type MenuEntry, type MenuRect } from '@weasel-js/menu';
import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import type { ClaimableGesture, OpenMenu } from '@weasel-js/core';
import { createEmitter } from '@weasel-js/registry';
import { maxOf, minOf } from '@weasel-js/geom';
import { createRevision, type HudAccessibleTree, type HudTextInput, type HudKeyEvent, type Widget, type WidgetBounds } from '../widget';
import { accessibleMenu, UNNAMED_MENU } from './accessibleMenu';
import { menuRowSpans, type InlineDirection } from '@weasel-js/ui-logic';
import { panelCommands, type MenuIcons } from './panelCommands';
import { rowUnder, shownSpan } from './menuScroll';
import { createMenuPointer, fieldEdge, rowOf } from './menuPointer';
import { createMenuPanels, type MenuPanels } from './menuPanels';
import { textLine, type TextMeasure } from './textWidth';
import { caretX } from './valueRows';
import { createTextEditor, editMods } from './textEdit';
import { DEFAULT_MENU_PALETTE, pickerTexts, withColorPickers } from './colorPicker';
import type { Point } from '@weasel-js/geom';
import { chordKey } from '@weasel-js/gestures';
import type { StepRepeatOptions } from '@weasel-js/ui-input';
import { chipUnder, createChipHold, levelAt } from './chipRepeat';

const CLAIMS: readonly ClaimableGesture[] = ['pointer', 'doubleClick', 'contextMenu', 'longPress', 'wheel'];

/** What {@link createMenuWidget} needs: the open menu, how to close it, and the canvas it draws on. */
export interface MenuWidgetOptions {
  open: OpenMenu;
  /** The menu is done: an item was chosen, or it was dismissed. */
  close(): void;
  /** Viewport point to canvas CSS pixels, for `open.client` and `open.under`. Null where it maps nowhere: the menu
   *  then opens at the canvas's corner, or without the box it opened under. */
  toCanvas(client: Point): Point | null;
  canvasSize(): { width: number; height: number };
  /** The window the canvas is in, which a row's `href` resolves against and navigates. Read as the row is chosen;
   *  absent or null, the window this script runs in. */
  canvasWindow?(): Window | null;
  /** How a run of text lays out in the family the hud draws with: what sizes the panels and places a caret.
   *  Defaults to {@link textLine}, the layout the text is drawn with. */
  measure?: TextMeasure;
  /** Where a row's icon is looked up; without it no row draws one. */
  icons?: MenuIcons;
  /** The swatches a color row's picker offers, as `#rrggbb`. Default {@link DEFAULT_MENU_PALETTE}. */
  palette?: readonly string[];
  /** The timing of a held number chip. Defaults to `REPEAT_DELAY_MS` and `REPEAT_EVERY_MS` from `@weasel-js/ui-input`,
   *  the defaults a `@weasel-js/ui` number field's steppers hold with. */
  repeat?: StepRepeatOptions;
  /** The locale a number row's value is written in, as a `@weasel-js/ui` number field's would be. Defaults to the
   *  browser's language, and to `en-US` where there is none. */
  locale?: string;
  onChange(): void;
}

function underOnCanvas(r: MenuRect, toCanvas: (client: Point) => Point | null): MenuRect | null {
  const a = toCanvas({ x: r.x, y: r.y });
  const b = toCanvas({ x: r.x + r.width, y: r.y + r.height });
  return a && b && { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
}

/** The box around every panel. */
function union(panels: readonly MenuRect[]): WidgetBounds {
  const x0 = minOf(panels, (p) => p.x);
  const y0 = minOf(panels, (p) => p.y);
  const x1 = maxOf(panels, (p) => p.x + p.width);
  const y1 = maxOf(panels, (p) => p.y + p.height);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** The edit `typing` runs as a widget's text input: its caret's place on the canvas, read off `panels`, and its
 *  composition, heard through `edits`. `drawn` is called after each layout, and tells the
 *  input when the layout moved the caret (a font landing, a new theme). */
function createMenuTextInput(
  c: Pick<MenuController, 'entriesAt'>, typing: ReturnType<typeof createTextEditor>, panels: MenuPanels,
  edits: ReturnType<typeof createEmitter>,
): HudTextInput & { drawn(): void } {
  const read = () => {
    const edit = typing.current();
    const ps = panels.placed();
    const m = panels.metrics();
    for (let level = 0; edit && level < ps.length; level++) {
      const entries = c.entriesAt(level);
      const i = entries.indexOf(edit.entry);
      if (i < 0) continue;
      const { rect: p, layout, scroll } = ps[level]!, r = menuRowSpans(entries, m)[i]!;
      const x = p.x + caretX(edit, p.width, m, panels.lineOf, fieldEdge(layout, i));
      const shown = shownSpan(ps[level]!, m, p.y + r.y - scroll, r.h);
      return { rect: { x, width: Math.max(1, p.x + p.width - x), ...shown }, label: edit.entry.label };
    }
    return null;
  };
  const caretRect = () => JSON.stringify(read()?.rect ?? null);
  let heard = '';
  edits.subscribe(() => { heard = caretRect(); });
  return {
    read, subscribe: edits.subscribe, compose: typing.compose, insert: typing.insert, selection: typing.selectedText,
    cut: typing.cut, drawn: () => { if (typing.current() && caretRect() !== heard) edits.emit(); },
  };
}

/** A widget drawing one open menu, which a redraw of that menu hands its new entries. */
export interface MenuWidget extends Widget {
  /** Draw `entries` in place of the menu's, keeping its highlight, open submenus, held number chip, and what is being
   *  typed, each on the row with the same `key` in the same submenu (`MenuController.setEntries`). With `menu`,
   *  the menu is called its label from now on. */
  setEntries(entries: readonly MenuEntry[], menu?: Pick<OpenMenu, 'label'>): void;
}

/** A key pressed while the menu is open: the text row being typed into takes it first, then the menu, after which
 *  `moved` hears that the highlight may have moved. */
function menuKey(
  c: MenuController, typing: ReturnType<typeof createTextEditor>, evt: HudKeyEvent, direction: InlineDirection, moved: () => void,
): boolean {
  if (evt.type !== 'keydown') return false;
  const mods = editMods(evt);
  const plain = !evt.ctrlKey && !evt.metaKey && !evt.altKey;
  // Tab leaves the edit as a field's blur does, then closes the menu as it does with nothing being typed.
  if (evt.key === 'Tab' && plain) typing.leave();
  // A chord is read by the key's letter, so a non-Latin layout's select-all and Ctrl keys reach the edit.
  if (typing.key(mods.mod || mods.ctrl ? chordKey(evt) : evt.key, mods)) return true;
  // A key an edit lets through (copy, cut, paste) goes on to the platform, which fires the clipboard event.
  if (typing.current()) return false;
  // A chord activates no row, as in the DOM menu.
  if (plain) { c.key(evt.key, direction); moved(); }
  // Every key belongs to the open menu, so no canvas binding fires under it.
  return true;
}

/** End `typing`'s edit, keeping what was typed, once its row is on no open level, as the DOM menu's field does when
 *  its panel unmounts. */
function leaveHidden(c: Pick<MenuController, 'stack' | 'entriesAt'>, typing: ReturnType<typeof createTextEditor>): void {
  const edit = typing.current();
  if (edit && !rowOf(c, edit.entry)) typing.leave();
}

/** A widget that draws `open` as one panel per open level, driven by a menu controller it owns. Its panels are
 *  sized by `measureMenuPanel` in the hud's theme, as the DOM menu's stylesheet sizes it. */
export function createMenuWidget(opts: MenuWidgetOptions): MenuWidget {
  const measure = opts.measure ?? textLine;
  const locale = opts.locale ?? globalThis.navigator?.language;
  const edits = createEmitter();
  const rev = createRevision(() => { opts.onChange(); edits.emit(); });
  const pick = (entries: readonly MenuEntry[]) => withColorPickers(
    withLinks(entries, (href) => {
      const view = opts.canvasWindow?.() ?? window;
      const url = URL.parse(href, view.document.baseURI);
      if (url) view.location.assign(url.href);
    }), opts.palette ?? DEFAULT_MENU_PALETTE, () => c,
  );
  let pickers = pick(opts.open.entries);
  const c = createMenuController({
    entries: pickers.entries, highlightFirst: opts.open.source === 'keyboard', onClose: opts.close,
    onEdit: (level, index) => typing.start(c.entriesAt(level)[index]),
    onCarry: (carried) => { typing.follow((e) => carried.get(e)); pointer.carry(carried); },
  });
  const texts = pickerTexts({ unheld: (e) => pickers.unheld(e) }, () => c);
  const under = opts.open.under && underOnCanvas(opts.open.under, opts.toCanvas);
  const panels = createMenuPanels(c, {
    anchor: opts.toCanvas(opts.open.client) ?? { x: 0, y: 0 },
    ...(under ? { under } : {}),
    ...(opts.open.side ? { side: opts.open.side } : {}),
    canvasSize: opts.canvasSize,
    measure, locale, dir: opts.open.dir,
  });
  const { placed, rects, metrics, lineOf } = panels;
  let disposed = false;
  const typing = createTextEditor(texts, rev.changed, lineOf);
  const chips = createChipHold(c, (x, y) => chipUnder(c, placed(), metrics(), x, y), opts.repeat);
  // Leaving an edit runs its row's setter, which may throw with the menu already changed.
  c.subscribe(() => { try { leaveHidden(c, typing); } finally { panels.replace(); rev.changed(); } });
  // A menu opened by keyboard shows its first row from the start, and again once the first draw lays it out in the
  // hud's own font and theme, unless the wheel has scrolled it by then. After that only a key or the wheel scrolls it.
  let settled = false;
  panels.reveal();
  const scrollTo = (level: number, y: number) => {
    settled = true;
    if (!panels.scrollTo(level, y)) return;
    rev.changed();
    panels.closeHidden();
  };
  const showHighlight = () => { if (panels.reveal()) rev.changed(); };
  const pointer = createMenuPointer({ c, typing, chips, placed, metrics, lineOf, scrollTo, changed: rev.changed, closed: () => disposed });
  const textInput = createMenuTextInput(c, typing, panels, edits);

  let name = opts.open.label || UNNAMED_MENU;
  const accessibleTree: HudAccessibleTree = {
    read: () => accessibleMenu({ ...c, ...texts }, pickers.swatchOf, locale, name), subscribe: c.subscribe,
  };

  return {
    setEntries(entries, menu) {
      if (disposed) return;
      if (menu) name = menu.label || UNNAMED_MENU;
      pickers = pick(entries);
      c.setEntries(pickers.entries);
      panels.closeHidden();
    },
    id: `weasel-menu-${opts.open.seq}`,
    get bounds() { return union(rects()); },
    hidden: false,
    get disposed() { return disposed; },
    claims: CLAIMS,
    focusable: true,
    focusRing: false,
    get accessibleName() { return name; },
    accessibleTree,
    textInput,
    deps: (ctx) => [...rev.deps(), ctx.defaultFont, ctx.tokens, ctx.direction, faceGeneration(), textEngineGeneration(), opts.icons?.getVersion()],
    draw: (ctx) => {
      panels.adopt(ctx);
      if (!settled) { settled = true; panels.reveal(); }
      panels.closeHidden();
      textInput.drawn();
      const values = {
        number: c.numberValue, text: texts.textValue, color: c.colorValue, editing: typing.current(), swatch: pickers.swatchOf,
        measure, locale,
      };
      const read = { ...ctx, direction: panels.direction() };
      return placed().flatMap(({ rect, layout, scroll, height }, level) => panelCommands(
        read, rect, c.entriesAt(level), paintedHighlight(c, level, pointer.overRow()), opts.icons, values, layout, { scroll, height },
      ));
    },
    hitTest: (x, y) => levelAt(rects(), x, y) >= 0,
    cursorAt: (x, y) => {
      const level = levelAt(rects(), x, y);
      if (level < 0) return 'default';
      const entries = c.entriesAt(level);
      const index = rowUnder(entries, metrics(), placed()[level]!, y);
      const entry = index === null ? undefined : entries[index];
      return entry && isChoosable(entry) ? 'pointer' : 'default';
    },
    onPointer: pointer.handle,
    onKey: (evt) => menuKey(c, typing, evt, panels.direction(), showHighlight),
    dispose() {
      chips.stop();
      disposed = true;
      // Dismissed mid-edit, the menu keeps what was typed, as the DOM menu's field does on blur. A setter that throws
      // still leaves the menu's timers stopped.
      try { typing.leave(); } finally { c.dispose(); }
    },
  };
}

/** The row of `level` drawn highlighted: the menu's, unless it is a disabled row the pointer is `under`, which the
 *  DOM menu leaves unpainted too. One the keys moved to is drawn: it is the only mark of where they are. */
function paintedHighlight(c: MenuController, level: number, under: { level: number; index: number } | null): number | null {
  const index = c.stack()[level] ?? null;
  if (index === null || under?.level !== level || under.index !== index) return index;
  const entry = c.entriesAt(level)[index];
  return entry && !isChoosable(entry) ? null : index;
}
