import { tryNormalizeHex } from '@weasel-js/paint';
import type { MenuColorEntry, MenuController, MenuEntry, MenuTextEntry } from '@weasel-js/menu';

/** The swatches a HUD menu's color row offers when given no palette. */
export const DEFAULT_MENU_PALETTE: readonly string[] = [
  '#000000', '#595959', '#a6a6a6', '#ffffff',
  '#e53935', '#fb8c00', '#fdd835', '#43a047',
  '#00acc1', '#1e88e5', '#8e24aa', '#d81b60',
];

/** Entries with each color row a HUD menu can write turned into a picker, and the color each row shows. */
export interface HudColorPickers {
  entries: MenuEntry[];
  /** The color drawn in `e`'s icon column: a picker's current color, or a swatch's own. */
  swatchOf(e: MenuEntry): string | undefined;
  /** Whether `e` is a picker's hex row, whose text the menu must not hold: it reads the picker's color as its
   *  `value`, and what is typed goes straight to its `set`. */
  unheld(e: MenuEntry): boolean;
}

/** `text` as the `#rrggbb` (or with `alpha`, `#rrggbbaa`) a color row writes, or undefined when it is no hex color.
 *  Without `alpha`, an alpha typed is dropped; with it, a color typed without one takes `keep`'s, else opaque. */
export function hexColor(text: string, alpha: boolean, keep?: string): string | undefined {
  const written = tryNormalizeHex(text);
  if (written === null) return undefined;
  if (!alpha) return written.slice(0, 7);
  if (written.length === 9) return written;
  return `${written}${(keep && tryNormalizeHex(keep, 'rgba')?.slice(7)) || 'ff'}`;
}

/** Whether `a` and `b` are one color, alpha included; a color that is no hex compares as written. */
const sameColor = (a: string, b: string): boolean => (hexColor(a, true) ?? a) === (hexColor(b, true) ?? b);

/** `palette` with each color after the first that writes the same as it left out, so the picker's radio rows
 *  hold one color each. */
function distinctColors(palette: readonly string[], alpha: boolean): string[] {
  const seen = new Set<string>();
  return palette.filter((color) => {
    const id = hexColor(color, alpha) ?? color;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * `entries` with every color row that has a `set` and is not disabled made a submenu: one row per `palette` color,
 * drawn as its swatch, which writes that color, then a text row holding the hex, which writes what is typed into
 * it. Both leave the menu open. `c` is the controller the entries go to, read only once a row
 * is drawn or chosen.
 */
export function withColorPickers(
  entries: readonly MenuEntry[], palette: readonly string[], c: () => Pick<MenuController, 'colorValue' | 'setColor'>,
): HudColorPickers {
  const swatches = new Map<MenuEntry, () => string | undefined>();
  const hexes = new Set<MenuEntry>();
  const picker = (e: MenuColorEntry): MenuEntry => {
    const now = () => c().colorValue(e);
    const alpha = e.alpha === true;
    const colors = distinctColors(palette, alpha);
    const written = (color: string, held: string | undefined) => hexColor(color, alpha, held) ?? color;
    // The first swatch that would write the color held now, alpha included: a swatch without an alpha writes the one
    // held, so two can write the same color.
    const checked = (): string | undefined => {
      const held = now();
      return held === undefined ? undefined : colors.find((color) => sameColor(held, written(color, held)));
    };
    const rows: MenuEntry[] = colors.map((color) => {
      const row: MenuEntry = {
        kind: 'item', key: `${e.key}/${color}`, label: color, radio: true,
        keepOpen: true,
        get checked() { return checked() === color; },
        run: () => c().setColor(e, written(color, now())),
      };
      swatches.set(row, () => written(color, now()));
      return row;
    });
    const hex: MenuTextEntry = {
      kind: 'text', key: `${e.key}/#`, label: 'Hex',
      get value() { return now(); },
      set: (text) => {
        const value = hexColor(text, alpha, now());
        if (value !== undefined) c().setColor(e, value);
      },
    };
    hexes.add(hex);
    const sub: MenuEntry = {
      kind: 'submenu', key: e.key, label: e.label, ...(e.access ? { access: e.access } : {}), edits: e,
      entries: [...rows, { kind: 'separator', key: `${e.key}/|` }, hex],
    };
    swatches.set(sub, now);
    return sub;
  };
  const walk = (es: readonly MenuEntry[]): MenuEntry[] => es.map((e) => {
    if (e.kind === 'submenu') return { ...e, entries: walk(e.entries) };
    if (e.kind === 'color' && e.set && !e.disabled) return picker(e);
    return e;
  });
  const out = walk(entries);
  return { entries: out, swatchOf: (e) => swatches.get(e)?.(), unheld: (e) => hexes.has(e) };
}

/** `c`'s text rows as a menu drawing `pickers` reads and writes them: a picker's hex row reads the picker's color and
 *  writes what is typed straight to its `set`, so the controller never holds its text. */
export function pickerTexts(
  pickers: Pick<HudColorPickers, 'unheld'>, c: () => Pick<MenuController, 'textValue' | 'setText'>,
): Pick<MenuController, 'textValue' | 'setText'> {
  return {
    textValue: (e) => (pickers.unheld(e) ? e.value : c().textValue(e)),
    setText: (e, text) => { if (pickers.unheld(e)) e.set?.(text); else c().setText(e, text); },
  };
}
