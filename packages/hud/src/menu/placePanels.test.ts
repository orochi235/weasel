import { describe, expect, it } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createMenuController, type MenuEntry } from '@weasel-js/menu';
import { createPlacer } from './placePanels';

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
    const place = createPlacer({ anchor: { x: 700, y: 500 }, canvasSize: () => canvas, measure });
    place(c, 'Inter', tokens);
    canvas = { width: 400, height: 300 };
    const [{ rect }] = place(c, 'Inter', tokens) as [{ rect: { x: number; y: number; width: number; height: number } }];
    expect(rect.x + rect.width).toBeLessThanOrEqual(400);
    expect(rect.y + rect.height).toBeLessThanOrEqual(300);
  });
});
