import { act, render, renderHook } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { StrictMode, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireValue } from '../testing/require';
import type { SurfaceFrame, SurfaceHandle } from './useTiledSurface';
import { useTiledSurface } from './useTiledSurface';

/** jsdom measures everything as zero, so each element is given a box by hand. */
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

/** A `matchMedia` whose resolution queries change when told to. */
function stubDensityQuery(): { change: () => void } {
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: true,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return {
    change: () => {
      for (const fn of [...listeners]) fn();
    },
  };
}

interface HarnessProps {
  frames: SurfaceFrame[];
  onHandle: (h: SurfaceHandle) => void;
}

function Harness({ frames, onHandle }: HarnessProps) {
  const surface = useTiledSurface({
    onFrame: (f) => {
      frames.push(f);
    },
  });
  useEffect(() => {
    onHandle(surface);
  }, [surface, onHandle]);
  return (
    <div
      data-testid="stage"
      ref={(el) => {
        if (!el) return;
        stubBox(el, 0, 0, 800, 600);
        surface.containerRef(el);
      }}
    >
      <div
        data-testid="a"
        ref={(el) => {
          if (!el) return;
          stubBox(el, 0, 0, 400, 600);
          surface.registerTile('a', el);
        }}
      />
      <div
        data-testid="b"
        ref={(el) => {
          if (!el) return;
          stubBox(el, 400, 0, 400, 600);
          surface.registerTile('b', el);
        }}
      />
    </div>
  );
}

/** Runs every pending rAF callback. */
function flushFrames(): void {
  act(() => {
    vi.advanceTimersByTime(64);
  });
}

describe('useTiledSurface', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
      setTimeout(() => cb(0), 16),
    );
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('coalesces three invalidations in one tick into a single frame', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    act(() => {
      handle?.invalidate('a');
      handle?.invalidate('b');
      handle?.invalidate('a');
    });
    flushFrames();

    expect(frames).toHaveLength(1);
    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);
  });

  it('narrows to the tiles inside a scope, retiling, and widens back', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    const h = (): SurfaceHandle | null => handle;
    const { getByTestId } = render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    const heard = vi.fn();
    act(() => {
      h()?.subscribeScope(heard);
    });
    frames.length = 0;

    act(() => h()?.scope(getByTestId('a')));
    flushFrames();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(h()?.inScope('a')).toBe(true);
    expect(h()?.inScope('b')).toBe(false);
    expect([...(frames[0]?.rects.keys() ?? [])]).toEqual(['a']);
    expect(frames[0]?.retiled).toBe(true);

    frames.length = 0;
    act(() => h()?.scope(null));
    flushFrames();
    expect(h()?.inScope('b')).toBe(true);
    expect([...(frames[0]?.rects.keys() ?? [])].sort()).toEqual(['a', 'b']);
  });

  it('keeps every tile inside any element of a scope list', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    const { getByTestId } = render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    const h = handle as SurfaceHandle | null;
    act(() => h?.scope([getByTestId('a'), getByTestId('b')]));
    flushFrames();
    expect(h?.inScope('a')).toBe(true);
    expect(h?.inScope('b')).toBe(true);

    const heard = vi.fn();
    act(() => {
      h?.subscribeScope(heard);
    });
    // The same elements again are not a change of scope.
    act(() => h?.scope([getByTestId('a'), getByTestId('b')]));
    expect(heard).not.toHaveBeenCalled();
    act(() => h?.scope([getByTestId('b')]));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(h?.inScope('a')).toBe(false);
    flushFrames();
  });

  it('fires nothing on a clean tick', () => {
    const frames: SurfaceFrame[] = [];
    render(<Harness frames={frames} onHandle={() => {}} />);
    flushFrames();
    frames.length = 0;
    flushFrames();
    expect(frames).toHaveLength(0);
  });

  it('carries every tile rect, not only the dirty ones', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    act(() => handle?.invalidate('a'));
    flushFrames();

    expect([...(frames[0]?.dirty ?? [])]).toEqual(['a']);
    expect(frames[0]?.rects.get('b')).toEqual({ x: 400, y: 0, width: 400, height: 600 });
  });

  it('reports the surface size and dpr', () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    act(() => handle?.invalidateAll());
    flushFrames();

    expect(frames[0]?.dpr).toBe(3);
    expect(frames[0]?.size).toEqual({ width: 800, height: 600 });
  });

  it('marks every tile dirty when the dpr changes', () => {
    vi.stubGlobal('devicePixelRatio', 1);
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    vi.stubGlobal('devicePixelRatio', 2);
    act(() => handle?.invalidateRects());
    flushFrames();

    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);
    expect(frames[0]?.dpr).toBe(2);
  });

  // jsdom has no `matchMedia`, so the stand-in below is what fires; `Lab.density.browser.test`
  // has a real one.
  it('repaints every tile when the dpr changes and nothing resized', () => {
    vi.stubGlobal('devicePixelRatio', 1);
    const density = stubDensityQuery();
    const frames: SurfaceFrame[] = [];
    render(<Harness frames={frames} onHandle={() => {}} />);
    flushFrames();
    frames.length = 0;

    vi.stubGlobal('devicePixelRatio', 2);
    act(() => density.change());
    flushFrames();

    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);
    expect(frames[0]?.dpr).toBe(2);
  });

  it("watches the density of the container's own window", () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const view = frame.contentWindow as Window;
    // The surface's frames run on its container's window, so that window's clock runs on the fake timers too.
    view.requestAnimationFrame = (cb) => setTimeout(() => cb(0), 16) as unknown as number;
    view.cancelAnimationFrame = (id) => clearTimeout(id);
    let dpr = 1;
    Object.defineProperty(view, 'devicePixelRatio', { configurable: true, get: () => dpr });
    const listeners = new Set<() => void>();
    Object.defineProperty(view, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        media: query,
        matches: true,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      }),
    });
    const frames: SurfaceFrame[] = [];
    function Popout() {
      const surface = useTiledSurface({ onFrame: (f) => frames.push(f) });
      useEffect(() => {
        const container = view.document.createElement('div');
        const tile = view.document.createElement('div');
        view.document.body.append(container, tile);
        stubBox(container, 0, 0, 800, 600);
        stubBox(tile, 0, 0, 100, 100);
        surface.containerRef(container);
        surface.registerTile('t', tile);
        return () => {
          surface.registerTile('t', null);
          surface.containerRef(null);
        };
      }, [surface]);
      return null;
    }
    render(<Popout />);
    flushFrames();
    expect(frames.at(-1)?.dpr).toBe(1);
    expect(listeners.size).toBe(1);
    frames.length = 0;

    dpr = 2;
    act(() => {
      for (const fn of [...listeners]) fn();
    });
    flushFrames();
    expect(frames[0]?.dpr).toBe(2);
    expect([...(frames[0]?.dirty ?? [])]).toEqual(['t']);
    frame.remove();
  });

  it('stops listening for scrolls on unmount, though the container was never released', () => {
    const off = vi.spyOn(document, 'removeEventListener');
    const { unmount } = render(<Harness frames={[]} onHandle={() => {}} />);
    flushFrames();
    expect(off.mock.calls.some(([type]) => type === 'scroll')).toBe(false);
    unmount();
    expect(off.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
  });

  it('keeps listening for scrolls through a StrictMode remount', () => {
    const frames: SurfaceFrame[] = [];
    const { getByTestId } = render(
      <StrictMode>
        <Harness frames={frames} onHandle={() => {}} />
      </StrictMode>,
    );
    flushFrames();
    frames.length = 0;
    stubBox(getByTestId('b'), 300, 0, 400, 600);
    act(() => {
      document.dispatchEvent(new Event('scroll'));
    });
    flushFrames();
    expect(frames[0]?.rects.get('b')).toEqual({ x: 300, y: 0, width: 400, height: 600 });
  });

  it('re-measures on a scroll inside a shadow root a tile sits under, until the tile leaves', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <StrictMode>
        <Harness
          frames={frames}
          onHandle={(h) => {
            handle = h;
          }}
        />
      </StrictMode>,
    );
    flushFrames();
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const scroller = document.createElement('div');
    const tile = document.createElement('div');
    scroller.append(tile);
    root.append(scroller);
    stubBox(tile, 0, 0, 50, 50);
    const release = (handle as unknown as SurfaceHandle).registerTile('k', tile);
    flushFrames();
    frames.length = 0;

    stubBox(tile, 0, -30, 50, 50);
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    flushFrames();
    expect(frames[0]?.rects.get('k')).toEqual({ x: 0, y: -30, width: 50, height: 50 });

    const off = vi.spyOn(root, 'removeEventListener');
    act(() => release());
    expect(off.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    host.remove();
  });

  it("leaves a tile's newer element be when the older one's release runs late", () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    const h = handle as unknown as SurfaceHandle;
    const older = document.createElement('div');
    const newer = document.createElement('div');
    document.body.append(older);
    stubBox(newer, 100, 100, 50, 50);
    const releaseOlder = h.registerTile('k', older);
    // The older element leaves the document and the newer takes the id, before the older's release runs.
    older.remove();
    document.body.append(newer);
    h.registerTile('k', newer);
    act(() => releaseOlder());
    flushFrames();
    expect(frames.at(-1)?.rects.get('k')).toEqual({ x: 100, y: 100, width: 50, height: 50 });

    frames.length = 0;
    act(() => h.registerTile('k', newer)());
    flushFrames();
    expect(frames.at(-1)?.rects.has('k')).toBe(false);
  });

  it('re-measures on invalidateRects, which is how a moved tile is caught', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    const { getByTestId } = render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    // A sibling reflow slides tile b left. ResizeObserver sees no size change.
    stubBox(getByTestId('b'), 320, 0, 400, 600);

    act(() => handle?.invalidateRects());
    flushFrames();

    expect(frames[0]?.rects.get('b')).toEqual({ x: 320, y: 0, width: 400, height: 600 });
  });

  it('marks only the tiles a viewport box overlaps, measured from the container', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    const { getByTestId } = render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    // The page scrolled: the container now sits at (100, 50). x 450 is 350 into it, inside a.
    stubBox(getByTestId('stage'), 100, 50, 800, 600);
    act(() => handle?.invalidateBox({ left: 450, top: 100, width: 40, height: 40 }));
    flushFrames();
    expect([...(frames[0]?.dirty ?? [])]).toEqual(['a']);

    frames.length = 0;
    act(() => handle?.invalidateBox({ left: 480, top: 100, width: 40, height: 40 }));
    flushFrames();
    expect([...(frames[0]?.dirty ?? [])].sort()).toEqual(['a', 'b']);

    frames.length = 0;
    act(() => handle?.invalidateBox({ left: 0, top: 0, width: 40, height: 40 }));
    flushFrames();
    expect(frames).toHaveLength(0);
  });

  it('drops a tile that unregisters', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();
    frames.length = 0;

    act(() => {
      handle?.registerTile('b', null);
      handle?.invalidate('a');
    });
    flushFrames();

    expect(frames[0]?.rects.has('b')).toBe(false);
  });

  it('throws when a second live element, painter or clear takes an id already held', () => {
    let handle: SurfaceHandle | null = null;
    const { getByTestId } = render(
      <Harness
        frames={[]}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    const other = document.createElement('div');
    getByTestId('stage').append(other);
    const surface = requireValue<SurfaceHandle>(handle);
    expect(() => surface.registerTile('a', other)).toThrow(
      /surface tile "a" is already registered/,
    );
    surface.registerPainter('p', vi.fn());
    expect(() => surface.registerPainter('p', vi.fn())).toThrow(/surface painter "p"/);
    surface.registerClear('c', vi.fn());
    expect(() => surface.registerClear('c', vi.fn())).toThrow(/surface clear "c"/);
    flushFrames();
  });

  it('lets an id be taken again once its holder is released or has left the document', () => {
    let handle: SurfaceHandle | null = null;
    const { getByTestId } = render(
      <Harness
        frames={[]}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    const first = document.createElement('div');
    getByTestId('stage').append(first);
    const surface = requireValue<SurfaceHandle>(handle);
    act(() => surface.registerTile('t', first));
    first.remove();
    expect(() => act(() => surface.registerTile('t', document.createElement('div')))).not.toThrow();
    const off = surface.registerPainter('p', vi.fn());
    off();
    expect(() => surface.registerPainter('p', vi.fn())).not.toThrow();
    flushFrames();
  });

  it('retiles when a tile unregisters and no other tile moved, so its pixels are cleared', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    const clear = vi.fn();
    act(() => {
      handle?.registerClear('over', clear);
    });
    flushFrames();
    frames.length = 0;
    clear.mockClear();

    act(() => handle?.registerTile('b', null));
    flushFrames();

    expect(frames[0]?.retiled).toBe(true);
    expect([...(frames[0]?.dirty ?? [])]).toEqual(['a']);
    expect(clear).toHaveBeenCalled();

    frames.length = 0;
    clear.mockClear();
    act(() => handle?.registerTile('a', null));
    flushFrames();
    expect(frames[0]?.rects.size).toBe(0);
    expect(clear).toHaveBeenCalled();
  });

  it("calls a dirty tile's painter with that tile's rect", () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();

    const paintA = vi.fn();
    const paintB = vi.fn();
    act(() => {
      handle?.registerPainter('a', paintA);
      handle?.registerPainter('b', paintB);
    });
    // Registering paints each placed tile once; only what is dirtied after that paints again.
    flushFrames();
    paintA.mockClear();
    paintB.mockClear();
    act(() => handle?.invalidate('a'));
    flushFrames();

    // The rect, not just the call: a painter handed the wrong origin paints
    // the right picture in the wrong place.
    expect(paintA).toHaveBeenCalledWith({ x: 0, y: 0, width: 400, height: 600 }, expect.anything());
    expect(paintB).not.toHaveBeenCalled();
  });

  it('stops calling a painter that unregisters', () => {
    const frames: SurfaceFrame[] = [];
    let handle: SurfaceHandle | null = null;
    render(
      <Harness
        frames={frames}
        onHandle={(h) => {
          handle = h;
        }}
      />,
    );
    flushFrames();

    const paint = vi.fn();
    let off: (() => void) | undefined;
    act(() => {
      off = handle?.registerPainter('a', paint);
      handle?.invalidate('a');
    });
    flushFrames();
    expect(paint).toHaveBeenCalledTimes(1);

    act(() => {
      off?.();
      handle?.invalidate('a');
    });
    flushFrames();
    expect(paint).toHaveBeenCalledTimes(1);
  });

  /**
   * The surface owner resizes the shared buffer from inside `onFrame`, which
   * costs every tile its pixels. Both tests below are about the two ways that
   * loss goes unrepaired.
   */
  describe('when the buffer loses its contents', () => {
    it('keeps an invalidation the owner makes from inside onFrame', () => {
      let handle: SurfaceHandle | null = null;
      let claimAll = false;
      function Owner() {
        const surface = useTiledSurface({
          onFrame: () => {
            if (!claimAll) return;
            claimAll = false;
            // What `Lab` does after sizing the canvas: the buffer is blank, so
            // every tile owes a repaint, not only the one that moved.
            surface.invalidateAll();
          },
        });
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
                stubBox(el, 0, 0, 400, 600);
                surface.registerTile('a', el);
              }}
            />
            <div
              ref={(el) => {
                if (!el) return;
                stubBox(el, 400, 0, 400, 600);
                surface.registerTile('b', el);
              }}
            />
          </div>
        );
      }
      render(<Owner />);
      flushFrames();

      const paintA = vi.fn();
      act(() => {
        handle?.registerPainter('a', paintA);
        handle?.registerPainter('b', vi.fn());
      });
      flushFrames();
      paintA.mockClear();

      // Only b is dirty; the owner resizes the buffer during the frame, which
      // blanks a as well.
      claimAll = true;
      act(() => handle?.invalidate('b'));
      flushFrames();
      flushFrames();

      expect(paintA).toHaveBeenCalled();
    });

    it('tells the owner when the tile geometry changed, so it can clear', () => {
      const frames: SurfaceFrame[] = [];
      let handle: SurfaceHandle | null = null;
      const { getByTestId } = render(
        <Harness
          frames={frames}
          onHandle={(h) => {
            handle = h;
          }}
        />,
      );
      flushFrames();
      frames.length = 0;

      // A plain repaint leaves every tile where it was.
      act(() => handle?.invalidate('a'));
      flushFrames();
      expect(frames[0]?.retiled).toBe(false);
      frames.length = 0;

      // A tile moving strands its old pixels in the gutter; nothing but the
      // owner can clear those, and this is how it hears about it.
      stubBox(getByTestId('b'), 300, 0, 400, 600);
      act(() => handle?.invalidateRects());
      flushFrames();
      expect(frames[0]?.retiled).toBe(true);
    });

    it('runs every registered clear before any painter, and only on a re-tile', () => {
      const frames: SurfaceFrame[] = [];
      let handle: SurfaceHandle | null = null;
      const { getByTestId } = render(
        <Harness
          frames={frames}
          onHandle={(h) => {
            handle = h;
          }}
        />,
      );
      flushFrames();

      const order: string[] = [];
      const clearA = vi.fn(() => order.push('clearA'));
      const clearB = vi.fn(() => order.push('clearB'));
      act(() => {
        handle?.registerClear('a', clearA);
        handle?.registerClear('b', clearB);
        handle?.registerPainter('a', () => {
          order.push('paintA');
        });
        handle?.registerPainter('b', () => {
          order.push('paintB');
        });
      });
      flushFrames();
      order.length = 0;
      clearA.mockClear();

      // A repaint of one tile leaves every other tile's pixels valid.
      act(() => handle?.invalidate('a'));
      flushFrames();
      expect(clearA).not.toHaveBeenCalled();
      expect(order).toEqual(['paintA']);
      order.length = 0;

      stubBox(getByTestId('b'), 300, 0, 400, 600);
      act(() => handle?.invalidateRects());
      flushFrames();

      // Both tenants share the buffer, so both clears run — and a clear after
      // a painter would erase the tile that just drew.
      expect(order.slice(0, 2).sort()).toEqual(['clearA', 'clearB']);
      expect(order.slice(2).sort()).toEqual(['paintA', 'paintB']);
      expect(clearA).toHaveBeenCalledWith({ width: 800, height: 600 }, expect.any(Number));
    });

    it('keeps measuring while a tile is still moving, and stops when it settles', () => {
      const frames: SurfaceFrame[] = [];
      let handle: SurfaceHandle | null = null;
      const { getByTestId } = render(
        <Harness
          frames={frames}
          onHandle={(h) => {
            handle = h;
          }}
        />,
      );
      flushFrames();

      const seen: number[] = [];
      act(() => {
        handle?.registerPainter('b', (rect) => {
          seen.push(rect.x);
        });
      });

      // A panel whose size is already final but whose position is still
      // animating: `ResizeObserver` has nothing left to report, so the only
      // thing that can catch the last 60px is the surface measuring again.
      const b = getByTestId('b');
      const stops = [340, 370, 400, 400, 400];
      let call = 0;
      vi.spyOn(b, 'getBoundingClientRect').mockImplementation(() => {
        const left = stops[Math.min(call++, stops.length - 1)] ?? 0;
        return {
          left,
          top: 0,
          width: 400,
          height: 600,
          right: left + 400,
          bottom: 600,
          x: left,
          y: 0,
          toJSON: () => ({}),
        } as DOMRect;
      });

      seen.length = 0;
      act(() => handle?.invalidateRects());
      // One flush per animation frame; nothing else invalidates in between.
      flushFrames();
      flushFrames();
      flushFrames();
      flushFrames();

      expect(seen.at(-1)).toBe(400);
    });

    it('stops calling a clear that unregisters', () => {
      const frames: SurfaceFrame[] = [];
      let handle: SurfaceHandle | null = null;
      const { getByTestId } = render(
        <Harness
          frames={frames}
          onHandle={(h) => {
            handle = h;
          }}
        />,
      );
      flushFrames();

      const clear = vi.fn();
      let off: (() => void) | undefined;
      act(() => {
        off = handle?.registerClear('a', clear);
      });
      stubBox(getByTestId('b'), 310, 0, 400, 600);
      act(() => handle?.invalidateRects());
      flushFrames();
      expect(clear).toHaveBeenCalledTimes(1);

      act(() => off?.());
      stubBox(getByTestId('b'), 320, 0, 400, 600);
      act(() => handle?.invalidateRects());
      flushFrames();
      expect(clear).toHaveBeenCalledTimes(1);
    });
  });
  it("hands a frame to the committed owner, never an abandoned render's", () => {
    const committed: SurfaceFrame[] = [];
    const abandoned: SurfaceFrame[] = [];
    const onHandle = (): void => {};
    renderThenAbandon<HarnessProps>(
      { frames: committed, onHandle },
      { frames: abandoned, onHandle },
      (p) => <Harness {...p} />,
    );
    flushFrames();
    expect(abandoned).toHaveLength(0);
    expect(committed.length).toBeGreaterThan(0);
  });
});

describe('useTiledSurface handle identity', () => {
  it('returns the same handle across renders', () => {
    // A new handle per render reaches useSurfaceTile through context as a new
    // ref callback, which unregisters and re-registers every tile and retiles.
    const { result, rerender } = renderHook(() => useTiledSurface({ onFrame: () => {} }));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
