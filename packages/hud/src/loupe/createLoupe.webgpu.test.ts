import { afterEach, describe, expect, it, vi } from 'vitest';
import { rememberBackend } from '@weasel-js/core/testing/canvas';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { RenderLayer } from '@weasel-js/core';
import { createHud } from '../hud';
import { createLoupe } from './createLoupe';

// WebGPU reads back later, so what was read before a change must not pass for what is there now.

const gpu = vi.hoisted(() => ({ pixel: [255, 0, 0, 255], fail: false, reads: 0 }));
vi.mock('../../../core/src/canvas/pixelReads/readCanvasPixels', () => ({
  readCanvasPixels: (_c: unknown, rect: { width: number; height: number }) => {
    gpu.reads += 1;
    if (gpu.fail) return Promise.reject(new Error('device lost'));
    return Promise.resolve(Uint8Array.from({ length: rect.width * rect.height * 4 }, (_, i) => gpu.pixel[i % 4]!));
  },
}));

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const source: RenderLayer<unknown>[] = [];

function lensOnWebGpu(mode: 'pixel' | 'vector') {
  Object.assign(gpu, { pixel: [255, 0, 0, 255], fail: false, reads: 0 });
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ close: () => {} } as ImageBitmap));
  const canvas = document.createElement('canvas');
  canvas.width = 800; canvas.height = 600;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
  rememberBackend(canvas, 'webgpu');
  const hud = createHud();
  const subs = new Set<() => void>();
  hud.bind({ requestRedraw: () => {}, subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } });
  const loupe = createLoupe({ hud, canvas, source, requestRedraw: () => {}, mode });
  loupe.aimAt({ x: 400, y: 300 });
  const draw = () => loupe.window.content!({
    data: null, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, dims: { width: 800, height: 600, dpr: 1 },
    rect: loupe.window.contentRect, defaultFont: 'D', color: () => '#000000', tokens,
  });
  const land = () => { draw(); for (const fn of [...subs]) fn(); };
  const settle = () => new Promise((r) => { setTimeout(r, 0); });
  return { loupe, draw, land, frame: async () => { land(); await settle(); }, settle };
}

const seeThrough = (drawn: readonly { kind: string; alpha?: unknown }[]) => drawn[0]?.kind === 'group' && drawn[0].alpha === 0.35;

afterEach(() => { vi.unstubAllGlobals(); });

describe('a loupe on WebGPU whose source cannot be redrawn', () => {
  it('reads the framebuffer again when a parked lens switches from pixel to vector', async () => {
    const { loupe, frame, land, settle } = lensOnWebGpu('pixel');
    await frame();
    expect(loupe.color).toBe('#ff0000');
    gpu.pixel = [0, 0, 255, 255];
    loupe.setMode('vector');
    land();
    expect(loupe.color).toBeNull();
    await settle();
    expect(loupe.color).toBe('#0000ff');
    loupe.dispose();
  });

  it('knows no color after a failed read, and does not try again until told to', async () => {
    const { loupe, frame } = lensOnWebGpu('vector');
    await frame();
    expect(loupe.color).toBe('#ff0000');
    gpu.fail = true;
    loupe.refresh();
    await frame();
    expect(loupe.color).toBeNull();
    const { reads } = gpu;
    await frame();
    await frame();
    expect(gpu.reads).toBe(reads);
    gpu.fail = false;
    loupe.refresh();
    await frame();
    expect(loupe.color).toBe('#ff0000');
    loupe.dispose();
  });

  it('keeps its picture solid while the color is on its way, and see-through once nothing is there', async () => {
    const { loupe, draw, frame, land, settle } = lensOnWebGpu('vector');
    await frame();
    expect(seeThrough(draw())).toBe(false);
    gpu.pixel = [0, 0, 0, 0];
    loupe.aimAt({ x: 500, y: 300 });
    land();
    expect(seeThrough(draw())).toBe(false);
    await settle();
    expect(seeThrough(draw())).toBe(true);
    loupe.dispose();
  });
});
