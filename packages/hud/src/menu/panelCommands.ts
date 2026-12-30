import type { DrawCommand } from '@weasel-js/core/renderer';
import { pathFromD, textCommandFromRuns } from '@weasel-js/core';
import { roundRectPath } from '@weasel-js/geom';
import {
  MENU_CARET_SIZE, UNBOUNDED, collapseLabelWhitespace, exactly, measureMenuPanel, menuPanelMetrics, menuRowAtY, menuRowSpans,
  type Constraints, type MeasureEnv, type Measured, type MenuPanelFace, type MenuPanelLayout, type MenuPanelMetrics,
  type MenuRowFace,
} from '@weasel-js/ui-logic';
import { formatShortcut } from '@weasel-js/gestures';
import type { MenuEntry, MenuNumberEntry, MenuTextEntry } from '@weasel-js/menu';
import { expandVars, GRADE_TOKENS, parseBoxShadow, resolveCurrentColor, tokenPx } from '@weasel-js/theme';
import { toIconSpec, type IconRegistry } from '@weasel-js/icons';
import { boxShadowCommands } from '../boxShadow';
import { iconCommands } from '../glyph';
import type { HudDrawCtx, WidgetBounds } from '../widget';
import { startX } from '../measureEnv';
import { colorCommands, colorText, endAlign, numberCommands, swatchCommand, textCommands, typingCommands, valueEdge, valueRowWidth, openedColor, type ColorOf } from './valueRows';
import { ellipsize, textLine, type TextMeasure } from './textWidth';
import { menuMeasureEnv } from './menuEnv';
import { cutEdges, rowWindow, scrollMarkCommands, type PanelView } from './menuScroll';
import type { HudTextEdit } from './textEdit';
import { getOwn } from '@weasel-js/registry';
import { solidFill } from '@weasel-js/paint';

/** A row's shortcut as the DOM menu shows it, runs of whitespace as one space, or undefined. */
export const shortcutOf = (e: MenuEntry): string | undefined => {
  if (e.kind !== 'item' && e.kind !== 'submenu') return undefined;
  const shortcut = typeof e.shortcut === 'string' ? e.shortcut : formatShortcut(e.shortcut);
  return shortcut === undefined ? undefined : collapseLabelWhitespace(shortcut);
};

/** What a row keeps of its trailing column after its shortcut: a submenu's caret and the gap before it. */
const caretRoom = (e: MenuEntry, m: MenuPanelMetrics): number => (e.kind === 'submenu' ? m.gap + MENU_CARET_SIZE : 0);

/** `entries` as `measureMenuPanel` reads them: each row's label, and its trailing column, which is a value row's
 *  value, a shortcut, or a submenu's caret with any shortcut before it. `measure` gives the width of a run of a row's text. */
export function menuFace(
  entries: readonly MenuEntry[], m: MenuPanelMetrics, measure: (text: string) => number, locale?: string, colorOf?: ColorOf,
): MenuPanelFace {
  return {
    rows: entries.map((e): MenuRowFace => {
      if (e.kind === 'separator') return { kind: 'separator' };
      const shortcut = shortcutOf(e);
      const opens = e.kind !== 'submenu' ? undefined : shortcut ? measure(shortcut) + caretRoom(e, m) : MENU_CARET_SIZE;
      const trailing = valueRowWidth(e, m, measure, locale, colorOf) ?? opens ?? shortcut;
      const current = e.kind === 'item' && e.current === true;
      return { kind: 'row', label: e.label, ...(trailing !== undefined ? { trailing } : {}), ...(current ? { current } : {}), ...(e.kind === 'item' && e.depth ? { depth: e.depth } : {}) };
    }),
  };
}

/** A panel of `entries` at its own size, measured in `env`, or held to `c`. */
export function measurePanel(
  entries: readonly MenuEntry[], env: MeasureEnv, c: Constraints = UNBOUNDED, locale?: string, colorOf?: ColorOf,
): Measured<MenuPanelLayout> {
  const m = menuPanelMetrics(env);
  return measureMenuPanel(menuFace(entries, m, (t) => env.text(t, m.font).width, locale, colorOf), c, env);
}

const rect = (x: number, y: number, width: number, height: number, color: string): DrawCommand => ({
  kind: 'path', path: { kind: 'rect', x, y, width, height }, fill: solidFill(color),
});

/** A chevron centered on (cx, cy), pointing the way a submenu opens. The bundled atlas has no `›` glyph. */
function caret(cx: number, cy: number, color: string, rtl: boolean): DrawCommand {
  const s = rtl ? -3 : 3;
  return {
    kind: 'path',
    path: pathFromD(`M ${cx - s / 2} ${cy - s} L ${cx + s / 2} ${cy} L ${cx - s / 2} ${cy + s}`),
    stroke: { paint: { kind: 'solid', color }, width: 1.5, cap: 'round' },
  };
}

/** A check mark centered on (cx, cy), for a row whose action is on. */
function check(cx: number, cy: number, color: string): DrawCommand {
  return {
    kind: 'path',
    path: pathFromD(`M ${cx - 4} ${cy} L ${cx - 1.5} ${cy + 2.5} L ${cx + 4} ${cy - 3}`),
    stroke: { paint: { kind: 'solid', color }, width: 1.5, cap: 'round', join: 'round' },
  };
}

/** Where a menu finds the glyph a row's `icon` names: an icon registry, or anything answering as one. */
export type MenuIcons = Pick<IconRegistry, 'get' | 'getVersion'>;

// The shadow `.surface` in ui's listbox.module.css gives the DOM panel.
const PANEL_SHADOW = 'var(--wzl-bevel-raised, 0 8px 24px var(--wzl-shadow))';

/** What a panel's value rows hold now, and the text row being typed into. */
export interface MenuDrawValues {
  number(e: MenuNumberEntry): number | undefined;
  text(e: MenuTextEntry): string | undefined;
  /** Defaults to the color the row opened with. */
  color?: ColorOf;
  editing?: HudTextEdit | null;
  /** The color a row draws as a swatch in its icon column, in place of its icon or check. */
  swatch?(e: MenuEntry): string | undefined;
  /** How a run of text lays out, which sizes the panel and places the caret in typed text. Defaults to
   *  {@link textLine}. */
  measure?: TextMeasure;
  /** The locale a number row's value is written in. Defaults to the browser's, else `en-US`. */
  locale?: string;
}

/** Each value row as it opened, with nothing being typed. */
export const OPENED_VALUES: MenuDrawValues = { number: (e) => e.value, text: (e) => e.value };

interface RowText {
  label: string;
  labelWidth: number;
  trailing: string;
}

const panelText = new WeakMap<MenuPanelLayout, {
  entries: readonly MenuEntry[];
  family: string;
  measure: TextMeasure;
  rows: RowText[];
}>();

export function fitRows(
  entries: readonly MenuEntry[], layout: MenuPanelLayout, family: string, measure: TextMeasure, colorOf: ColorOf = openedColor,
): RowText[] {
  const cached = panelText.get(layout);
  if (cached?.entries === entries && cached.family === family && cached.measure === measure) return cached.rows;
  const m = layout.metrics;
  const lineOf = (s: string) => measure(s, m.font.size, family);
  const rows = entries.map((e, i) => {
    const box = layout.rows[i]!;
    if (box.kind === 'separator' || e.kind === 'separator') return { label: '', labelWidth: 0, trailing: '' };
    const labelLine = e.kind === 'item' && e.current
      ? (s: string) => measure(s, m.font.size, family, m.currentFont.weight)
      : lineOf;
    const label = ellipsize(collapseLabelWhitespace(e.label), box.label.width - m.labelPad, m.font.size, family, labelLine);
    const end = e.kind === 'color' ? colorText(e, colorOf) : shortcutOf(e);
    return {
      label,
      labelWidth: m.direction === 'rtl' ? labelLine(label).width : 0,
      trailing: end && box.trailing ? ellipsize(end, Math.max(0, box.trailing.width - caretRoom(e, m)), m.font.size, family, lineOf) : '',
    };
  });
  panelText.set(layout, { entries, family, measure, rows });
  return rows;
}

/** One panel's commands: its rounded face and the DOM panel's box shadow, a highlight behind row
 *  `highlight`, and every row, with the glyph `icons` holds for each row's icon. Rows sit where `layout` puts
 *  them, by default where {@link measurePanel} does in `b`. A value row shows what `values` says it holds, by
 *  default what it opened with. With `view`, `b` shows `view.height` of rows from `view.scroll` down: the rows are
 *  clipped to it, and a chevron marks each edge that cuts rows off ({@link rowWindow}). */
export function panelCommands(
  ctx: HudDrawCtx, b: WidgetBounds, entries: readonly MenuEntry[], highlight: number | null,
  icons?: MenuIcons, values: MenuDrawValues = OPENED_VALUES, layout?: MenuPanelLayout,
  view?: Pick<PanelView, 'scroll' | 'height'>,
): DrawCommand[] {
  const t = ctx.tokens;
  const fg = t['--wzl-fg'];
  const muted = resolveCurrentColor(t['--wzl-fg-muted'], fg);
  const radius = tokenPx('--wzl-radius-md', t);
  const measure = values.measure ?? textLine;
  const panel = layout ?? measurePanel(
    entries, menuMeasureEnv(t, ctx.defaultFont, (s, size, weight) => measure(s, size, ctx.defaultFont, weight).width, ctx.direction), exactly(b.width, b.height), values.locale, values.color,
  ).layout;
  const { rows, metrics: m } = panel;
  const fitted = fitRows(entries, panel, ctx.defaultFont, measure, values.color);
  const rtl = m.direction === 'rtl';
  const font = { fontFamily: ctx.defaultFont, fontSize: m.font.size };
  const shadow = boxShadowCommands(b, radius, parseBoxShadow(expandVars(PANEL_SHADOW, t)), fg,
    { x: b.x + 1, y: b.y + 1, width: b.width - 2, height: b.height - 2 });
  const out: DrawCommand[] = [...shadow.under, {
    kind: 'path',
    path: roundRectPath(b.x, b.y, b.width, b.height, radius),
    fill: solidFill(t['--wzl-surface-popover']),
    stroke: { paint: { kind: 'solid', color: t['--wzl-border'] }, width: 1 },
  }, ...shadow.over];
  const selection = t['--wzl-accent-soft'] ?? t['--wzl-surface-pressed'] ?? muted;
  const rowRadius = tokenPx('--wzl-radius-sm', t);
  const rb = view ? { ...b, y: b.y - view.scroll, height: view.height } : b;
  const drawn: DrawCommand[] = [];
  entries.forEach((e, i) => {
    const box = rows[i]!;
    if (box.kind === 'separator' || e.kind === 'separator') {
      if (box.kind === 'separator') drawn.push(rect(rb.x + box.line.x, rb.y + box.line.y, box.line.width, 1, t['--wzl-border']));
      return;
    }
    const r = box.rect;
    const current = e.kind === 'item' && e.current === true;
    if (i === highlight || current) {
      drawn.push({
        kind: 'path', path: roundRectPath(rb.x + r.x, rb.y + r.y, r.width, r.height, rowRadius),
        fill: solidFill(i === highlight ? t['--wzl-surface-hover'] : selection),
      });
    }
    // A color row left a color row is one nothing writes (the widget makes the rest pickers), so it reads as disabled.
    const color = e.disabled || e.kind === 'color' ? muted : gradedInk(e, t) ?? fg;
    // A current row is drawn in the weight it was measured in.
    const lineOf = (s: string) => measure(s, m.font.size, ctx.defaultFont);
    const { label, labelWidth, trailing } = fitted[i]!;
    drawn.push(textCommandFromRuns(
      rb.x + startX(box.label, labelWidth, m.direction), rb.y + r.y,
      [{ text: label, fill: solidFill(color) }],
      current ? { ...font, fontWeight: m.currentFont.weight } : font, undefined, r.height, 'center',
    ));
    const iconX = rb.x + box.icon.x + box.icon.width / 2;
    const iconY = rb.y + r.y + r.height / 2;
    const spec = e.kind !== 'color' ? toIconSpec(e.icon) : undefined;
    const swatch = values.swatch?.(e);
    if (swatch !== undefined) {
      const held = e.kind === 'item' && e.checked;
      drawn.push(swatchCommand(rb, r, swatch, m, held ? fg : t['--wzl-border'], held ? 2 : 1));
    } else if (e.kind === 'item' && e.checked) drawn.push(check(iconX, iconY, color));
    else if (spec && icons) drawn.push(...iconCommands(icons, spec, { x: rb.x + box.icon.x, y: rb.y + box.icon.y, size: box.icon.width, color }));
    if ((e.kind === 'item' || e.kind === 'submenu') && trailing && box.trailing) {
      const room = caretRoom(e, m);
      drawn.push(textCommandFromRuns(
        rb.x + box.trailing.x + (rtl ? room : 0), rb.y + r.y, [{ text: trailing, fill: solidFill(muted) }],
        { ...font, align: endAlign(m) }, undefined, r.height, 'center', undefined, box.trailing.width - room,
      ));
    }
    const ink = { fg, muted, border: t['--wzl-border'], font };
    if (e.kind === 'number') drawn.push(...numberCommands(rb, r, e, values.number(e), m, ink, box.trailing?.width ?? 0, values.locale, lineOf));
    if (e.kind === 'color' && box.trailing) drawn.push(...colorCommands(rb, r, (values.color ?? openedColor)(e), m, ink, box.trailing, trailing));
    if (e.kind === 'text') {
      const edit = values.editing?.entry === e ? values.editing : undefined;
      drawn.push(...(edit
        ? typingCommands(rb, r, edit, m, ink, selection, lineOf, valueEdge(box.trailing, m))
        : textCommands(rb, r, values.text(e), m, ink, e.disabled ? 'off' : 'live', valueEdge(box.trailing, m))));
    }
    const end = box.trailing;
    if (e.kind === 'submenu' && end) drawn.push(caret(rb.x + (rtl ? end.x + MENU_CARET_SIZE / 2 : end.x + end.width - MENU_CARET_SIZE / 2), rb.y + r.y + r.height / 2, color, rtl));
  });
  const shown = view && { rect: b, ...view };
  const cut = shown && cutEdges(shown);
  if (!shown || !(cut!.top || cut!.bottom)) return [...out, ...drawn];
  return [
    ...out, { kind: 'group', clip: { kind: 'rect', ...rowWindow(shown, m) }, children: drawn }, ...scrollMarkCommands(shown, m, muted),
  ];
}

/** The color a graded item or submenu row draws its label and icon in, when the theme has its grade's token. */
function gradedInk(e: MenuEntry, t: HudDrawCtx['tokens']): string | undefined {
  const grade = e.kind === 'item' || e.kind === 'submenu' ? e.grade : undefined;
  return grade ? getOwn(t as Readonly<Record<string, string | undefined>>, GRADE_TOKENS[grade]) : undefined;
}

/** Index of the entry under panel-local `y`, or null. */
export function rowAt(entries: readonly MenuEntry[], m: MenuPanelMetrics, y: number): number | null {
  return menuRowAtY(menuRowSpans(entries, m), y);
}
