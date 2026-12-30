import { createCanvasSource } from '@weasel-js/loupe';
import { describe, expect, it, vi } from 'vitest';
import { uprightPlacement } from './placement';
import { drawSourceLens, hasArea, resolveLoupeSource, sourceBoxIn } from './sourceLens';

function canvas(width = 200, height = 100): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** Draws `el` at `at`, at its own layout size: jsdom lays nothing out. */
function layOut(el: HTMLElement, at: DOMRect): void {
  Object.defineProperty(el, 'offsetWidth', { value: at.width });
  Object.defineProperty(el, 'offsetHeight', { value: at.height });
  el.getBoundingClientRect = () => at;
}

/** A borderless frame filling the page from its top left, since a frame with no area shows nothing. */
function framed(): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  frame.style.border = '0';
  document.body.append(frame);
  layOut(frame, new DOMRect(0, 0, 400, 300));
  return frame;
}

describe('resolveLoupeSource', () => {
  it('passes a CanvasSource through', () => {
    const s = createCanvasSource(canvas());
    expect(resolveLoupeSource(s)).toBe(s);
  });

  it('makes one source per canvas, however often a getter returns it', () => {
    const c = canvas();
    const get = () => c;
    const a = resolveLoupeSource(get);
    expect(a?.canvas).toBe(c);
    expect(resolveLoupeSource(get)).toBe(a);
    expect(resolveLoupeSource(c)).toBe(a);
  });

  it('is null while a getter has nothing yet', () => {
    expect(resolveLoupeSource(() => null)).toBeNull();
    expect(resolveLoupeSource(undefined)).toBeNull();
  });
});

describe('sourceBoxIn', () => {
  it('prefers the box the source declares', () => {
    const box = { x: 4, y: 5, width: 6, height: 7 };
    expect(sourceBoxIn(createCanvasSource(canvas(), { box: () => box }), null)).toBe(box);
  });

  it('falls back to the whole host for a canvas that is not on the page', () => {
    const host = document.createElement('div');
    host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 150 }) as DOMRect;
    expect(sourceBoxIn(createCanvasSource(canvas()), host)).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 150,
    });
  });

  it('measures a laid-out canvas against the host', () => {
    const host = document.createElement('div');
    const c = canvas();
    host.append(c);
    document.body.append(host);
    host.getBoundingClientRect = () => ({ left: 100, top: 50, width: 300, height: 150 }) as DOMRect;
    c.getBoundingClientRect = () => ({ left: 120, top: 60, width: 100, height: 50 }) as DOMRect;
    expect(sourceBoxIn(createCanvasSource(c), host)).toEqual({
      x: 20,
      y: 10,
      width: 100,
      height: 50,
    });
    host.remove();
  });

  it('gives a canvas on the page but not shown no area, rather than the whole host', () => {
    const host = document.createElement('div');
    const c = canvas();
    host.append(c);
    document.body.append(host);
    host.getBoundingClientRect = () => ({ left: 100, top: 50, width: 300, height: 150 }) as DOMRect;
    c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
    const box = sourceBoxIn(createCanvasSource(c), host);
    expect(box.width).toBe(0);
    expect(box.height).toBe(0);
    host.remove();
  });

  it('measures a laid-out canvas from another document, such as an iframe', () => {
    const frame = framed();
    const doc = frame.contentDocument as Document;
    const c = doc.createElement('canvas');
    c.width = 200;
    c.height = 100;
    doc.body.append(c);
    expect(c instanceof HTMLCanvasElement).toBe(false);
    const host = document.createElement('div');
    document.body.append(host);
    host.getBoundingClientRect = () => ({ left: 100, top: 50, width: 300, height: 150 }) as DOMRect;
    layOut(c, new DOMRect(120, 60, 100, 50));
    expect(sourceBoxIn(createCanvasSource(c), host)).toEqual({
      x: 20,
      y: 10,
      width: 100,
      height: 50,
    });
    frame.remove();
    host.remove();
  });

  it("measures in the host's own CSS px when an ancestor transform scales it", () => {
    const host = document.createElement('div');
    const c = canvas();
    host.append(c);
    document.body.append(host);
    // A 300×150 host shown at twice its size.
    Object.defineProperty(host, 'offsetWidth', { value: 300 });
    Object.defineProperty(host, 'offsetHeight', { value: 150 });
    host.getBoundingClientRect = () => ({ left: 100, top: 50, width: 600, height: 300 }) as DOMRect;
    c.getBoundingClientRect = () => ({ left: 140, top: 70, width: 200, height: 100 }) as DOMRect;
    expect(sourceBoxIn(createCanvasSource(c), host)).toEqual({
      x: 20,
      y: 10,
      width: 100,
      height: 50,
    });
    // Without a laid-out canvas, the whole host, in its own px.
    expect(sourceBoxIn(createCanvasSource(canvas()), host)).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 150,
    });
    host.remove();
  });
});

describe('sourceBoxIn for a canvas the page does not draw', () => {
  function laidOut(parent: ParentNode = document.body): HTMLCanvasElement {
    const c = (parent as Node).ownerDocument?.createElement('canvas') ?? canvas();
    c.width = 200;
    c.height = 100;
    parent.append(c);
    layOut(c, new DOMRect(120, 60, 100, 50));
    return c;
  }

  it('gives a visibility: hidden or collapse canvas no area, though it keeps its box', () => {
    const c = laidOut();
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(true);
    c.style.visibility = 'hidden';
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(false);
    c.style.visibility = 'collapse';
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(false);
    c.remove();
  });

  it('gives a canvas inside a content-visibility: hidden element no area', () => {
    const wrap = document.createElement('div');
    wrap.style.setProperty('content-visibility', 'hidden');
    document.body.append(wrap);
    const c = laidOut(wrap);
    const real = window.getComputedStyle.bind(window);
    // jsdom does not parse content-visibility.
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const style = real(el);
      if (el !== wrap) return style;
      return new Proxy(style, {
        get: (t, k) =>
          k === 'getPropertyValue'
            ? (name: string) =>
                name === 'content-visibility' ? 'hidden' : t.getPropertyValue(name)
            : Reflect.get(t, k, t),
      });
    });
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(false);
    spy.mockRestore();
    wrap.remove();
  });

  it('gives a canvas in a hidden iframe no area', () => {
    const frame = framed();
    const c = laidOut((frame.contentDocument as Document).body);
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(true);
    frame.style.visibility = 'hidden';
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(false);
    frame.remove();
  });

  it('still reads a transparent canvas, and a source declaring its own box', () => {
    const c = laidOut();
    c.style.opacity = '0';
    expect(hasArea(sourceBoxIn(createCanvasSource(c), null))).toBe(true);
    c.style.visibility = 'hidden';
    const box = { x: 4, y: 5, width: 6, height: 7 };
    expect(sourceBoxIn(createCanvasSource(c, { box: () => box }), null)).toBe(box);
    c.remove();
  });
});

describe('sourceBoxIn under a flattened host', () => {
  /** A 300×150 host a transform flattens on one axis. */
  function flattened(axis: 'x' | 'y'): HTMLElement {
    const host = document.createElement('div');
    document.body.append(host);
    Object.defineProperty(host, 'offsetWidth', { value: 300 });
    Object.defineProperty(host, 'offsetHeight', { value: 150 });
    host.getBoundingClientRect = () =>
      ({
        left: 100,
        top: 50,
        width: axis === 'x' ? 0 : 300,
        height: axis === 'y' ? 0 : 150,
      }) as DOMRect;
    return host;
  }

  for (const axis of ['x', 'y'] as const) {
    it(`gives a laid-out canvas no area while the host is flattened on ${axis}`, () => {
      const host = flattened(axis);
      const c = canvas();
      document.body.append(c);
      c.getBoundingClientRect = () => ({ left: 120, top: 60, width: 100, height: 50 }) as DOMRect;
      expect(hasArea(sourceBoxIn(createCanvasSource(c), host))).toBe(false);
      host.remove();
      c.remove();
    });

    it(`gives an offscreen canvas, and a source's own box, no area while the host is flattened on ${axis}`, () => {
      const host = flattened(axis);
      expect(hasArea(sourceBoxIn(createCanvasSource(canvas()), host))).toBe(false);
      const box = { x: 4, y: 5, width: 6, height: 7 };
      expect(hasArea(sourceBoxIn(createCanvasSource(canvas(), { box: () => box }), host))).toBe(
        false,
      );
      host.remove();
    });
  }
});

describe('drawSourceLens', () => {
  it('reads the region from the frame it draws, not from a canvas resized since that frame was captured', () => {
    const frame = { width: 100, height: 50 };
    const source = {
      canvas: { width: 200, height: 100 },
      frame: () => frame,
    } as unknown as Parameters<typeof drawSourceLens>[1]['source'];
    const drawImage = vi.fn();
    const ctx = {
      canvas: { width: 40, height: 40 },
      save() {},
      restore() {},
      setTransform() {},
      clearRect() {},
      drawImage,
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    drawSourceLens(ctx, {
      aim: { x: 50, y: 25 },
      factor: 4,
      diameter: 40,
      dpr: 1,
      source,
      placement: uprightPlacement(
        { x: 0, y: 0, width: 100, height: 50 },
        { width: 200, height: 100 },
      ),
    });
    // 40 CSS px at 4× is 10 CSS px of the box, which the 100-px frame holds at one device px each.
    expect(drawImage).toHaveBeenCalledWith(frame, 45, 20, 10, 10, 0, 0, 40, 40);
  });

  it('crops a video frame by its intrinsic size, not its width attribute', () => {
    const frame = { videoWidth: 640, videoHeight: 320, width: 0, height: 0 };
    const source = {
      canvas: { width: 0, height: 0 },
      frame: () => frame,
    } as unknown as Parameters<typeof drawSourceLens>[1]['source'];
    const drawImage = vi.fn();
    const ctx = {
      canvas: { width: 40, height: 40 },
      save() {},
      restore() {},
      setTransform() {},
      clearRect() {},
      drawImage,
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    drawSourceLens(ctx, {
      aim: { x: 160, y: 80 },
      factor: 4,
      diameter: 40,
      dpr: 1,
      source,
      placement: uprightPlacement({ x: 0, y: 0, width: 320, height: 160 }, { width: 0, height: 0 }),
    });
    // 10 CSS px around the aim, at 2 intrinsic px per CSS px.
    expect(drawImage).toHaveBeenCalledWith(frame, 310, 150, 20, 20, 0, 0, 40, 40);
  });

  it('draws nothing from a canvas whose box has no area', () => {
    const source = {
      canvas: { width: 200, height: 100 },
      frame: () => ({ width: 200, height: 100 }),
    } as unknown as Parameters<typeof drawSourceLens>[1]['source'];
    const drawImage = vi.fn();
    const clearRect = vi.fn();
    const ctx = {
      canvas: { width: 40, height: 40 },
      save() {},
      restore() {},
      setTransform() {},
      clearRect,
      drawImage,
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    drawSourceLens(ctx, {
      aim: { x: 50, y: 25 },
      factor: 4,
      diameter: 40,
      dpr: 1,
      source,
      placement: uprightPlacement(
        { x: 10, y: 10, width: 0, height: 0 },
        { width: 200, height: 100 },
      ),
    });
    expect(clearRect).toHaveBeenCalled();
    expect(drawImage).not.toHaveBeenCalled();
  });

  it('clears the whole rounded-up backing store once the source has no frame', () => {
    // 101 CSS px at DPR 1.5 is a 152-px backing store, not 151.5.
    const calls: unknown[][] = [];
    let frame: { width: number; height: number } | null = { width: 200, height: 100 };
    const source = {
      canvas: { width: 200, height: 100 },
      frame: () => frame,
    } as unknown as Parameters<typeof drawSourceLens>[1]['source'];
    const ctx = {
      canvas: { width: 152, height: 152 },
      save: () => calls.push(['save']),
      restore: () => calls.push(['restore']),
      setTransform: (...a: number[]) => calls.push(['setTransform', ...a]),
      clearRect: (...a: number[]) => calls.push(['clearRect', ...a]),
      drawImage: () => calls.push(['drawImage']),
      imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;
    const opts = {
      aim: { x: 100, y: 50 },
      factor: 4,
      diameter: 101,
      dpr: 1.5,
      source,
      placement: uprightPlacement(
        { x: 0, y: 0, width: 200, height: 100 },
        { width: 200, height: 100 },
      ),
    };
    drawSourceLens(ctx, opts);
    frame = null;
    calls.length = 0;
    drawSourceLens(ctx, opts);
    const clear = calls.findIndex((c) => c[0] === 'clearRect');
    expect(calls[clear]).toEqual(['clearRect', 0, 0, 152, 152]);
    expect(calls[clear - 1]).toEqual(['setTransform', 1, 0, 0, 1, 0, 0]);
    expect(calls.some((c) => c[0] === 'drawImage')).toBe(false);
  });
});
