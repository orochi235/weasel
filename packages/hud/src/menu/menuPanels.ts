import type { MenuController, MenuRect } from '@weasel-js/menu';
import { createPart } from '@weasel-js/registry';
import { resolveTheme, weaselTheme, type ResolvedTheme } from '@weasel-js/theme';
import { menuPanelMetrics, type InlineDirection, type MenuPanelMetrics } from '@weasel-js/ui-logic';
import type { HudDrawCtx } from '../widget';
import { menuMeasureEnv } from './menuEnv';
import { scrollShowing, showsRow } from './menuScroll';
import { createPlacer, type PlacedPanel, type PlaceOptions } from './placePanels';
import type { TextLine } from './textWidth';

/** A menu's open panels, placed in the font, theme and direction the hud last drew it in. */
export interface MenuPanels {
  placed(): readonly PlacedPanel[];
  /** Where each of {@link placed} sits. */
  rects(): readonly MenuRect[];
  metrics(): MenuPanelMetrics;
  direction(): InlineDirection;
  /** How a run of a row's text lays out. */
  lineOf(text: string): TextLine;
  /** Place the levels open now. */
  replace(): void;
  /** Take the hud's font, theme and direction from `ctx`, and place in them. */
  adopt(ctx: HudDrawCtx): void;
  /** Scroll `level` to `y`. Whether its rows moved. */
  scrollTo(level: number, y: number): boolean;
  /** Scroll each level to show the row it stands on. Whether any row moved. */
  reveal(): boolean;
  /** Close each submenu whose own row is scrolled wholly out of sight. */
  closeHidden(): void;
}

const metricsByDirection = createPart((tokens: ResolvedTheme): Record<InlineDirection, MenuPanelMetrics> => ({
  ltr: menuPanelMetrics(menuMeasureEnv(tokens, '', () => 0)), rtl: menuPanelMetrics(menuMeasureEnv(tokens, '', () => 0, 'rtl')),
}));

let builtIn: ResolvedTheme | null = null;

/** The panels of the menu `c` runs, placed as `opts` says, reading `dir` or else the way the hud does. */
export function createMenuPanels(c: MenuController, opts: PlaceOptions & { dir: InlineDirection | undefined }): MenuPanels {
  const place = createPlacer(opts);
  // The hud's font, theme and direction are known only once it draws.
  let family: string | null = null;
  let direction: InlineDirection = opts.dir ?? 'ltr';
  builtIn ??= resolveTheme(weaselTheme);
  let tokens = builtIn;
  let placed: PlacedPanel[] = [];
  let rects: MenuRect[] = [];
  const metrics = () => metricsByDirection(tokens)[direction];
  const replace = () => { placed = place(c, family, tokens, direction); rects = placed.map((p) => p.rect); };
  replace();
  const scrollTo = (level: number, y: number): boolean => {
    if (!place.scrollTo(level, y)) return false;
    replace();
    return true;
  };
  return {
    placed: () => placed,
    rects: () => rects,
    metrics,
    direction: () => direction,
    lineOf: (text) => opts.measure(text, metrics().font.size, family ?? ''),
    replace,
    adopt(ctx) {
      family = ctx.defaultFont;
      tokens = ctx.tokens;
      direction = opts.dir ?? ctx.direction ?? 'ltr';
      replace();
    },
    scrollTo,
    reveal() {
      let moved = false;
      c.stack().forEach((at, level) => {
        const p = placed[level];
        if (at !== null && p && scrollTo(level, scrollShowing(c.entriesAt(level), metrics(), p, at))) moved = true;
      });
      return moved;
    },
    closeHidden() {
      const level = c.stack().slice(0, -1).findIndex((at, l) => {
        const p = placed[l];
        return at !== null && p !== undefined && !showsRow(c.entriesAt(l), metrics(), p, at);
      });
      if (level >= 0) c.collapse(level);
    },
  };
}
