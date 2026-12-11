import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import { attachHud } from './attach';
import { createHud } from './hud';
import type { HudHitPayload } from './tool';
import type {
  CanvasExtensionApi,
  ClaimableGesture,
  LayerHit,
  RenderLayer,
} from '@weasel-js/core';
import { DEFAULT_WIDGET_CLAIMS, type Widget } from './widget';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { resolveFontVariant } from '@weasel-js/font';
import { DEFAULT_FONT_FAMILY } from './fonts/registerDefaultFont';
import { createPaintedCursorState } from '@weasel-js/core';

const IDENTITY_VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function makeApi(): CanvasExtensionApi & { _layer?: RenderLayer<unknown> } {
  const api: CanvasExtensionApi & { _layer?: RenderLayer<unknown> } = {
    element: null,
    surface: null,
    getSurfaceRect: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    clientToWorld: (x: number, y: number): [number, number] => [x, y],
    requestRedraw: vi.fn(),
    subscribeFrame: vi.fn(() => () => {}),
    subscribeBeforePaint: vi.fn(() => () => {}),
    subscribeResume: vi.fn(() => () => {}),
    hitTestExtras: vi.fn(() => null),
    registerLayer: vi.fn((layer: RenderLayer<unknown>) => {
      api._layer = layer;
      return () => { api._layer = undefined; };
    }),
    getView: vi.fn(() => IDENTITY_VIEW),
    setView: vi.fn(),
    subscribeView: vi.fn(() => () => {}),
    getPaintedVersion: vi.fn(() => 0),
    paintedCursor: createPaintedCursorState(),
    cursorSink: { setBase() {}, setOverride() {} },
    getDebug: () => null,
    pickAt: async () => 0,
    readIds: async () => ({ x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) }), readIdsSync: () => null, worker: null,
  };
  return api;
}

describe('attachHud', () => {
  beforeEach(() => {
    _resetFontRegistryForTests();
    // Stub fetch so registerDefaultFont's promise resolves
    global.fetch = vi.fn(async () => new Response('{"common":{"lineHeight":1,"base":1,"scaleW":1,"scaleH":1},"info":{"face":"x","size":1},"chars":[],"kernings":[]}')) as never;
    // Stub createImageBitmap (jsdom doesn't implement it)
    global.createImageBitmap = vi.fn(async () => ({ close() {} } as ImageBitmap));
  });

  it('registers a screen-space layer on the canvas', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    expect(api.registerLayer).toHaveBeenCalledTimes(1);
    expect(api._layer?.space).toBe('screen');
  });

  // Every weasel app already registers this same Inter atlas for its own text,
  // and the HUD was fetching a byte-identical second copy of it.
  it('fetches no atlas when the host names a family it has registered', () => {
    attachHud(makeApi(), createHud(), { font: 'sans-serif' });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('draws with the named family rather than the bundled one', () => {
    const hud = createHud();
    const api = makeApi();
    let seen: string | undefined;
    hud.add({
      id: 'w', bounds: { x: 0, y: 0, width: 10, height: 10 }, hidden: false,
      hitTest: () => false, dispose: () => {}, onPointer: () => {},
      draw: (ctx) => {
        seen = ctx.defaultFont;
        return [];
      },
    });
    attachHud(api, hud, { font: 'sans-serif' });
    api._layer?.draw(null, IDENTITY_VIEW, { width: 10, height: 10, dpr: 1 });
    expect(seen).toBe('sans-serif');
  });

  it('fetches no atlas until a widget lays out text', () => {
    attachHud(makeApi(), createHud());
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('fetches the host\'s own copy when given atlas urls', () => {
    attachHud(makeApi(), createHud(), {
      font: { metricsUrl: '/app/inter.json', atlasUrl: '/app/inter.png' },
    });
    resolveFontVariant(DEFAULT_FONT_FAMILY, 400, 'normal');
    expect(global.fetch).toHaveBeenCalledWith('/app/inter.json');
    expect(global.fetch).toHaveBeenCalledWith('/app/inter.png');
  });

  it('binds the HUD (hud.attached is true after attach)', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    expect(hud.attached).toBe(true);
  });

  it('returns a detach function that unregisters and unbinds', () => {
    const hud = createHud();
    const api = makeApi();
    const detach = attachHud(api, hud);
    detach();
    expect(hud.attached).toBe(false);
    expect(api._layer).toBeUndefined();
  });

  it('throws if the HUD is already attached', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    expect(() => attachHud(api, hud)).toThrow();
  });

  it('onUncapturedMove fires hovermove on the topmost-hit widget', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    const hoverFn = vi.fn();
    const btn = hud.button({ id: 'b', x: 10, y: 10, width: 50, height: 20, label: 'x' });
    btn.subscribe('hover', hoverFn);

    // Simulate the canvas dispatching onUncapturedMove under identity view
    // (worldX/Y = canvas pixels).
    api._layer!.onUncapturedMove!(20, 15, {} as PointerEvent, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100 });
    expect(hoverFn).toHaveBeenCalledTimes(1);
  });

  it('fires hovermove for every move inside a widget, not only on entry', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    const seen: { x: number; y: number }[] = [];
    hud.add({
      id: 'w', bounds: { x: 0, y: 0, width: 100, height: 100 }, hidden: false,
      draw: () => [], hitTest: () => true, dispose: () => {},
      onPointer: (e) => { if (e.type === 'hovermove') seen.push({ x: e.x, y: e.y }); },
    });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    api._layer!.onUncapturedMove!(10, 10, {} as PointerEvent, view, { width: 100, height: 100 });
    api._layer!.onUncapturedMove!(40, 60, {} as PointerEvent, view, { width: 100, height: 100 });
    expect(seen).toEqual([{ x: 10, y: 10 }, { x: 40, y: 60 }]);
  });

  it('sends no hoverleave to a widget taken off the HUD while hovered', () => {
    const hud = createHud();
    const api = makeApi();
    const detach = attachHud(api, hud);
    const types: string[] = [];
    const w: Widget = {
      id: 'w', bounds: { x: 0, y: 0, width: 100, height: 100 }, hidden: false,
      draw: () => [], hitTest: () => true, dispose: () => { types.push('dispose'); },
      onPointer: (e) => { types.push(e.type); },
    };
    hud.add(w);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    api._layer!.onUncapturedMove!(10, 10, {} as PointerEvent, view, { width: 100, height: 100 });
    hud.remove(w);
    api._layer!.onUncapturedMove!(20, 20, {} as PointerEvent, view, { width: 100, height: 100 });
    api._layer!.onUncapturedLeave!();
    detach();
    expect(types).toEqual(['hovermove', 'dispose']);
  });

  it('sends no hoverleave to a hovered widget taken off the HUD over a decoration twin, when the pointer next moves', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    const heard: string[] = [];
    const box = { x: 0, y: 0, width: 80, height: 76 };
    const ws = [hud.rect({ id: 'w0', ...box, fill: '#000', claims: ['wheel'] }), hud.rect({ id: 'w1', ...box, fill: '#000' })];
    ws.forEach((w, i) => {
      const real = w.onPointer.bind(w);
      w.onPointer = (e) => { heard.push(`${e.type} ${i}`); real(e); };
    });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    api._layer!.onUncapturedMove!(0, 0, null as never, view, { width: 400, height: 300 });
    hud.remove(ws[0]!);
    api._layer!.onUncapturedMove!(0, 0, null as never, view, { width: 400, height: 300 });
    expect(heard).toEqual(['hovermove 0']);
  });

  it('detach sends hoverleave so a widget is not stranded hovered', () => {
    const hud = createHud();
    const api = makeApi();
    const detach = attachHud(api, hud);
    const types: string[] = [];
    hud.add({
      id: 'w', bounds: { x: 0, y: 0, width: 100, height: 100 }, hidden: false,
      draw: () => [], hitTest: () => true, dispose: () => {},
      onPointer: (e) => { types.push(e.type); },
    });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    api._layer!.onUncapturedMove!(10, 10, {} as PointerEvent, view, { width: 100, height: 100 });
    detach();
    expect(types).toEqual(['hovermove', 'hoverleave']);
  });

  it('layer.draw draws with the theme passed to attachHud', () => {
    const hud = createHud();
    const canvas = document.createElement('canvas');
    // Set the property the pre-Plan-B implementation would have read back.
    // It must NOT reach the HUD any more — the theme argument is the only input.
    canvas.style.setProperty('--wzl-surface-raised', '#abcdef');
    document.body.appendChild(canvas);
    try {
      const api: CanvasExtensionApi = {
        element: canvas,
        surface: canvas,
        getSurfaceRect: () => ({ x: 0, y: 0, width: 0, height: 0 }),
        clientToWorld: (x: number, y: number): [number, number] => [x, y],
        requestRedraw: vi.fn(),
        subscribeFrame: vi.fn(() => () => {}),
        subscribeBeforePaint: vi.fn(() => () => {}),
        subscribeResume: vi.fn(() => () => {}),
        hitTestExtras: vi.fn(() => null),
        registerLayer: vi.fn(() => () => {}),
        getView: vi.fn(() => IDENTITY_VIEW),
        setView: vi.fn(),
        subscribeView: vi.fn(() => () => {}),
        getPaintedVersion: vi.fn(() => 0),
        paintedCursor: createPaintedCursorState(),
        cursorSink: { setBase() {}, setOverride() {} },
        getDebug: () => null,
        pickAt: async () => 0,
        readIds: async () => ({ x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) }), readIdsSync: () => null, worker: null,
      };
      const theme = { ...resolveTheme(weaselTheme, { mode: 'dark' }), '--wzl-surface-raised': '#123456' };
      attachHud(api, hud, { theme });
      hud.button({ id: 'b', x: 0, y: 0, width: 50, height: 20, label: 'x' });
      const registeredLayer = (api.registerLayer as ReturnType<typeof vi.fn>).mock.calls[0][0];
      const cmds = registeredLayer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
      const buttonBody = cmds.find((c: { kind: string }) => c.kind === 'path') as { fill: { paint: { color: string } } };
      expect(buttonBody.fill.paint.color).toBe('#123456');
    } finally {
      canvas.remove();
    }
  });

  it('defaults to the built-in theme when none is passed', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.button({ id: 'b', x: 0, y: 0, width: 50, height: 20, label: 'x' });
    const registeredLayer = (api.registerLayer as ReturnType<typeof vi.fn>).mock.calls[0][0];
    const cmds = registeredLayer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    const buttonBody = cmds.find((c: { kind: string }) => c.kind === 'path') as { fill: { paint: { color: string } } };
    expect(buttonBody.fill.paint.color).toBe(resolveTheme(weaselTheme, { mode: 'dark' })['--wzl-surface-raised']);
  });

  it('draws content beneath frames, clipped to contentRect', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    const layer = api._layer!;

    const win = hud.window({
      id: 'w', x: 10, y: 10, width: 100, height: 80, title: 'T',
      content: () => [{
        kind: 'path',
        path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 },
        fill: { paint: { kind: 'solid', color: '#f00' } },
      }],
    });

    const cmds = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300, dpr: 1 });
    expect(cmds[0].kind).toBe('group');
    expect((cmds[0] as { clip?: unknown }).clip).toMatchObject({
      kind: 'rect',
      x: win.contentRect.x, y: win.contentRect.y,
      width: win.contentRect.width, height: win.contentRect.height,
    });
    expect(cmds.length).toBeGreaterThan(1);   // frame commands follow
  });

  it('draws every content pass before any frame, across windows', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    const layer = api._layer!;

    const painter = () => [{
      kind: 'path' as const,
      path: { kind: 'rect' as const, x: 0, y: 0, width: 5, height: 5 },
      fill: { paint: { kind: 'solid' as const, color: '#f00' } },
    }];
    hud.window({ id: 'a', x: 10, y: 10, width: 100, height: 80, title: 'A', content: painter });
    hud.window({ id: 'b', x: 200, y: 10, width: 100, height: 80, title: 'B', content: painter });

    const kinds = layer
      .draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300, dpr: 1 })
      .map((c) => c.kind);
    // Interleaving per widget (content, frame, content, frame) would let the
    // second window's content paint over the first window's border.
    expect(kinds.slice(0, 2)).toEqual(['group', 'group']);
    expect(kinds.indexOf('path')).toBeGreaterThan(kinds.lastIndexOf('group'));
  });
});

describe('attachHud claims', () => {
  beforeEach(() => {
    _resetFontRegistryForTests();
    global.fetch = vi.fn(async () => new Response('{"common":{"lineHeight":1,"base":1,"scaleW":1,"scaleH":1},"info":{"face":"x","size":1},"chars":[],"kernings":[]}')) as never;
    global.createImageBitmap = vi.fn(async () => ({ close() {} } as ImageBitmap));
  });

  const IDENTITY = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const DIMS = { width: 100, height: 100, dpr: 1 };

  function widgetAt(id: string, claims?: readonly ClaimableGesture[]): Widget {
    return {
      id,
      bounds: { x: 0, y: 0, width: 50, height: 50 },
      hidden: false,
      draw: () => [],
      hitTest: () => true,
      ...(claims !== undefined ? { claims } : {}),
      onPointer: () => {},
      dispose: () => {},
    };
  }

  function hitAt(api: ReturnType<typeof makeApi>) {
    return api._layer!.hitTest!(10, 10, undefined, IDENTITY, DIMS) as
      (LayerHit<{ widget: Widget }> & { claimedKinds?: readonly ClaimableGesture[] }) | null;
  }

  it('the hit walk descends past a widget that claims nothing', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('under'));
    hud.add(widgetAt('decoration', []));
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('under');
  });

  it('sends a gesture the top widget declines to the widget beneath that claims it', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('under', ['pointer']));
    hud.add(widgetAt('over', ['wheel']));
    const hit = hitAt(api) as (LayerHit<HudHitPayload> & { claimedKinds?: readonly ClaimableGesture[] }) | null;
    expect(hit?.initialScratch?.widget.id).toBe('over');
    expect(hit?.initialScratch?.claimants.pointer?.id).toBe('under');
    expect(hit?.initialScratch?.claimants.wheel?.id).toBe('over');
    expect(hit?.claimedKinds).toEqual(['wheel', 'pointer']);
  });

  it('reads a widget’s claims at each hit-test, so a getter can change them', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    let interactive = false;
    hud.add(widgetAt('under'));
    hud.add({
      ...widgetAt('modal'),
      get claims(): readonly ClaimableGesture[] { return interactive ? ['pointer'] : []; },
    });
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('under');
    interactive = true;
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('modal');
    // `modal` takes the press; the gestures it declines go on to `under`.
    expect(hitAt(api)?.claimedKinds).toEqual(['pointer', 'doubleClick', 'contextMenu', 'longPress']);
  });

  it('a kit rect stops the walk once setClaims gives it something to consume', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('under'));
    const scrim = hud.rect({ id: 'scrim', x: 0, y: 0, width: 50, height: 50, fill: '#000' });
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('under');
    scrim.setClaims(['pointer', 'wheel']);
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('scrim');
    expect(hitAt(api)?.claimedKinds).toEqual(['pointer', 'wheel', 'doubleClick', 'contextMenu', 'longPress']);
    scrim.setClaims([]);
    expect(hitAt(api)?.initialScratch?.widget.id).toBe('under');
  });

  it('the hit walk stops at an interior that passes, claiming nothing', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('under'));
    hud.add({ ...widgetAt('lens'), hitTest: () => false, passes: () => true });
    expect(hitAt(api)).toBeNull();
  });

  it('the layer hit carries the widget claim set', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('scroller', ['pointer', 'wheel']));
    expect(hitAt(api)?.claimedKinds).toEqual(['pointer', 'wheel', 'doubleClick', 'contextMenu', 'longPress']);
  });

  it('a widget declaring nothing carries the default claim set', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('plain'));
    expect(hitAt(api)?.claimedKinds).toEqual(DEFAULT_WIDGET_CLAIMS);
  });

  it('the layer hit floats over the canvas, so a tool reaching through chrome does not reach through it', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('plain'));
    expect(hitAt(api)?.floats).toBe(true);
  });

  it('a widget that claims the pointer reports a pointer cursor by default', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('plain'));
    expect(hitAt(api)?.cursor).toBe('pointer');
  });

  it('a widget that claims no pointer gesture reports no cursor', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('scroller', ['wheel']));
    expect(hitAt(api)?.cursor).toBeUndefined();
  });

  it('a widget’s own cursorAt beats the default', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add({ ...widgetAt('resizer'), cursorAt: () => 'nwse-resize' });
    expect(hitAt(api)?.cursor).toBe('nwse-resize');
  });

  it('a HUD of nothing but decoration produces no hit at all', () => {
    const hud = createHud();
    const api = makeApi();
    attachHud(api, hud);
    hud.add(widgetAt('decoration', []));
    expect(hitAt(api)).toBeNull();
  });
});
