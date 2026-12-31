import { afterEach, describe, expect, it, vi } from 'vitest';
import { rememberBackend } from '@weasel-js/core/testing/canvas';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { RenderLayer, ViewAt } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { createHud } from '../hud';
import { createLoupe, type LoupeOptions } from './createLoupe';

// What makes a lens over a parked aim read its canvas again.

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const source: RenderLayer<unknown>[] = [];
const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/** A lens over a WebGL canvas, with every input of its reads in the test's hands. */
function lensOver(opts: Partial<LoupeOptions>) {
  const at = {
    css: { width: 800, height: 600 },
    pane: { x: 0, y: 0, width: 400, height: 400 },
    version: 1,
    view: IDENTITY,
    under: { id: 'panel', view: IDENTITY, rect: { x: 0, y: 0, width: 400, height: 400 } } as ViewAt,
    pixel: [255, 0, 0, 255],
  };
  const canvas = document.createElement('canvas');
  canvas.width = 800; canvas.height = 600;
  vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, at.css.width, at.css.height));
  rememberBackend(canvas, 'webgl2');
  const reads = { picture: 0, color: 0 };
  vi.spyOn(canvas, 'getContext').mockReturnValue({
    drawingBufferHeight: 600, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
    getParameter: () => null, bindBuffer: () => {}, pixelStorei: () => {},
    readPixels: (_x: number, _y: number, w: number, h: number, _f: number, _t: number, out: Uint8Array) => {
      reads[w * h === 1 ? 'color' : 'picture'] += 1;
      for (let i = 0; i < out.length; i++) out[i] = at.pixel[i % 4]!;
    },
  } as unknown as WebGL2RenderingContext);
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ close: () => {} } as ImageBitmap));

  const hud = createHud();
  const subs = new Set<() => void>();
  hud.bind({ requestRedraw: () => {}, subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } });
  const views = {
    addView: () => ({ id: 'lens', draw: () => [], content: () => null, remove: () => {} }),
    getSurfaceRect: () => at.pane,
    getPaintedVersion: () => at.version,
    viewAt: () => at.under,
  };
  const loupe = createLoupe({ hud, canvas, requestRedraw: () => {}, views, ...opts } as LoupeOptions);
  /** Lands a paint and lets its reads settle; what it read. */
  const frame = async () => {
    reads.picture = reads.color = 0;
    loupe.window.content!({
      data: null, view: at.view, dims: { ...at.css, dpr: 1 }, rect: loupe.window.contentRect, defaultFont: 'D', color: () => '#000000', tokens,
    });
    for (const fn of [...subs]) fn();
    await Promise.resolve();
    await Promise.resolve();
    return { ...reads };
  };
  return { loupe, canvas, at, frame };
}

type Lens = ReturnType<typeof lensOver>;
const CHANGES: Record<string, (l: Lens) => void> = {
  'the content version': ({ at }) => { at.version += 1; },
  'the canvas’s camera': ({ at }) => { at.view = { ...IDENTITY, x: 40 }; },
  'the camera of the view under the aim': ({ at }) => { at.under = { ...at.under, view: { ...IDENTITY, x: 40 } }; },
  'the place of the view under the aim': ({ at }) => { at.under = { ...at.under, rect: { ...at.under.rect, x: 10 } }; },
  'the pane’s place on its canvas': ({ at }) => { at.pane = { ...at.pane, x: 60 }; },
  'the density of the canvas’s buffer': ({ canvas }) => { canvas.width = 1600; canvas.height = 1200; },
  'the canvas’s CSS size': ({ at }) => { at.css = { width: 400, height: 300 }; },
  'the factor': ({ loupe }) => { loupe.setFactor(16); },
  'the lens’s size': ({ loupe }) => { loupe.window.setBounds({ x: 48, y: 48, width: 160, height: 160 }); },
};

afterEach(() => { vi.unstubAllGlobals(); });

describe.each(['pixel', 'vector'] as const)('a parked %s-mode lens', (mode) => {
  it.each(Object.entries(CHANGES))('reads again, once, when only %s changes', async (_what, change) => {
    const lens = lensOver({ mode });
    lens.loupe.aimAt({ x: 350, y: 300 });
    await lens.frame();
    expect(await lens.frame()).toEqual({ picture: 0, color: 0 });
    change(lens);
    lens.at.pixel = [0, 0, 255, 255];
    expect(await lens.frame()).toEqual({ picture: mode === 'pixel' ? 1 : 0, color: 1 });
    expect(lens.loupe.color).toBe('#0000ff');
    expect(await lens.frame()).toEqual({ picture: 0, color: 0 });
    lens.loupe.dispose();
  });

  it('reads the color at its first aim on its first frame, before any pointer comes', async () => {
    const lens = lensOver({ mode });
    await lens.frame();
    expect(lens.loupe.color).toBe('#ff0000');
    lens.loupe.dispose();
  });

  it('takes the color once the lens moves off an aim that changed under it', async () => {
    const lens = lensOver({ mode });
    lens.loupe.aimAt({ x: 350, y: 300 });
    await lens.frame();
    lens.loupe.window.setBounds({ x: 250, y: 200, width: 200, height: 200 });
    lens.at.pixel = [0, 0, 255, 255];
    lens.at.version += 1;
    await lens.frame();
    expect(lens.loupe.color).not.toBe('#0000ff');
    lens.loupe.window.setBounds({ x: 48, y: 48, width: 200, height: 200 });
    await lens.frame();
    expect(lens.loupe.color).toBe('#0000ff');
    lens.loupe.dispose();
  });
});

it('a pixel lens aiming under itself reads its picture again wherever it is moved', async () => {
  const lens = lensOver({ views: undefined, source, mode: 'pixel', aimMode: 'glass' });
  await lens.frame();
  expect((await lens.frame()).picture).toBe(0);
  lens.loupe.window.setBounds({ x: 300, y: 200, width: 200, height: 200 });
  expect((await lens.frame()).picture).toBe(1);
  lens.loupe.dispose();
});
