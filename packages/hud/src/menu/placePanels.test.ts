import { describe, expect, it } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createMenuController, type MenuEntry } from '@weasel-js/menu';
import { createPlacer } from './placePanels';
import { lineBy } from './menu.fixture';

const entries: MenuEntry[] = [
  { kind: 'item', key: 'cut', label: 'Cut', run: () => {} },
  { kind: 'item', key: 'copy', label: 'Copy', run: () => {} },
];
const tokens = resolveTheme(weaselTheme);
const measure = (t: string, size: number) => t.length * size * 0.5;

describe('createPlacer', () => {
  it('places an open menu again when the canvas shrinks', () => {
    const c = createMenuController({ entries, onClose: () => {} });
    let canvas = { width: 800, height: 600 };
    const place = createPlacer({ anchor: { x: 700, y: 500 }, canvasSize: () => canvas, measure: (t, size) => lineBy((s) => measure(s, size))(t) });
    place(c, 'Inter', tokens);
    canvas = { width: 400, height: 300 };
    const { rect } = place(c, 'Inter', tokens)[0]!;
    expect(rect.x + rect.width).toBeLessThanOrEqual(400);
    expect(rect.y + rect.height).toBeLessThanOrEqual(300);
  });
});

it('keeps scroll on resize and when open entries are replaced', () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ ...entries[0]!, key: String(i) }));
  const c = createMenuController({ entries: items, onClose: () => {} });
  let width = 800;
  const place = createPlacer({
    anchor: { x: 0, y: 0 }, canvasSize: () => ({ width, height: 160 }),
    measure: (t, size) => lineBy((s) => measure(s, size))(t),
  });
  place(c, 'Inter', tokens);
  expect(place.scrollTo(0, 100)).toBe(true);
  width = 700;
  expect(place(c, 'Inter', tokens)[0]!.scroll).toBe(100);
  c.setEntries(items.map((item) => ({ ...item })));
  expect(place(c, 'Inter', tokens)[0]!.scroll).toBe(100);
});
