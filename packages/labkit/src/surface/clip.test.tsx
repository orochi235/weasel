/**
 * The arithmetic of cutting a tile to its clipping ancestors, with every box
 * stubbed: jsdom lays nothing out, so these prove which ancestors cut which
 * axis and that the surface reports the result — not that a browser's
 * `overflow` agrees. `AnnotationOverlay.clip.browser.test.tsx` is that check.
 */
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxParent, clipToAncestors } from './clip';
import type { SurfaceFrame, SurfaceHandle } from './useTiledSurface';
import { useTiledSurface } from './useTiledSurface';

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

/** `outer > inner > tile`, attached, each with the overflow given. */
function nest(
  outer: string,
  inner: string,
): { outer: HTMLElement; inner: HTMLElement; tile: HTMLElement } {
  const a = document.createElement('div');
  const b = document.createElement('div');
  const c = document.createElement('div');
  a.style.cssText = outer;
  b.style.cssText = inner;
  a.append(b);
  b.append(c);
  document.body.append(a);
  return { outer: a, inner: b, tile: c };
}

// jsdom's computed style does not expand the `overflow` shorthand.
const BOTH = 'overflow-x: hidden; overflow-y: hidden';

afterEach(() => {
  document.body.replaceChildren();
});

describe('clipToAncestors', () => {
  const box = { left: 100, top: 100, width: 200, height: 100 };

  it('leaves a box alone under ancestors that clip nothing', () => {
    const { outer, tile } = nest('', '');
    stubBox(outer, 0, 0, 10, 10);
    expect(clipToAncestors(tile, box)).toEqual(box);
  });

  it('cuts to every clipping ancestor, not only the nearest', () => {
    const { outer, inner, tile } = nest(BOTH, 'overflow-x: auto; overflow-y: auto');
    stubBox(outer, 150, 0, 1000, 160);
    stubBox(inner, 0, 120, 250, 1000);
    expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 120, width: 100, height: 40 });
  });

  it('cuts only the axis an ancestor clips', () => {
    const { outer, inner, tile } = nest('overflow-x: clip', '');
    stubBox(outer, 150, 150, 50, 10);
    stubBox(inner, 0, 0, 1, 1);
    expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 100, width: 50, height: 100 });
  });

  it('climbs out of a shadow root to the clipping ancestors around its host', () => {
    const { outer, inner } = nest(BOTH, '');
    const root = inner.attachShadow({ mode: 'open' });
    const tile = document.createElement('div');
    root.append(tile);
    stubBox(outer, 150, 0, 1000, 1000);
    expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 100, width: 150, height: 100 });
  });

  it("climbs out of a shadow root made in another realm's document, as a same-origin iframe's", () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument as Document;
    const host = doc.createElement('div');
    doc.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const tile = doc.createElement('div');
    root.append(tile);
    expect(root instanceof ShadowRoot).toBe(false);
    expect(boxParent(tile)).toBe(host);
  });

  it('follows a slotted element through its slot', () => {
    const { outer } = nest('', '');
    const host = document.createElement('div');
    outer.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const pane = document.createElement('div');
    pane.style.cssText = BOTH;
    pane.append(document.createElement('slot'));
    root.append(pane);
    const tile = document.createElement('div');
    host.append(tile);
    stubBox(pane, 0, 120, 1000, 40);
    expect(clipToAncestors(tile, box)).toEqual({ left: 100, top: 120, width: 200, height: 40 });
  });

  it('cuts both axes to an ancestor containing its paint', () => {
    for (const rule of [
      'contain: paint',
      'contain: content',
      'contain: strict',
      'content-visibility: auto',
    ]) {
      const { outer, tile } = nest(rule, '');
      stubBox(outer, 150, 120, 100, 40);
      expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 120, width: 100, height: 40 });
    }
  });

  it('grows an `overflow: clip` or a paint-contained cut by `overflow-clip-margin`, from the box it names', () => {
    for (const rule of ['overflow-x: clip; overflow-y: clip', 'contain: paint']) {
      const { outer, tile } = nest(`${rule}; overflow-clip-margin: 20px`, '');
      stubBox(outer, 150, 120, 100, 40);
      expect(clipToAncestors(tile, box)).toEqual({ left: 130, top: 100, width: 140, height: 80 });
    }
    const { outer, tile } = nest(
      'overflow-x: clip; padding: 10px; overflow-clip-margin: content-box 5px',
      '',
    );
    stubBox(outer, 150, 120, 100, 40);
    expect(clipToAncestors(tile, box)).toEqual({ left: 155, top: 100, width: 90, height: 100 });
  });

  it('cuts to the padding box where the browser has no `overflow-clip-margin`', () => {
    const real = globalThis.getComputedStyle.bind(globalThis);
    // As Safari answers: the property is missing from the declaration, not empty.
    const spy = vi.spyOn(globalThis, 'getComputedStyle').mockImplementation((el) => {
      const style = real(el);
      return new Proxy(style, {
        get: (target, key) => {
          if (key === 'overflowClipMargin' || key === 'contain') return undefined;
          if (key === 'getPropertyValue') {
            return (name: string) =>
              name === 'overflow-clip-margin' || name === 'contain'
                ? ''
                : target.getPropertyValue(name);
          }
          const value = Reflect.get(target, key, target) as unknown;
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    });
    const { outer, tile } = nest('overflow-x: clip; overflow-y: clip', '');
    stubBox(outer, 150, 120, 100, 40);
    try {
      expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 120, width: 100, height: 40 });
    } finally {
      spy.mockRestore();
    }
  });

  it('stops at a modal ancestor where the browser cannot parse `:popover-open`', () => {
    const { outer, inner, tile } = nest(BOTH, '');
    stubBox(outer, 150, 0, 1000, 1000);
    vi.spyOn(inner, 'matches').mockImplementation((selector) => {
      if (selector.includes(':popover-open')) throw new SyntaxError(`unknown ${selector}`);
      return selector === ':modal';
    });
    expect(clipToAncestors(tile, box)).toEqual(box);
  });

  it('cuts a scroll container to its padding box, whatever its `overflow-clip-margin`', () => {
    const { outer, tile } = nest(`${BOTH}; overflow-clip-margin: 20px`, '');
    stubBox(outer, 150, 120, 100, 40);
    expect(clipToAncestors(tile, box)).toEqual({ left: 150, top: 120, width: 100, height: 40 });
  });

  it('leaves nothing showing under an ancestor that skips its contents', () => {
    const { tile } = nest('content-visibility: hidden', '');
    const shown = clipToAncestors(tile, box);
    expect([shown.width, shown.height]).toEqual([0, 0]);
  });

  it('skips an ancestor whose overflow applies to no box', () => {
    for (const display of [
      'contents',
      'inline',
      'table-row',
      'table-row-group',
      'table-header-group',
    ]) {
      const { inner, tile } = nest('', `display: ${display}; ${BOTH}`);
      stubBox(inner, 0, 0, 0, 0);
      expect(clipToAncestors(tile, box)).toEqual(box);
    }
  });

  describe('at the root', () => {
    const root = document.documentElement;
    /** A viewport of 1000 × 800 under a document scrolled 500px down. */
    function scrolled(): void {
      Object.defineProperty(root, 'clientWidth', { configurable: true, value: 1000 });
      Object.defineProperty(root, 'clientHeight', { configurable: true, value: 800 });
      Object.defineProperty(root, 'offsetWidth', { configurable: true, value: 1000 });
      Object.defineProperty(root, 'offsetHeight', { configurable: true, value: 3000 });
      stubBox(root, 0, -500, 1000, 3000);
      stubBox(document.body, 0, -500, 1000, 0);
    }
    afterEach(() => {
      Reflect.deleteProperty(root, 'clientWidth');
      Reflect.deleteProperty(root, 'clientHeight');
      Reflect.deleteProperty(root, 'offsetWidth');
      Reflect.deleteProperty(root, 'offsetHeight');
      root.style.cssText = '';
      document.body.style.cssText = '';
      vi.restoreAllMocks();
    });
    const onScreen = { left: 100, top: 400, width: 200, height: 100 };

    it("cuts to the viewport, not the scrolled root's own box", () => {
      scrolled();
      root.style.cssText = 'overflow-x: hidden; overflow-y: scroll';
      const { tile } = nest('', '');
      expect(clipToAncestors(tile, onScreen)).toEqual(onScreen);
    });

    it('cuts to a body containing its paint, which keeps its overflow from the viewport', () => {
      scrolled();
      stubBox(document.body, 0, -500, 250, 3000);
      document.body.style.cssText = 'contain: paint';
      const { tile } = nest('', '');
      expect(clipToAncestors(tile, onScreen)).toEqual({ ...onScreen, width: 150 });

      document.body.style.cssText = BOTH;
      root.style.cssText = 'contain: paint';
      expect(clipToAncestors(tile, onScreen)).toEqual({ ...onScreen, width: 150 });
    });

    it('cuts a tile scrolled below the fold of a page nothing clips', () => {
      scrolled();
      const { tile } = nest('', '');
      expect(clipToAncestors(tile, { ...onScreen, top: 900 }).height).toBe(0);
      expect(clipToAncestors(tile, { ...onScreen, top: 750 }).height).toBe(50);
    });

    it("reads a body's overflow, handed to the viewport, as the viewport's", () => {
      scrolled();
      document.body.style.cssText = BOTH;
      const { tile } = nest('', '');
      expect(clipToAncestors(tile, onScreen)).toEqual(onScreen);
      expect(clipToAncestors(tile, { ...onScreen, top: 750 }).height).toBe(50);
    });
  });

  it('is zero-sized where nothing shows', () => {
    const { outer, tile } = nest(BOTH, '');
    stubBox(outer, 400, 0, 100, 1000);
    expect(clipToAncestors(tile, box).width).toBe(0);
  });
});

describe('useTiledSurface visible rects', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const flush = (): void => {
    act(() => {
      vi.advanceTimersByTime(64);
    });
  };

  it('reports the cut rect beside the whole one, and re-tiles when only the cut moves', () => {
    const frames: SurfaceFrame[] = [];
    let viewport: HTMLElement | null = null;
    let handle: SurfaceHandle | null = null;
    function Harness() {
      const surface = useTiledSurface({ onFrame: (f) => frames.push(f) });
      handle = surface;
      return (
        <div
          ref={(el) => {
            if (!el) return;
            stubBox(el, 0, 0, 800, 600);
            surface.containerRef(el);
          }}
        >
          <div
            ref={(el) => {
              if (!el) return;
              el.style.overflowX = 'hidden';
              stubBox(el, 0, 0, 300, 600);
              viewport = el;
            }}
          >
            <div
              ref={(el) => {
                if (!el) return;
                stubBox(el, 200, 50, 400, 100);
                surface.registerTile('a', el);
              }}
            />
          </div>
        </div>
      );
    }
    render(<Harness />);
    flush();
    const first = frames.at(-1);
    expect(first?.rects.get('a')).toEqual({ x: 200, y: 50, width: 400, height: 100 });
    expect(first?.visible.get('a')).toEqual({ x: 200, y: 50, width: 100, height: 100 });

    // The viewport narrows past the tile, which has not moved.
    flush();
    const settled = frames.length;
    stubBox(viewport as unknown as HTMLElement, 0, 0, 150, 600);
    act(() => (handle as unknown as SurfaceHandle).invalidateRects());
    flush();
    const moved = frames[settled];
    expect(moved?.retiled).toBe(true);
    expect(moved?.rects.get('a')).toEqual({ x: 200, y: 50, width: 400, height: 100 });
    expect(moved?.visible.get('a')).toEqual({ x: 200, y: 50, width: 0, height: 100 });
  });
});
