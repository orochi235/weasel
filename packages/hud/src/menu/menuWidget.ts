import { createMenuController, isChoosable, withLinks, type MenuController, type MenuEntry, type MenuRect } from '@weasel-js/menu';
import { faceGeneration } from '@weasel-js/font';
import type { ClaimableGesture, OpenMenu } from '@weasel-js/core';
import { createEmitter, createPart } from '@weasel-js/registry';
import { maxOf, minOf } from '@weasel-js/geom';
import { createRevision, type HudAccessibleTree, type HudTextInput, type HudKeyEvent, type HudPointerEvent, type Widget, type WidgetBounds } from '../widget';
import { accessibleMenu } from './accessibleMenu';
import { menuPanelMetrics, menuRowSpans, type MenuPanelLayout, type MenuPanelMetrics } from '@weasel-js/ui-logic';
import { resolveTheme, weaselTheme, type ResolvedTheme } from '@weasel-js/theme';
import { panelCommands, rowAt, type MenuIcons } from './panelCommands';
import { menuMeasureEnv } from './menuEnv';
import { textWidth } from './textWidth';
import { createPlacer, type PlacedPanel } from './placePanels';
import { caretAt, caretX } from './valueRows';
import { createTextEditor, draftOffset, editMods, shownEdit } from './textEdit';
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
  /** Viewport point to canvas CSS pixels, for `open.client` and `open.under`. */
  toCanvas(client: Point): Point;
  canvasSize(): { width: number; height: number };
  /** Width of a label in the family the hud draws with, in `weight` (400 when not given). Defaults to the
   *  registered face's own advances, which is what the text is laid out with. */
  measure?(text: string, fontSize: number, fontFamily: string, weight?: number): number;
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

function underOnCanvas(r: MenuRect, toCanvas: (client: Point) => Point): MenuRect {
  const a = toCanvas({ x: r.x, y: r.y });
  const b = toCanvas({ x: r.x + r.width, y: r.y + r.height });
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
}

/** The box around every panel. */
function union(panels: readonly MenuRect[]): WidgetBounds {
  const x0 = minOf(panels, (p) => p.x);
  const y0 = minOf(panels, (p) => p.y);
  const x1 = maxOf(panels, (p) => p.x + p.width);
  const y1 = maxOf(panels, (p) => p.y + p.height);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** The edit `typing` runs as a widget's text input: its caret's place on the canvas, read off `panels()`, and its
 *  composition, heard through `edits`. `measure` gives the width of a run of a row's text. `drawn` is called after
 *  each layout, and tells the input when the layout moved the caret (a font landing, a new theme). */
function createMenuTextInput(
  c: Pick<MenuController, 'entriesAt'>, typing: ReturnType<typeof createTextEditor>, panels: () => readonly PlacedPanel[],
  metrics: () => MenuPanelMetrics, measure: (text: string) => number, edits: ReturnType<typeof createEmitter>,
): HudTextInput & { drawn(): void } {
  const read = () => {
    const edit = typing.current();
    const ps = panels();
    const m = metrics();
    for (let level = 0; edit && level < ps.length; level++) {
      const entries = c.entriesAt(level);
      const i = entries.indexOf(edit.entry);
      if (i < 0) continue;
      const { rect: p, layout } = ps[level]!, r = menuRowSpans(entries, m)[i]!;
      const x = p.x + caretX(edit, p.width, m, measure, fieldLeft(layout, i));
      return { rect: { x, y: p.y + r.y, width: Math.max(1, p.x + p.width - x), height: r.h }, label: edit.entry.label };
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

/** Where row `i`'s value column starts, panel-local: the column typed text stays in. */
function fieldLeft(layout: MenuPanelLayout, i: number): number | undefined {
  const box = layout.rows[i];
  return box?.kind === 'row' ? box.trailing?.x : undefined;
}

let builtIn: ResolvedTheme | null = null;

/** A widget drawing one open menu, which a redraw of that menu hands its new entries. */
export interface MenuWidget extends Widget {
  /** Draw `entries` in place of the menu's, keeping its highlight, open submenus, and what is being typed, each on
   *  the row with the same `key` (`MenuController.setEntries`). */
  setEntries(entries: readonly MenuEntry[]): void;
}

/** The row keyed `key` anywhere in `entries`. */
function entryWithKey(entries: readonly MenuEntry[], key: string): MenuEntry | undefined {
  for (const e of entries) {
    if (e.key === key) return e;
    const found = e.kind === 'submenu' ? entryWithKey(e.entries, key) : undefined;
    if (found) return found;
  }
  return undefined;
}

/** A key pressed while the menu is open: the text row being typed into takes it first, then the menu. */
function menuKey(c: MenuController, typing: ReturnType<typeof createTextEditor>, evt: HudKeyEvent): boolean {
  if (evt.type !== 'keydown') return false;
  const mods = editMods(evt);
  const plain = !evt.ctrlKey && !evt.metaKey && !evt.altKey;
  // Tab leaves the edit as a field's blur does, then closes the menu as it does with nothing being typed.
  if (evt.key === 'Tab' && plain) typing.leave();
  // A chord is read by the key's letter, so a non-Latin layout's select-all and Ctrl keys reach the edit.
  if (typing.key(mods.mod || mods.ctrl ? chordKey(evt) : evt.key, mods)) return true;
  // A key an edit lets through (copy, cut, paste) goes on to the platform, which fires the clipboard event.
  if (typing.current()) return false;
  const level = c.stack().length - 1;
  const at = c.stack()[level];
  const row = at == null ? undefined : c.entriesAt(level)[at];
  // Plain Enter and Space activate a row, as they do in the DOM menu; a chord activates none.
  if (plain && (evt.key === 'Enter' || evt.key === ' ') && row?.kind === 'text') typing.start(row);
  else if (plain) c.key(evt.key);
  // Every key belongs to the open menu, so no canvas binding fires under it.
  return true;
}

/** Choose row `index` of `level`, pressed at panel-local `x` on `panel`: press it, and when it is a text row, type into
 *  it with the caret where `x` falls. `measureRun` gives the width of a run of the row's text. */
function pressRow(
  c: Pick<MenuController, 'entriesAt' | 'press'>, typing: ReturnType<typeof createTextEditor>, level: number,
  index: number, x: number, panel: PlacedPanel, m: MenuPanelMetrics, measureRun: (text: string) => number,
): void {
  const e = c.entriesAt(level)[index];
  typing.leave(e);
  c.press(level, index);
  typing.start(e);
  const left = fieldLeft(panel.layout, index);
  // Hit the text as it is drawn, with any composition in it, then find that place in the draft.
  typing.place(e, (edit) => {
    const shown = shownEdit(edit).edit;
    const at = caretAt(shown.draft, panel.rect.width, m, x, measureRun, left === undefined ? undefined : { left, caret: shown.caret });
    return at === undefined ? undefined : draftOffset(edit, at);
  });
}

/** End `typing`'s edit, keeping what was typed, once its row is on no open level, as the DOM menu's field does when
 *  its panel unmounts. */
function leaveHidden(c: Pick<MenuController, 'stack' | 'entriesAt'>, typing: ReturnType<typeof createTextEditor>): void {
  const edit = typing.current();
  if (edit && !c.stack().some((_, level) => c.entriesAt(level).includes(edit.entry))) typing.leave();
}

/** A menu's metrics in `tokens`, read once per theme. */
const metricsIn = createPart((tokens: ResolvedTheme): MenuPanelMetrics =>
  menuPanelMetrics(menuMeasureEnv(tokens, '', () => 0)));

/** A widget that draws `open` as one panel per open level, driven by a menu controller it owns. Its panels are
 *  sized by `measureMenuPanel` in the hud's theme, as the DOM menu's stylesheet sizes it. */
export function createMenuWidget(opts: MenuWidgetOptions): MenuWidget {
  const measure = opts.measure ?? textWidth;
  const locale = opts.locale ?? globalThis.navigator?.language;
  const edits = createEmitter();
  const rev = createRevision(() => { opts.onChange(); edits.emit(); });
  const pick = (entries: readonly MenuEntry[]) => withColorPickers(
    withLinks(entries, (href) => window.location.assign(href)), opts.palette ?? DEFAULT_MENU_PALETTE, () => c,
  );
  let pickers = pick(opts.open.entries);
  const c = createMenuController({
    entries: pickers.entries, highlightFirst: opts.open.source === 'keyboard', onClose: opts.close,
  });
  const texts = pickerTexts({ unheld: (e) => pickers.unheld(e) }, () => c);
  const place = createPlacer({
    anchor: opts.toCanvas(opts.open.client),
    ...(opts.open.under ? { under: underOnCanvas(opts.open.under, opts.toCanvas) } : {}),
    ...(opts.open.side ? { side: opts.open.side } : {}),
    canvasSize: opts.canvasSize,
    measure,
  });
  // The hud's font and theme are known only once it draws.
  let family: string | null = null;
  builtIn ??= resolveTheme(weaselTheme);
  let tokens = builtIn;
  let placed = place(c, family, tokens);
  let panels: MenuRect[] = placed.map((p) => p.rect);
  const replace = () => { placed = place(c, family, tokens); panels = placed.map((p) => p.rect); };
  let disposed = false;
  let armed = false;
  let hoverPanel: number | null = null;
  const typing = createTextEditor(texts, rev.changed);
  const measureRun = (s: string) => measure(s, metricsIn(tokens).font.size, family ?? '');
  const chips = createChipHold(c, (x, y) => chipUnder(c, panels, metricsIn(tokens), x, y, measureRun), opts.repeat);
  c.subscribe(() => { leaveHidden(c, typing); replace(); rev.changed(); });

  /** The pointer is now over `level` (null: no panel). Leaving a panel clears
   *  its row, as the DOM menu's per-panel `pointerleave` does. */
  const enter = (level: number | null) => {
    if (hoverPanel !== null && hoverPanel !== level) c.hover(hoverPanel, null);
    hoverPanel = level;
  };

  const pointer = (evt: HudPointerEvent) => {
    if (evt.type === 'hoverleave') { enter(null); return; }
    if (evt.type === 'cancel') { armed = false; chips.stop(); return; }
    if (evt.type === 'down') {
      // A number row's chips step it, since this menu has no field to type in: once on the press, then
      // repeating while held, as a number field's steppers do. A press a chip takes chooses no row on release.
      armed = !chips.press(evt.x, evt.y);
      return;
    }
    if (evt.type !== 'hovermove' && evt.type !== 'move' && evt.type !== 'up') return;
    chips.follow(evt.type === 'up' ? null : evt);
    const level = levelAt(panels, evt.x, evt.y);
    // Only a release that follows a press here chooses: the release of the
    // right-click or long-press that opened the menu must not.
    const choose = evt.type === 'up' && armed;
    if (evt.type === 'up') armed = false;
    if (!choose) enter(level < 0 ? null : level);
    if (level < 0) return;
    const entries = c.entriesAt(level);
    const m = metricsIn(tokens);
    const index = rowAt(entries, m, evt.y - panels[level]!.y);
    if (!choose) c.hover(level, index, { x: evt.x, y: evt.y });
    else if (index !== null) {
      pressRow(c, typing, level, index, evt.x - panels[level]!.x, placed[level]!, m, measureRun);
    }
  };

  const textInput = createMenuTextInput(
    c, typing, () => placed, () => metricsIn(tokens), measureRun, edits,
  );

  const accessibleTree: HudAccessibleTree = { read: () => accessibleMenu({ ...c, ...texts }, pickers.swatchOf, locale), subscribe: c.subscribe };

  return {
    setEntries(entries) {
      if (disposed) return;
      pickers = pick(entries);
      // The row being typed into keeps its draft on the redrawn row of the same key; it commits only as the menu closes.
      typing.follow((e) => entryWithKey(pickers.entries, e.key));
      c.setEntries(pickers.entries);
    },
    id: `weasel-menu-${opts.open.seq}`,
    get bounds() { return union(panels); },
    hidden: false,
    get disposed() { return disposed; },
    claims: CLAIMS,
    focusable: true,
    focusRing: false,
    accessibleName: 'Context menu',
    accessibleTree,
    textInput,
    deps: (ctx) => [...rev.deps(), ctx.defaultFont, ctx.tokens, faceGeneration(), opts.icons?.getVersion()],
    draw: (ctx) => {
      family = ctx.defaultFont;
      tokens = ctx.tokens;
      replace();
      textInput.drawn();
      const values = {
        number: c.numberValue, text: texts.textValue, editing: typing.current(), swatch: pickers.swatchOf,
        measure, locale,
      };
      return placed.flatMap(({ rect, layout }, level) =>
        panelCommands(ctx, rect, c.entriesAt(level), c.stack()[level] ?? null, opts.icons, values, layout));
    },
    hitTest: (x, y) => levelAt(panels, x, y) >= 0,
    cursorAt: (x, y) => {
      const level = levelAt(panels, x, y);
      if (level < 0) return 'default';
      const entries = c.entriesAt(level);
      const index = rowAt(entries, metricsIn(tokens), y - panels[level]!.y);
      const entry = index === null ? undefined : entries[index];
      return entry && isChoosable(entry) ? 'pointer' : 'default';
    },
    onPointer: pointer,
    onKey: (evt) => menuKey(c, typing, evt),
    dispose() {
      chips.stop();
      disposed = true;
      // Dismissed mid-edit, the menu keeps what was typed, as the DOM menu's field does on blur. A setter that throws
      // still leaves the menu's timers stopped.
      try { typing.leave(); } finally { c.dispose(); }
    },
  };
}
