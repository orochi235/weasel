import { describe, it, expect, vi } from 'vitest';
import { rememberBackend } from '@weasel-js/core/testing/canvas';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { createHud, type Hud } from '../hud';
import { createLoupe } from './createLoupe';
import { LOUPE_AIM_ID } from '@weasel-js/loupe';
import { createHudContribution } from '../tool';
import type { RenderLayer, View } from '@weasel-js/core';
import { releaseImageSource } from '@weasel-js/core/renderer';

vi.mock('@weasel-js/core/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core/renderer')>()),
  releaseImageSource: vi.fn(),
}));

const tokens = resolveTheme(weaselTheme, { mode: 'dark' });
const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const dims = { width: 800, height: 600, dpr: 1 };

function makeElement() {
  const el = document.createElement('canvas');
  el.width = 800; el.height = 600;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
    { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect,
  );
  return el;
}

/** Bind the hud to a host whose frame subscribers a test can fire by hand.
 *  Returns a `frame()` that lands one paint. */
function bindHost(hud: Hud): () => void {
  const subs = new Set<() => void>();
  hud.bind({
    requestRedraw: () => {},
    subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; },
  });
  return () => { for (const fn of [...subs]) fn(); };
}

/** Run `loupe.aim` from the entry built with `hud`, unpressed, at a client point. */
function aimAt(hud: Hud, x: number, y: number): void {
  const aim = createHudContribution(hud).actions!.find((a) => a.id === LOUPE_AIM_ID)!;
  if (aim.invoker?.timing !== 'immediate') throw new Error('loupe.aim is not immediate');
  aim.invoker.run({} as never, { clientX: x, clientY: y });
}

const source: RenderLayer<unknown>[] = [{
  id: 'src', label: 'src', space: 'world',
  draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind: 'solid', color: '#0f0' } } }],
}];

describe('createLoupe', () => {
  it('creates a window widget on the hud', () => {
    const hud = createHud();
    bindHost(hud);
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: () => {} });
    expect(hud.widgets()).toContain(loupe.window);
  });

  it('takes no pointer listeners of its own: its aim comes through the dispatcher', () => {
    const hud = createHud();
    bindHost(hud);
    const el = makeElement();
    const add = vi.spyOn(el, 'addEventListener');
    createLoupe({ hud, canvas: el, source, requestRedraw: () => {} });
    expect(add.mock.calls.map(([type]) => type).filter((t) => t.startsWith('pointer'))).toEqual([]);
  });

  it('stops redrawing once the window is removed through the HUD', () => {
    const hud = createHud();
    bindHost(hud);
    const redraw = vi.fn();
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: redraw });
    hud.remove(loupe.window);
    // The next pointer sample is the one that notices and tears down.
    aimAt(hud, 400, 300);
    redraw.mockClear();
    aimAt(hud, 300, 200);
    expect(redraw).not.toHaveBeenCalled();
  });

  it('is driven by the aim of an entry built with its HUD, until disposed', () => {
    const hud = createHud();
    bindHost(hud);
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: () => {} });
    aimAt(hud, 400, 300);
    expect(loupe.aim).toEqual({ x: 400, y: 300 });
    loupe.dispose();
    aimAt(hud, 500, 300);
    expect(loupe.aim).toEqual({ x: 400, y: 300 });
  });

  it('aimAt after dispose does nothing', () => {
    const hud = createHud();
    bindHost(hud);
    const redraw = vi.fn();
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: redraw });
    loupe.dispose();
    redraw.mockClear();
    loupe.aimAt({ x: 400, y: 300 });
    expect(redraw).not.toHaveBeenCalled();
  });

  it('vector mode paints the source through a magnified inner view', () => {
    const hud = createHud();
    bindHost(hud);
    const seen: View[] = [];
    const spied: RenderLayer<unknown>[] = [{
      ...source[0],
      draw: (data, v, d) => { seen.push(v); return source[0].draw(data, v, d); },
    }];
    const loupe = createLoupe({ hud, canvas: makeElement(), source: spied, requestRedraw: () => {}, factor: 4 });
    loupe.aimAt({ x: 400, y: 300 });   // outside the default window bounds
    const rect = loupe.window.contentRect;
    const cmds = loupe.window.content!({ data: null, view, dims, rect, defaultFont: 'D', color: () => '#000000', tokens });
    expect(cmds.length).toBeGreaterThan(0);
    expect(cmds[0].kind).toBe('group');
    // The source is drawn through an inner view magnified by `factor` and
    // centered on the aim point.
    expect(seen).toHaveLength(1);
    expect(seen[0].scale).toEqual({ x: 4, y: 4 });
    expect(seen[0].x).toBeCloseTo(400 - rect.width / 2 / 4);
    expect(seen[0].y).toBeCloseTo(300 - rect.height / 2 / 4);
  });

  it('freezes the aim while the pointer is over the window', () => {
    const hud = createHud();
    bindHost(hud);
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: () => {} });
    loupe.window.setBounds({ x: 0, y: 0, width: 200, height: 150 });
    loupe.aimAt({ x: 400, y: 300 });
    const before = loupe.aim;
    loupe.aimAt({ x: 50, y: 50 });        // inside the window
    expect(loupe.aim).toEqual(before);
  });

  it('setMode switches the painter and requests a redraw', () => {
    const hud = createHud();
    bindHost(hud);
    const requestRedraw = vi.fn();
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw });
    requestRedraw.mockClear();
    loupe.setMode('pixel');
    expect(loupe.mode).toBe('pixel');
    expect(requestRedraw).toHaveBeenCalled();
  });

  it('reports the hex color under the aim point off the frame that painted', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    let reads = 0;
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (
        _x: number, _y: number, _w: number, _h: number, _f: number, _t: number,
        buf: Uint8Array,
      ) => {
        reads++;
        buf[0] = 0x0a; buf[1] = 0x7b; buf[2] = 0xd5; buf[3] = 255;
      },
    } as unknown as WebGL2RenderingContext);
    const onColorChange = vi.fn();
    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {}, onColorChange });
    loupe.aimAt({ x: 400, y: 300 });
    // A read here would return the frame before the aim.
    expect(reads).toBe(0);
    expect(loupe.color).toBeNull();

    frame();
    expect(loupe.color).toBe('#0a7bd5');
    expect(onColorChange).toHaveBeenCalledWith('#0a7bd5');
  });

  it('reports no color over a transparent pixel', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, buf: Uint8Array) => { buf.fill(0); },
    } as unknown as WebGL2RenderingContext);
    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {} });
    loupe.aimAt({ x: 400, y: 300 });
    frame();
    expect(loupe.color).toBeNull();
  });

  it('reads a detached pane at its own rect of the surface', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = document.createElement('canvas');
    el.width = 820; el.height = 400;
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: 820, height: 400, right: 820, bottom: 400, x: 0, y: 0, toJSON: () => ({}) } as DOMRect,
    );
    const reads: { x: number; y: number; width: number; height: number }[] = [];
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (x: number, y: number, w: number, h: number) => { reads.push({ x, y, width: w, height: h }); },
    } as unknown as WebGL2RenderingContext);
    vi.stubGlobal('createImageBitmap', vi.fn(() => new Promise<ImageBitmap>(() => {})));

    const pane = { x: 420, y: 20, width: 380, height: 360 };
    const loupe = createLoupe({
      hud, canvas: el, source, requestRedraw: () => {}, region: () => pane,
    });
    // The aim is pane-local, the way the pane's input box measures it.
    loupe.aimAt({ x: 300, y: 50 });
    frame();
    reads.length = 0;
    loupe.pick();
    expect(reads).toEqual([{ x: 720, y: 400 - 70 - 1, width: 1, height: 1 }]);

    // A lens region near the pane's corner stops at the pane, not at the
    // surface's edge, which is across the neighboring pane.
    loupe.setMode('pixel');
    loupe.aimAt({ x: 0, y: 0 });
    reads.length = 0;
    frame();
    const lens = reads.find((r) => r.width > 1)!;
    expect(lens.x).toBe(420);
    expect(lens.y).toBe(400 - 20 - lens.height);

    loupe.dispose();
    vi.unstubAllGlobals();
  });

  it('a lens that is a view reads its canvas\u2019s own pane without a region', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = document.createElement('canvas');
    el.width = 820; el.height = 400;
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: 820, height: 400, right: 820, bottom: 400, x: 0, y: 0, toJSON: () => ({}) } as DOMRect,
    );
    const reads: { x: number; y: number }[] = [];
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (x: number, y: number) => { reads.push({ x, y }); },
    } as unknown as WebGL2RenderingContext);
    const pane = { x: 420, y: 20, width: 380, height: 360 };
    const views = {
      addView: vi.fn(() => ({ id: 'lens', draw: () => [], remove: () => {} })),
      getSurfaceRect: () => pane,
    };
    const loupe = createLoupe({ hud, canvas: el, requestRedraw: () => {}, views });
    loupe.aimAt({ x: 300, y: 50 });
    frame();
    reads.length = 0;
    loupe.pick();
    expect(reads).toEqual([{ x: 720, y: 400 - 70 - 1 }]);
    loupe.dispose();
  });

  it('answers no pick before a frame has landed', () => {
    const hud = createHud();
    bindHost(hud);
    const el = makeElement();
    // A context this loupe opened first would be one no renderer asked for:
    // no stencil buffer, on a canvas every tenant shares.
    const getContext = vi.spyOn(el, 'getContext');
    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {} });
    loupe.aimAt({ x: 400, y: 300 });
    expect(loupe.pick()).toBeNull();
    expect(getContext).not.toHaveBeenCalled();
  });

  it('a click in the lens picks the color the lens shows there', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    const reads: { x: number; y: number }[] = [];
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (
        x: number, y: number, _w: number, _h: number, _f: number, _t: number,
        buf: Uint8Array,
      ) => {
        reads.push({ x, y });
        buf[0] = 0x11; buf[1] = 0x22; buf[2] = 0x33; buf[3] = 255;
      },
    } as unknown as WebGL2RenderingContext);

    const onPick = vi.fn();
    const loupe = createLoupe({
      hud, canvas: el, source, requestRedraw: () => {}, factor: 8, onPick,
    });
    loupe.aimAt({ x: 400, y: 300 });
    frame();
    reads.length = 0;

    // 40 CSS px right of the lens center at 8x is 5 px right of the aim; the
    // readback is bottom-up, so y counts from the far edge.
    const rect = loupe.window.contentRect;
    const hex = loupe.pick({ x: rect.x + rect.width / 2 + 40, y: rect.y + rect.height / 2 });
    expect(hex).toBe('#112233');
    expect(onPick).toHaveBeenCalledWith('#112233');
    expect(reads).toEqual([{ x: 405, y: 600 - 300 - 1 }]);
  });

  it('picks at the aim point when given no point', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    const reads: { x: number; y: number }[] = [];
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (x: number, y: number) => { reads.push({ x, y }); },
    } as unknown as WebGL2RenderingContext);
    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {} });
    loupe.aimAt({ x: 400, y: 300 });
    frame();
    reads.length = 0;
    loupe.pick();
    expect(reads).toEqual([{ x: 400, y: 600 - 300 - 1 }]);
  });

  it('declines a pick that maps back under the window itself', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, buf: Uint8Array) => {
        buf.fill(255);
      },
    } as unknown as WebGL2RenderingContext);
    const onPick = vi.fn();
    const loupe = createLoupe({
      hud, canvas: el, source, requestRedraw: () => {}, factor: 2, onPick,
    });
    // Aim just past the window's left edge, then pick from the right half of
    // the lens: at 2x that lands back inside the frame, whose pixels are
    // chrome rather than artwork.
    loupe.window.setBounds({ x: 100, y: 100, width: 220, height: 200 });
    loupe.aimAt({ x: 96, y: 200 });
    frame();
    const rect = loupe.window.contentRect;
    expect(loupe.pick({ x: rect.x + rect.width - 1, y: rect.y + rect.height / 2 })).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('pixel mode paints its backdrop before the first readback settles', () => {
    const hud = createHud();
    bindHost(hud);
    const loupe = createLoupe({
      hud, canvas: makeElement(), source, requestRedraw: () => {},
      mode: 'pixel', background: '#123456',
    });
    const rect = loupe.window.contentRect;
    const cmds = loupe.window.content!({ data: null, view, dims, rect, defaultFont: 'D', color: () => '#000000', tokens });
    // Nothing is read under the aim yet, so the picture is see-through.
    expect(cmds).toEqual([{
      kind: 'group', alpha: 0.35,
      children: [{
        kind: 'path',
        path: { kind: 'rect', x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        fill: { paint: { kind: 'solid', color: '#123456' } },
      }],
    }]);
  });

  it('pixel mode reads back on the frame that painted, not on the aim', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: () => {},
    } as unknown as WebGL2RenderingContext);
    const createImageBitmap = vi.fn(() => new Promise<ImageBitmap>(() => {}));
    vi.stubGlobal('createImageBitmap', createImageBitmap);

    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {}, mode: 'pixel' });
    loupe.aimAt({ x: 400, y: 100 });
    // Reading here would sample the frame before this aim: no paint has landed
    // since it, so the buffer still holds the previous one.
    expect(createImageBitmap).not.toHaveBeenCalled();

    frame();
    expect(createImageBitmap).toHaveBeenCalledTimes(1);

    loupe.dispose();
    vi.unstubAllGlobals();
  });

  it('pixel mode re-reads after an in-flight readback settles', async () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    const reads: number[] = [];
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
      readPixels: (_x: number, y: number) => { reads.push(y); },
    } as unknown as WebGL2RenderingContext);

    const settles: (() => void)[] = [];
    const createImageBitmap = vi.fn(
      () => new Promise<ImageBitmap>((resolve) => {
        settles.push(() => resolve({ close: () => {} } as ImageBitmap));
      }),
    );
    vi.stubGlobal('createImageBitmap', createImageBitmap);

    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {}, mode: 'pixel' });
    loupe.aimAt({ x: 400, y: 100 });
    frame();
    expect(createImageBitmap).toHaveBeenCalledTimes(1);

    // Two more aims, and their frames, land while the first bitmap is in flight.
    loupe.aimAt({ x: 400, y: 200 });
    frame();
    loupe.aimAt({ x: 400, y: 300 });
    frame();
    expect(createImageBitmap).toHaveBeenCalledTimes(1);

    settles[0]();
    await Promise.resolve();
    await Promise.resolve();

    // The trailing refresh runs once, on the next frame, against the final aim
    // rather than the one that was current when the readback started.
    frame();
    expect(createImageBitmap).toHaveBeenCalledTimes(2);
    const region = reads[reads.length - 1];
    expect(region).not.toBe(reads[0]);

    // A frame with no aim behind it does not re-read.
    settles[1]();
    await Promise.resolve();
    await Promise.resolve();
    frame();
    expect(createImageBitmap).toHaveBeenCalledTimes(2);

    loupe.dispose();
    vi.unstubAllGlobals();
  });

  it('pixel mode releases a replaced bitmap from the renderer, and the last one on dispose', async () => {
    const hud = createHud();
    const frame = bindHost(hud);
    const el = makeElement();
    rememberBackend(el, 'webgl2');
    vi.spyOn(el, 'getContext').mockReturnValue({
      drawingBufferHeight: el.height, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, readPixels: () => {},
    } as unknown as WebGL2RenderingContext);
    const bitmaps = [{ close: vi.fn() }, { close: vi.fn() }] as unknown as ImageBitmap[];
    let made = 0;
    vi.stubGlobal('createImageBitmap', vi.fn(() => Promise.resolve(bitmaps[made++])));
    const release = vi.mocked(releaseImageSource);
    release.mockClear();

    const loupe = createLoupe({ hud, canvas: el, source, requestRedraw: () => {}, mode: 'pixel' });
    loupe.aimAt({ x: 400, y: 100 });
    frame();
    await Promise.resolve();
    await Promise.resolve();
    expect(release).not.toHaveBeenCalled();

    loupe.aimAt({ x: 400, y: 200 });
    frame();
    await Promise.resolve();
    await Promise.resolve();
    expect(made).toBe(2);
    expect(release.mock.calls).toEqual([[bitmaps[0]]]);

    loupe.dispose();
    expect(release.mock.calls).toEqual([[bitmaps[0]], [bitmaps[1]]]);
    vi.unstubAllGlobals();
  });

  it('dispose removes the window', () => {
    const hud = createHud();
    bindHost(hud);
    const loupe = createLoupe({ hud, canvas: makeElement(), source, requestRedraw: () => {} });
    loupe.dispose();
    expect(hud.widgets()).not.toContain(loupe.window);
  });
});

describe('createLoupe on a shared canvas', () => {
  it('gives each lens a view and a window id of its own', () => {
    const hud = createHud();
    bindHost(hud);
    const ids: string[] = [];
    const views = {
      addView: vi.fn((v: { id: string }) => { ids.push(v.id); return { id: v.id, draw: () => [], remove: () => {} }; }),
      getSurfaceRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    };
    const a = createLoupe({ hud, canvas: makeElement(), requestRedraw: () => {}, views });
    const b = createLoupe({ hud, canvas: makeElement(), requestRedraw: () => {}, views });
    expect(new Set(ids).size).toBe(2);
    expect(a.window.id).not.toBe(b.window.id);
    a.dispose(); b.dispose();
  });

  it('takes an interactive lens view off its canvas once its window is taken off the HUD', () => {
    const hud = createHud();
    const frame = bindHost(hud);
    let bounds: unknown = null;
    const remove = vi.fn();
    const views = {
      addView: vi.fn((v: { id: string; bounds?: unknown }) => {
        bounds = v.bounds;
        return { id: v.id, draw: () => [], remove };
      }),
      getSurfaceRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    };
    const loupe = createLoupe({ hud, canvas: makeElement(), requestRedraw: () => {}, views, interactive: true });
    hud.remove(loupe.window);
    expect((bounds as () => unknown)()).toMatchObject({ width: 0, height: 0 });
    frame();
    expect(remove).toHaveBeenCalled();
  });
});
