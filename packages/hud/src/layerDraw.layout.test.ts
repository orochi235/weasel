import { describe, it, expect } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { createHud } from './hud';
import { createLayerDraw } from './layerDraw';
import { DEFAULT_WINDOW_METRICS as M } from './widgets/window/zones';

const tokens = resolveTheme(weaselTheme);
const style = { get: () => ({ tokens, color: () => undefined }) };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

describe('the HUD layer settles geometry before it paints', () => {
  it('clips a window\'s content where its frame is drawn, in the frame a narrower canvas pulls it back', () => {
    const hud = createHud();
    const win = hud.window({
      id: 'w', x: 300, y: 50, width: 100, height: 120, title: 'W',
      content: ({ rect }) => [{ kind: 'path', path: { kind: 'rect', ...rect } }],
    });
    const draw = createLayerDraw(hud, 'sans-serif', style);
    draw(null, VIEW, { width: 500, height: 400, dpr: 1 });
    const out = draw(null, VIEW, { width: 350, height: 400, dpr: 1 });
    expect(win.bounds.x).toBe(250);
    const group = out.find((c): c is Extract<DrawCommand, { kind: 'group' }> => c.kind === 'group')!;
    expect(group.clip).toMatchObject({ kind: 'rect', x: 250 + M.edge, y: 50 + M.titleH });
    expect(group.clip).toMatchObject(win.contentRect);
  });

  it('settles a window clamped on its first draw before its content is painted', () => {
    const hud = createHud();
    hud.window({
      id: 'w', x: 900, y: 50, width: 100, height: 120, title: 'W',
      content: ({ rect }) => [{ kind: 'path', path: { kind: 'rect', ...rect } }],
    });
    const out = createLayerDraw(hud, 'sans-serif', style)(null, VIEW, { width: 500, height: 400, dpr: 1 });
    const group = out.find((c): c is Extract<DrawCommand, { kind: 'group' }> => c.kind === 'group')!;
    expect(group.clip).toMatchObject({ x: 400 + M.edge });
  });
});
