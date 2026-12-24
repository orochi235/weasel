import { placeMenu, placeMenuUnder, placeSubmenu, type MenuController, type MenuEntry, type MenuRect, type MenuSide } from '@weasel-js/menu';
import { faceGeneration } from '@weasel-js/font';import { textEngineGeneration } from '@weasel-js/text';
import { UNBOUNDED, menuPanelMetrics, menuRowSpans, type InlineDirection, type MenuPanelLayout } from '@weasel-js/ui-logic';
import type { ResolvedTheme } from '@weasel-js/theme';
import { fitRows, measurePanel } from './panelCommands';
import { estimateWidth, type TextMeasure } from './textWidth';
import { menuMeasureEnv } from './menuEnv';
import { maxScroll, type PanelView } from './menuScroll';

type XY = { x: number; y: number };

/** What placing needs: where the menu opened, the canvas, and how to measure. */
export interface PlaceOptions {
  anchor: XY;
  /** The button the menu hangs from, in canvas pixels; when set, `anchor` is not used. */
  under?: MenuRect;
  /** Which side of `under` the menu opens on. Default `'bottom'`. */
  side?: MenuSide;
  canvasSize(): { width: number; height: number };
  measure: TextMeasure;
  locale?: string | undefined;
}

/** An open level's panel: where it sits, no taller than the canvas, where its rows sit inside it, and how far they
 *  are scrolled ({@link PanelView}). */
export interface PlacedPanel extends PanelView {
  readonly layout: MenuPanelLayout;
}

interface Placed {
  entries: readonly MenuEntry[];
  parentRow: number | null;
  parentKey: string | null;
  rect: MenuRect;
  layout: MenuPanelLayout;
  height: number;
  scroll: number;
}

/** Places a menu's open levels ({@link createPlacer}), and scrolls them. */
export interface Placer {
  (c: MenuController, fontFamily: string | null, tokens: ResolvedTheme, direction?: InlineDirection): PlacedPanel[];
  /** Scroll `level`'s rows to `y`, held between its top and as far as they run past its foot. Each level opened
   *  from it is placed again, beside its row where that row now is. Whether the rows moved. */
  scrollTo(level: number, y: number): boolean;
}

/**
 * Places each open level once, when it opens: a level keeps its rect and its
 * scroll for as long as its entries and the parent row it hangs from stay the
 * same. Columns share the available canvas width. A panel taller than the canvas is cut to the canvas's height, and its
 * rows scroll inside it. Under `'rtl'` a level opens to the left. A new font family, theme or direction, or a face landing,
 * re-measures everything, and a new canvas size places everything again. With
 * no family yet — the hud has not drawn — widths are estimated rather than
 * measured in a guessed family.
 */
export function createPlacer(opts: PlaceOptions): Placer {
  let placed: Placed[] = [];
  let dirtyFrom = Infinity;
  let measured: { family: string | null; faces: number; engines: number; tokens: ResolvedTheme; direction: InlineDirection; width: number; height: number } | null = null;

  const place = (c: MenuController, fontFamily: string | null, tokens: ResolvedTheme, direction: InlineDirection = 'ltr'): PlacedPanel[] => {
    const faces = faceGeneration();
    const engines = textEngineGeneration();
    const { width, height } = opts.canvasSize();
    if (
      measured?.family !== fontFamily || measured.faces !== faces || measured.engines !== engines || measured.tokens !== tokens
      || measured.direction !== direction || measured.width !== width || measured.height !== height
    ) {
      dirtyFrom = 0;
      measured = { family: fontFamily, faces, engines, tokens, direction, width, height };
    }
    const env = menuMeasureEnv(tokens, fontFamily ?? '',
      (t, s, w) => (fontFamily === null ? estimateWidth(t, s) : opts.measure(t, s, fontFamily, w).width), direction);
    const m = menuPanelMetrics(env);
    const bounds = { x: 0, y: 0, width, height };
    const stack = c.stack();
    const next: Placed[] = [];
    let kept = true;
    let samePath = true;
    for (let level = 0; level < stack.length; level++) {
      const entries = c.entriesAt(level);
      const parentRow = level === 0 ? null : stack[level - 1] ?? null;
      const old = placed[level];
      const parentKey = parentRow === null ? null : c.entriesAt(level - 1)[parentRow]?.key ?? null;
      samePath = samePath && old !== undefined && old.parentKey === parentKey;
      if (kept && level < dirtyFrom && samePath && old && old.entries === entries && old.parentRow === parentRow) {
        next.push(old);
        continue;
      }
      kept = false;
      const box = measurePanel(entries, env, { ...UNBOUNDED, maxWidth: width }, opts.locale, c.colorValue);
      if (fontFamily !== null) fitRows(entries, box.layout, fontFamily, opts.measure, c.colorValue);
      const size = { width: box.width, height: Math.min(box.height, height) };
      let at: XY;
      if (level === 0) {
        at = opts.under ? placeMenuUnder(size, opts.under, bounds, opts.side, direction) : placeMenu(size, opts.anchor, bounds, direction);
      } else {
        const parent = next[level - 1]!;
        const row = menuRowSpans(c.entriesAt(level - 1), m)[parentRow!]!;
        at = placeSubmenu(size, {
          x: parent.rect.x, y: parent.rect.y + row.y - parent.scroll, width: parent.rect.width, height: row.h,
        }, bounds, direction);
      }
      const rect = { x: at.x, y: at.y, ...size };
      const panel = { entries, parentRow, parentKey, rect, layout: box.layout, height: box.height, scroll: 0 };
      if (samePath && old) panel.scroll = Math.min(old.scroll, maxScroll(panel));
      next.push(panel);
      c.setPanel(level, rect);
    }
    placed = next;
    dirtyFrom = Infinity;
    return next.map(({ rect, layout, height: h, scroll }) => ({ rect, layout, height: h, scroll }));
  };
  return Object.assign(place, {
    scrollTo(level: number, y: number): boolean {
      const p = placed[level];
      const to = p ? Math.max(0, Math.min(maxScroll(p), y)) : 0;
      if (!p || to === p.scroll) return false;
      p.scroll = to;
      dirtyFrom = Math.min(dirtyFrom, level + 1);
      return true;
    },
  });
}
