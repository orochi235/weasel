import { describe, it, expect, vi } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createHud } from './hud';
import { createLayerDraw } from './layerDraw';
import { createLayerDeps } from './layerDeps';

// Hoisted with the mock: modules imported at load read the generation.
const gen = vi.hoisted(() => ({ faces: 0 }));
vi.mock('@weasel-js/font', async (original) => ({
  ...(await original<typeof import('@weasel-js/font')>()),
  faceGeneration: () => gen.faces,
}));

const tokens = resolveTheme(weaselTheme);
const style = { get: () => ({ tokens, color: () => undefined }) };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 400, height: 300, dpr: 1 };

describe('the HUD layer and a face landing', () => {
  it('cuts a cached window title and a cached button label again once a face lands', () => {
    const hud = createHud();
    const win = hud.window({ id: 'w', x: 10, y: 10, width: 90, height: 80, title: 'A title too long to fit' });
    const button = hud.button({ id: 'b', x: 10, y: 120, width: 40, height: 24, label: 'A long label' });
    const drawWin = vi.spyOn(win, 'draw');
    const drawButton = vi.spyOn(button, 'draw');
    const draw = createLayerDraw(hud, 'sans-serif', style);
    // The first frame's measuring may itself install what text is measured with; settle it before counting.
    draw(null, VIEW, DIMS);
    draw(null, VIEW, DIMS);
    const win0 = drawWin.mock.calls.length, button0 = drawButton.mock.calls.length;
    draw(null, VIEW, DIMS);
    expect(drawWin).toHaveBeenCalledTimes(win0);
    expect(drawButton).toHaveBeenCalledTimes(button0);
    gen.faces++;
    draw(null, VIEW, DIMS);
    expect(drawWin).toHaveBeenCalledTimes(win0 + 1);
    expect(drawButton).toHaveBeenCalledTimes(button0 + 1);
  });

  it('moves the layer\'s deps once a face lands', () => {
    const hud = createHud();
    hud.window({ id: 'w', x: 10, y: 10, width: 90, height: 80, title: 'A title' });
    const deps = createLayerDeps(hud);
    const ctx = { dims: DIMS, defaultFont: 'sans-serif', tokens, color: () => undefined };
    deps(ctx);
    const first = deps(ctx);
    expect(deps(ctx)).toBe(first);
    gen.faces++;
    expect(deps(ctx)).not.toBe(first);
  });
});
