import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SurfaceFrame, TiledSurface } from './tiledSurface';

function stubBox(el: HTMLElement, left: number, top: number, width: number, height: number): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect);
}

function div(): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  return el;
}

/** A surface over an 800 × 600 container holding tiles `a` and `b`, stepped until it settles. */
function settled(): { surface: TiledSurface; container: HTMLElement; frames: SurfaceFrame[] } {
  const surface = new TiledSurface();
  const container = div();
  stubBox(container, 0, 0, 800, 600);
  const a = div();
  const b = div();
  stubBox(a, 0, 0, 400, 600);
  stubBox(b, 400, 0, 400, 600);
  surface.setContainer(container);
  surface.placeTile('a', a);
  surface.placeTile('b', b);
  const frames: SurfaceFrame[] = [];
  const onFrame = (f: SurfaceFrame) => frames.push(f);
  while (surface.step(onFrame));
  surface.step(onFrame);
  return { surface, container, frames };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('TiledSurface', () => {
  it('retiles when the scope narrows to an element holding no tile', () => {
    const { surface, frames } = settled();
    frames.length = 0;
    const clear = vi.fn();
    surface.holdClear('c', clear);
    surface.setScope(div());
    surface.step((f) => frames.push(f));
    expect(frames).toHaveLength(1);
    expect(frames[0]?.retiled).toBe(true);
    expect(frames[0]?.rects.size).toBe(0);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("runs a released clear on the retile its tile's leaving brings, and on none after", () => {
    const { surface } = settled();
    const clear = vi.fn();
    const release = surface.holdClear('a', clear);
    release();
    surface.placeTile('a', null);
    while (surface.step(() => {}));
    expect(clear).toHaveBeenCalledTimes(1);
    surface.setScope(div());
    while (surface.step(() => {}));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('paints dirty tiles in the order they were registered, whatever order they were dirtied in', () => {
    const { surface } = settled();
    const order: string[] = [];
    surface.holdPainter('a', () => {
      order.push('a');
    });
    surface.holdPainter('b', () => {
      order.push('b');
    });
    surface.invalidate('b');
    surface.invalidate('a');
    surface.step(() => {});
    expect(order).toEqual(['a', 'b']);
  });

  it('retiles and repaints every tile when the container is swapped for one at the same place', () => {
    const { surface, frames } = settled();
    frames.length = 0;
    const next = div();
    stubBox(next, 0, 0, 800, 600);
    surface.setContainer(next);
    surface.step((f) => frames.push(f));
    expect(frames).toHaveLength(1);
    expect(frames[0]?.retiled).toBe(true);
    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);
  });

  it('retiles at the new size when the container resizes and no tile moves', () => {
    const { surface, container, frames } = settled();
    frames.length = 0;
    stubBox(container, 0, 0, 1000, 700);
    surface.invalidateRects();
    surface.step((f) => frames.push(f));
    expect(frames).toHaveLength(1);
    expect(frames[0]?.size).toEqual({ width: 1000, height: 700 });
    expect(frames[0]?.retiled).toBe(true);
    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);
  });

  it('hands the owner a frame at the new size when a container holding no tile resizes', () => {
    const surface = new TiledSurface();
    const container = div();
    stubBox(container, 0, 0, 1600, 600);
    surface.setContainer(container);
    const frames: SurfaceFrame[] = [];
    while (surface.step((f) => frames.push(f)));
    expect(frames.at(-1)?.size).toEqual({ width: 1600, height: 600 });
    frames.length = 0;
    stubBox(container, 0, 0, 1100, 600);
    surface.invalidateRects();
    surface.step((f) => frames.push(f));
    expect(frames).toHaveLength(1);
    expect(frames[0]?.size).toEqual({ width: 1100, height: 600 });
    expect(frames[0]?.retiled).toBe(true);
  });

  it('paints a tile whose painter arrives after its last frame', () => {
    const { surface } = settled();
    const paint = vi.fn();
    surface.holdPainter('a', paint);
    surface.step(() => {});
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('changes nothing when an id nothing holds is dropped', () => {
    const { surface, frames } = settled();
    frames.length = 0;
    surface.setScope(document.body);
    while (surface.step((f) => frames.push(f)));
    frames.length = 0;
    const heard = vi.fn();
    surface.subscribeScope(heard);
    expect(surface.placeTile('gone', null)).toBe(false);
    expect(heard).not.toHaveBeenCalled();
    surface.step((f) => frames.push(f));
    expect(frames).toHaveLength(0);
  });

  it('tells container listeners only when the container really changes', () => {
    const surface = new TiledSurface();
    const heard = vi.fn();
    surface.subscribeContainer(heard);
    const a = div();
    surface.setContainer(a);
    surface.setContainer(a);
    expect(heard).toHaveBeenCalledTimes(1);
    surface.setContainer(div());
    surface.setContainer(null);
    surface.setContainer(null);
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('tells scope listeners when a tile is placed or dropped under a scope', () => {
    const surface = new TiledSurface();
    const scope = div();
    surface.setScope(scope);
    const heard = vi.fn();
    surface.subscribeScope(heard);
    const tile = document.createElement('div');
    scope.append(tile);
    expect(surface.inScope('t')).toBe(false);
    surface.placeTile('t', tile);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(surface.inScope('t')).toBe(true);
    surface.placeTile('t', null);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('paints every other tile, and runs their after-commit work, when one painter throws', () => {
    const { surface } = settled();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ran: string[] = [];
    surface.holdPainter('a', () => {
      throw new Error('context lost');
    });
    surface.holdPainter('b', () => {
      ran.push('b');
      return () => ran.push('b after');
    });
    surface.invalidateAll();
    expect(() => surface.step(() => {})).not.toThrow();
    expect(ran).toEqual(['b', 'b after']);
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('runs every other clear, and the painters, when one clear throws', () => {
    const { surface } = settled();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ran: string[] = [];
    surface.holdClear('x', () => {
      throw new Error('context lost');
    });
    surface.holdClear('y', () => ran.push('y'));
    surface.holdPainter('a', () => {
      ran.push('a');
    });
    surface.setContainer(div());
    expect(() => surface.step(() => {})).not.toThrow();
    expect(ran).toEqual(['y', 'a']);
  });

  it("reads the dpr of the container's own window", () => {
    vi.stubGlobal('devicePixelRatio', 1);
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const view = frame.contentWindow as Window;
    Object.defineProperty(view, 'devicePixelRatio', { configurable: true, value: 2 });
    const container = view.document.createElement('div');
    const tile = view.document.createElement('div');
    view.document.body.append(container, tile);
    stubBox(container, 0, 0, 800, 600);
    stubBox(tile, 0, 0, 100, 100);
    const surface = new TiledSurface();
    surface.setContainer(container);
    surface.placeTile('t', tile);
    const frames: SurfaceFrame[] = [];
    surface.step((f) => frames.push(f));
    expect(frames[0]?.dpr).toBe(2);
    vi.unstubAllGlobals();
  });
});
