import { afterEach, describe, it, expect, vi } from 'vitest';
import { rememberBackend } from '@weasel-js/core/testing/canvas';
import { layerStackCommands } from '@weasel-js/core';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { LayerSamplePlan, LayerStack, RenderLayer } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createHud } from '../hud';
import { createLoupe, type LoupeOptions } from './createLoupe';

/** The color a plan's raster shows in its middle: the last solid rect over it, every group's transform applied. */
const raster = vi.hoisted(() => ({ works: true, plans: 0 }));
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  const colorAt = (commands: readonly DrawCommand[], x: number, y: number): string | null => {
    let found: string | null = null;
    for (const c of commands) {
      if (c.kind === 'group') {
        const [m, clip] = [c.transform, c.clip];
        const [px, py] = m ? [x - m[6]!, y - m[7]!] : [x, y];
        if (clip && 'x' in clip && !(px >= clip.x && py >= clip.y && px < clip.x + clip.width && py < clip.y + clip.height)) continue;
        found = colorAt(c.children, px, py) ?? found;
      } else if (c.kind === 'path' && c.path.kind === 'rect') {
        const r = c.path;
        const paint = c.fill && 'paint' in c.fill ? c.fill.paint : undefined;
        if (x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height && paint?.kind === 'solid') found = String(paint.color);
      }
    }
    return found;
  };
  return {
    ...core,
    createLayerSampler: () => ({
      rgbaOf(plan: LayerSamplePlan | null) {
        if (!plan || !raster.works) return null;
        raster.plans += 1;
        const { dpr } = plan.window.dims;
        const hex = colorAt(plan.commands, (plan.window.x + plan.center.x + 0.5) / dpr, (plan.window.y + plan.center.y + 0.5) / dpr);
        const n = hex ? parseInt(hex.slice(1), 16) : 0;
        return Uint8ClampedArray.from(hex ? [n >> 16, (n >> 8) & 255, n & 255, 255] : [0, 0, 0, 0]);
      },
      dispose: () => undefined,
    }),
  };
});

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const dims = { width: 800, height: 600, dpr: 2 };
const [RED, GREEN, BLUE] = ['#ff0000', '#00ff00', '#0000ff'];

/** A layer filling the world `x` range `[from, to)` with `color`. */
const band = (id: string, color: string, from: number, to: number, extra: Partial<RenderLayer<unknown>> = {}): RenderLayer<unknown> => ({
  id, label: id, space: 'screen',
  draw: (_data, view) => [{
    kind: 'path',
    path: { kind: 'rect', x: (from - view.x) * view.scale.x, y: -1e4, width: (to - from) * view.scale.x, height: 2e4 },
    fill: { paint: { kind: 'solid', color } },
  }],
  ...extra,
});

/** Green left of world x = 400, red from there on. */
const halves = [band('left', GREEN, -1e4, 400), band('right', RED, 400, 1e4)];

/** A lens over a canvas whose framebuffer shows blue chrome everywhere. */
function lensOver(opts: Partial<LoupeOptions> = {}, backend: 'webgl2' | 'webgpu' = 'webgl2') {
  Object.assign(raster, { works: true, plans: 0 });
  const canvas = document.createElement('canvas');
  canvas.width = 1600; canvas.height = 1200;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
  rememberBackend(canvas, backend);
  vi.spyOn(canvas, 'getContext').mockReturnValue({
    drawingBufferHeight: 1200, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
    getParameter: () => null, bindBuffer: () => {}, pixelStorei: () => {},
    readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, buf: Uint8Array) => {
      for (let i = 0; i < buf.length; i++) buf[i] = i % 4 < 2 ? 0 : 255;
    },
  } as unknown as WebGL2RenderingContext);
  const hud = createHud();
  const subs = new Set<() => void>();
  hud.bind({ requestRedraw: () => {}, subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } });
  const onPick = vi.fn();
  const loupe = createLoupe({ hud, canvas, source: halves, requestRedraw: () => {}, onPick, factor: 8, ...opts } as LoupeOptions);
  const draw = () => loupe.window.content!({
    data: 'd', view: VIEW, dims, rect: loupe.window.contentRect, defaultFont: 'D', color: () => '#000', tokens,
  });
  const frame = () => { draw(); for (const fn of [...subs]) fn(); };
  /** Picks `dx` CSS px right of the lens's middle. */
  const pickOff = (dx: number) => {
    const r = loupe.window.contentRect;
    return loupe.pick({ x: r.x + r.width / 2 + dx, y: r.y + r.height / 2 });
  };
  return { loupe, hud, draw, frame, pickOff, onPick };
}

/** A canvas a lens is a view on, painting `layers` with no source given. */
function hostOf(stack: Pick<LayerStack, 'layers' | 'layerVisibility' | 'layerOrder'>) {
  return {
    getSurfaceRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    addView: (v: { id: string; bounds: unknown; view: unknown }) => {
      const rectOf = v.bounds as () => { x: number; y: number; width: number; height: number };
      const viewOf = v.view as (outer: View) => View;
      return {
        id: v.id,
        draw: (data: unknown, outer: View): DrawCommand[] => {
          const r = rectOf();
          return [{
            kind: 'group', transform: new Float32Array([1, 0, 0, 0, 1, 0, r.x, r.y, 1]) as never,
            clip: { kind: 'rect', x: 0, y: 0, width: r.width, height: r.height },
            children: layerStackCommands({ ...stack, data, view: viewOf(outer), size: r }, 2),
          }];
        },
        content: () => null, remove: () => {},
      };
    },
  };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('a vector loupe’s color', () => {
  it('is what the glass draws at its middle, not the framebuffer', () => {
    const cameras: View[] = [];
    const spied = { ...halves[1]!, draw: (...a: Parameters<RenderLayer<unknown>['draw']>) => { cameras.push(a[1]); return halves[1]!.draw(...a); } };
    const { loupe, frame } = lensOver({ source: [halves[0]!, spied] });
    loupe.aimAt({ x: 450, y: 300 });
    frame();
    expect(loupe.color).toBe(RED);
    const { width, height } = loupe.window.contentRect;
    expect(cameras).toEqual([{ x: 450 - width / 16, y: 300 - height / 16, scale: { x: 8, y: 8 } }]);
  });

  it('comes from the framebuffer in pixel mode, and where the picture cannot be drawn again', () => {
    const { loupe, frame } = lensOver();
    loupe.aimAt({ x: 450, y: 300 });
    raster.works = false;
    frame();
    expect(loupe.color).toBe(BLUE);
    raster.works = true;
    vi.stubGlobal('createImageBitmap', () => new Promise(() => {}));
    loupe.setMode('pixel');
    frame();
    expect(loupe.pick()).toBe(BLUE);
    expect(raster.plans).toBe(0);
  });

  it('comes from the framebuffer without a source, though a pick reads the glass', () => {
    const { loupe, frame, pickOff } = lensOver({ source: undefined, views: hostOf({ layers: halves }) as never });
    loupe.aimAt({ x: 450, y: 300 });
    frame();
    expect(loupe.color).toBe(BLUE);
    expect(pickOff(0)).toBe(RED);
  });

  it.each([
    ['its own source', { source: halves }],
    ['the canvas’s stack', { source: undefined, views: hostOf({ layers: halves }) as never }],
  ])('is known under Glass over %s, whose picture is then solid', (_what, opts) => {
    const { loupe, frame, draw, pickOff } = lensOver({ ...opts, aimMode: 'glass', bounds: { x: 450, y: 200, width: 200, height: 200 } });
    frame();
    expect(loupe.color).toBe(RED);
    expect(draw()[0]).not.toMatchObject({ alpha: 0.35 });
    expect(pickOff(20)).toBe(RED);
    expect(loupe.pick()).toBe(RED);
  });

  it('is dropped as a lens under Glass turns to pixel mode, which cannot see under itself', () => {
    const { loupe, frame } = lensOver({ aimMode: 'glass' });
    frame();
    expect(loupe.color).toBe(GREEN);
    vi.stubGlobal('createImageBitmap', () => new Promise(() => {}));
    loupe.setMode('pixel');
    frame();
    expect(loupe.color).toBeNull();
  });

  it('reads no chrome of its own under Glass where the picture cannot be drawn again', () => {
    const { loupe, frame } = lensOver({ aimMode: 'glass' });
    raster.works = false;
    frame();
    expect(loupe.color).toBeNull();
  });
});

describe('a pick from a vector loupe', () => {
  it('samples the picture where it was clicked, and reports it', () => {
    const { loupe, frame, pickOff, onPick } = lensOver();
    loupe.aimAt({ x: 401, y: 300 });
    frame();
    expect([pickOff(0), pickOff(-40)]).toEqual([RED, GREEN]);
    expect(onPick.mock.calls).toEqual([[RED], [GREEN]]);
    expect(loupe.aim).toEqual({ x: 401, y: 300 });
  });

  it('reads the picture on show until the next one is drawn', () => {
    const { loupe, frame, pickOff } = lensOver();
    loupe.aimAt({ x: 405, y: 300 });
    frame();
    // World x = 400 is 40 px left of the middle at 8×, and 10 px left at 2×.
    loupe.setFactor(2);
    expect(pickOff(-20)).toBe(RED);
    vi.stubGlobal('createImageBitmap', () => new Promise(() => {}));
    loupe.setMode('pixel');
    expect(pickOff(-20)).toBe(RED);
    loupe.setMode('vector');
    frame();
    expect(pickOff(-20)).toBe(GREEN);
  });

  it('leaves out a layer the canvas hides, and stacks the rest in its order', () => {
    const [red, green, hidden] = [band('red', RED, -1e4, 1e4), band('green', GREEN, -1e4, 1e4), band('off', BLUE, -1e4, 1e4)];
    const stack = { layers: [red, green, hidden], layerVisibility: { off: false } };
    const plain = lensOver({ source: undefined, views: hostOf(stack) as never });
    plain.frame();
    expect(plain.pickOff(0)).toBe(GREEN);
    const ordered = lensOver({ source: undefined, views: hostOf({ ...stack, layerOrder: ['green', 'red'] }) as never });
    ordered.frame();
    expect(ordered.pickOff(0)).toBe(RED);
  });

  it('leaves a source layer off by default out of the color and the pick', () => {
    const { loupe, frame, pickOff } = lensOver({ source: [band('on', GREEN, -1e4, 1e4), band('off', RED, -1e4, 1e4, { defaultVisible: false })] });
    loupe.aimAt({ x: 450, y: 300 });
    frame();
    expect([loupe.color, pickOff(0)]).toEqual([GREEN, GREEN]);
  });

  it('answers on WebGPU away from the aim, where nothing was read back', () => {
    const { loupe, frame, pickOff } = lensOver({}, 'webgpu');
    loupe.aimAt({ x: 401, y: 300 });
    frame();
    expect(pickOff(-40)).toBe(GREEN);
  });

  it('answers where the glass shows what the lens itself stands over', () => {
    const { loupe, frame, pickOff } = lensOver({ factor: 2, bounds: { x: 460, y: 200, width: 200, height: 200 } });
    loupe.aimAt({ x: 450, y: 300 });
    frame();
    expect(pickOff(90)).toBe(RED);
  });

  it('answers null outside the lens, before a frame, over nothing, and where the picture cannot be drawn again', () => {
    const { loupe, frame, pickOff, onPick } = lensOver({ source: [band('left', GREEN, -1e4, 400)] });
    loupe.aimAt({ x: 401, y: 300 });
    expect(pickOff(0)).toBeNull();
    frame();
    expect([pickOff(0), pickOff(150)]).toEqual([null, null]);
    raster.works = false;
    expect(pickOff(-40)).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });
});
