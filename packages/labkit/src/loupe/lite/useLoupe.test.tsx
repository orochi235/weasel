import { act, fireEvent, render, screen } from '@testing-library/react';
import { WeaselProvider } from '@weasel-js/core';
import { LOUPE_WHEEL_RATE } from '@weasel-js/loupe';
import { KitSettingsProvider } from '@weasel-js/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { type RefObject, StrictMode, useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LoupeGestures } from './LoupeGestures';
import { type LoupeOptions, type LoupeShape, resolveLoupe } from './types';
import { type LoupeState, type UseLoupeOptions, useLoupe } from './useLoupe';

interface HarnessProps {
  enabled?: boolean;
  peekKey?: string | null;
  sample?: UseLoupeOptions['sample'];
  subscribeResample?: (fn: () => void) => () => void;
  minFactor?: number;
  maxFactor?: number;
  mode?: LoupeOptions['mode'];
  onColorChange?: (hex: string | null) => void;
  shape?: LoupeShape;
  place?: LoupeOptions['place'];
  onLens?: LoupeOptions['onLens'];
  seen?: (loupe: LoupeState) => void;
  dropping?: boolean;
  onPick?: (hex: string) => void;
  cornerRadius?: UseLoupeOptions['cornerRadius'];
  /** A wheel listener of the host's own, attached before the loupe's, as a
   *  camera's controls on the same canvas would be. */
  hostWheel?: (e: WheelEvent) => void;
}

/** Reports the loupe's state as text, which is every assertion jsdom can make
 *  about a magnifier — that the lens shows the right region is a screenshot.
 *
 *  Mounts `<LoupeGestures>` the way `<LiteLoupe>` does, so the key and wheel
 *  cases below exercise the real dispatcher route rather than a stand-in. */
function Harness({
  enabled = true,
  seen,
  sample,
  subscribeResample,
  hostWheel,
  dropping,
  onPick,
  cornerRadius,
  ...rest
}: HarnessProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const options = resolveLoupe(rest);
  const loupe = useLoupe({
    hostRef: hostRef as RefObject<HTMLElement | null>,
    enabled,
    sample,
    subscribeResample,
    options,
    dropping,
    onPick,
    cornerRadius,
  });
  seen?.(loupe);
  return (
    <div
      ref={(el) => {
        if (el && hostWheel && hostRef.current !== el) el.addEventListener('wheel', hostWheel);
        hostRef.current = el;
      }}
      data-testid="host"
    >
      <WeaselProvider isolate>
        <LoupeGestures
          hostRef={hostRef as RefObject<HTMLElement | null>}
          input={loupe.input}
          peekKey={options.peekKey ?? null}
        />
      </WeaselProvider>
      <span data-testid="visible">{String(loupe.visible)}</span>
      <span data-testid="aim">{`${loupe.aim.x},${loupe.aim.y}`}</span>
      <span data-testid="factor">{loupe.factor}</span>
      <span data-testid="mode">{loupe.mode}</span>
      <span data-testid="color">{String(loupe.color)}</span>
    </div>
  );
}

const read = (id: string): string => screen.getByTestId(id).textContent ?? '';

/** jsdom lays nothing out, so every rect is 0×0 at the origin and a client
 *  coordinate is already host-relative. */
function move(x: number, y: number): void {
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: x, clientY: y });
}

describe('useLoupe', () => {
  it('stays hidden until the pointer is over the host', () => {
    render(<Harness />);
    expect(read('visible')).toBe('false');
    move(40, 25);
    expect(read('visible')).toBe('true');
    expect(read('aim')).toBe('40,25');
  });

  it('aims in the host CSS pixels when an ancestor transform scales it', () => {
    render(<Harness />);
    const host = screen.getByTestId('host');
    host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200 }) as DOMRect;
    Object.defineProperty(host, 'offsetWidth', { value: 200 });
    Object.defineProperty(host, 'offsetHeight', { value: 100 });
    move(40, 25);
    expect(read('aim')).toBe('20,12.5');
  });

  it('hides again when the pointer leaves', () => {
    render(<Harness />);
    move(40, 25);
    fireEvent.pointerLeave(screen.getByTestId('host'));
    expect(read('visible')).toBe('false');
  });

  it('follows a pressed pointer, and still learns when it leaves', () => {
    render(<Harness />);
    const host = screen.getByTestId('host');
    move(10, 10);
    fireEvent.pointerDown(host, { clientX: 10, clientY: 10, button: 0, buttons: 1 });
    fireEvent.pointerMove(host, { clientX: 30, clientY: 15, buttons: 1 });
    expect(read('visible')).toBe('true');
    expect(read('aim')).toBe('30,15');
    fireEvent.pointerLeave(host, { buttons: 1 });
    expect(read('visible')).toBe('false');
  });

  it('ignores the pointer while it is turned off', () => {
    render(<Harness enabled={false} />);
    move(40, 25);
    expect(read('visible')).toBe('false');
  });

  it('peeks while the peek key is held, and stops on release', () => {
    render(<Harness enabled={false} />);
    move(40, 25);
    giveKeys(screen.getByTestId('host'));
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(read('visible')).toBe('true');
    act(() => {
      fireEvent.keyUp(window, { key: 'Alt' });
    });
    expect(read('visible')).toBe('false');
  });

  it('opens a peek where the pointer already is', () => {
    // The model ignores aims while the lens is down, so a peek over a pointer
    // that has not moved since must aim from what the listener saw.
    render(<Harness enabled={false} />);
    move(40, 25);
    giveKeys(screen.getByTestId('host'));
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(read('aim')).toBe('40,25');
  });

  it('opens where the pointer already is when turned on', () => {
    const { rerender } = render(<Harness enabled={false} />);
    move(40, 25);
    rerender(<Harness enabled />);
    expect(read('visible')).toBe('true');
    expect(read('aim')).toBe('40,25');
  });

  it('does not peek when its options turned the key off', () => {
    render(<Harness enabled={false} peekKey={null} />);
    move(40, 25);
    giveKeys(screen.getByTestId('host'));
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(read('visible')).toBe('false');
  });

  it('drops the peek when the window loses focus, so a held key cannot stick', () => {
    render(<Harness enabled={false} />);
    move(40, 25);
    giveKeys(screen.getByTestId('host'));
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(read('visible')).toBe('true');
    act(() => {
      fireEvent.blur(window);
    });
    expect(read('visible')).toBe('false');
  });

  it('opens at the declared factor and zooms on the wheel', () => {
    render(<Harness />);
    move(40, 25);
    expect(read('factor')).toBe('6');
    act(() => {
      fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
    });
    expect(Number(read('factor'))).toBeGreaterThan(6);
  });

  it('walks the factor at loupe.wheelRate, else LOUPE_WHEEL_RATE', () => {
    const afterNotch = (rate?: number): number => {
      const { unmount } = render(
        rate === undefined ? (
          <Harness />
        ) : (
          <KitSettingsProvider value={{ loupe: { wheelRate: rate } }}>
            <Harness />
          </KitSettingsProvider>
        ),
      );
      move(40, 25);
      act(() => {
        fireEvent.wheel(screen.getByTestId('host'), { deltaY: -50 });
      });
      const factor = Number(read('factor'));
      unmount();
      return factor;
    };
    expect(afterNotch()).toBeCloseTo(6 * Math.exp(50 * LOUPE_WHEEL_RATE));
    expect(afterNotch(0.004)).toBeCloseTo(6 * Math.exp(0.2));
  });

  it('keeps the wheel from the host’s own listeners while the lens is up', () => {
    const hostWheel = vi.fn();
    render(<Harness hostWheel={hostWheel} />);
    move(40, 25);
    act(() => {
      fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
    });
    expect(Number(read('factor'))).toBeGreaterThan(6);
    expect(hostWheel).not.toHaveBeenCalled();
    fireEvent.pointerLeave(screen.getByTestId('host'));
    fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
    expect(hostWheel).toHaveBeenCalledTimes(1);
  });

  it('clamps the wheel to the declared bounds', () => {
    render(<Harness minFactor={4} maxFactor={8} />);
    move(40, 25);
    for (let i = 0; i < 40; i++) {
      act(() => {
        fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
      });
    }
    expect(Number(read('factor'))).toBe(8);
    for (let i = 0; i < 80; i++) {
      act(() => {
        fireEvent.wheel(screen.getByTestId('host'), { deltaY: 100 });
      });
    }
    expect(Number(read('factor'))).toBe(4);
  });

  it('follows bounds and a mode the props change after mount', () => {
    const { rerender } = render(<Harness minFactor={4} maxFactor={8} />);
    move(40, 25);
    for (let i = 0; i < 40; i++) {
      act(() => {
        fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
      });
    }
    expect(Number(read('factor'))).toBe(8);
    rerender(<Harness minFactor={4} maxFactor={16} mode="pixel" />);
    expect(read('mode')).toBe('pixel');
    for (let i = 0; i < 40; i++) {
      act(() => {
        fireEvent.wheel(screen.getByTestId('host'), { deltaY: -100 });
      });
    }
    expect(Number(read('factor'))).toBe(16);
    rerender(<Harness minFactor={4} maxFactor={6} mode="pixel" />);
    expect(Number(read('factor'))).toBe(6);
  });

  it('leaves the wheel to pan-zoom while the lens is not shown', () => {
    render(<Harness enabled={false} />);
    const host = screen.getByTestId('host');
    const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
    act(() => {
      host.dispatchEvent(wheel);
    });
    expect(wheel.defaultPrevented).toBe(false);
  });

  it('takes the wheel from pan-zoom while the lens is shown', () => {
    render(<Harness />);
    move(40, 25);
    const host = screen.getByTestId('host');
    const wheel = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
    act(() => {
      host.dispatchEvent(wheel);
    });
    expect(wheel.defaultPrevented).toBe(true);
  });

  it('stops a claimed wheel reaching the pan-zoom handler above it', () => {
    // The real handler is React's, delegated to the root container, so what
    // decides whether pan-zoom runs is whether the event bubbles past the
    // host — `defaultPrevented` says nothing about that. A listener on an
    // ancestor is the proxy for React's root one.
    const above = vi.fn();
    const { container } = render(<Harness />);
    container.addEventListener('wheel', above);

    const host = screen.getByTestId('host');
    move(40, 25);
    act(() => {
      host.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }),
      );
    });
    expect(above).not.toHaveBeenCalled();

    fireEvent.pointerLeave(host);
    act(() => {
      host.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }),
      );
    });
    expect(above).toHaveBeenCalledTimes(1);
  });

  it('leaves the native context menu and file drops to the lab', () => {
    // The dispatcher suppresses `contextmenu` unconditionally and makes its
    // element a drop target; the loupe mounts with both channels off, so a
    // lab that turns a magnifier on keeps its right-click and its drops.
    render(<Harness />);
    const host = screen.getByTestId('host');
    move(40, 25);

    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    act(() => {
      host.dispatchEvent(menu);
    });
    expect(menu.defaultPrevented).toBe(false);
    expect(host.classList.contains('weasel-dropover')).toBe(false);
  });

  it('reports the color under the aim', () => {
    const onColorChange = vi.fn();
    render(
      <Harness sample={(p) => (p.x > 10 ? '#ff0000' : '#00ff00')} onColorChange={onColorChange} />,
    );
    move(40, 25);
    expect(read('color')).toBe('#ff0000');
    expect(onColorChange).toHaveBeenCalledWith('#ff0000');
    move(4, 25);
    expect(read('color')).toBe('#00ff00');
  });

  it('renders a color that changes under a still aim, from its subscription or `resample`', () => {
    let color = '#ff0000';
    let changed = () => {};
    let loupe!: LoupeState;
    const sample = () => color;
    const subscribeResample = (fn: () => void) => {
      changed = fn;
      return () => {};
    };
    render(
      <Harness
        sample={sample}
        subscribeResample={subscribeResample}
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    move(40, 25);
    expect(read('color')).toBe('#ff0000');
    color = '#0000ff';
    act(() => changed());
    expect(read('color')).toBe('#0000ff');
    color = '#00ff00';
    act(() => loupe.resample());
    expect(read('color')).toBe('#00ff00');
  });

  it('forgets the color as the lens goes down, and reports it afresh when it comes back', () => {
    const onColorChange = vi.fn();
    const sample = () => '#ff0000';
    const { rerender } = render(<Harness sample={sample} onColorChange={onColorChange} />);
    move(40, 25);
    fireEvent.pointerLeave(screen.getByTestId('host'));
    expect(onColorChange.mock.calls).toEqual([['#ff0000'], [null]]);
    expect(read('color')).toBe('null');
    move(40, 25);
    expect(onColorChange).toHaveBeenLastCalledWith('#ff0000');
    rerender(<Harness enabled={false} sample={sample} onColorChange={onColorChange} />);
    expect(onColorChange).toHaveBeenLastCalledWith(null);
  });

  it('samples a still aim again through a replaced sampler', () => {
    const { rerender } = render(<Harness sample={() => '#ff0000'} />);
    move(40, 25);
    rerender(<Harness sample={() => '#0000ff'} />);
    expect(read('color')).toBe('#0000ff');
  });

  it('picks what the lens shows at a point inside it', () => {
    const seen: LoupeState[] = [];
    render(<Harness sample={(p) => `#${Math.round(p.x)}`} seen={(l) => seen.push(l)} />);
    move(100, 100);
    const loupe = seen[seen.length - 1];
    // Half the default 200px lens right of centre, at 6x, is 100/6 world px
    // right of the aim.
    const hex = loupe.pick({ x: 100 + 100, y: 100 });
    expect(hex).toBe(`#${Math.round(100 + 100 / 6)}`);
  });

  it('picks nothing at a point its shape clips out of the lens', () => {
    const onPick = vi.fn();
    let loupe!: LoupeState;
    render(
      <Harness
        sample={() => '#ff0000'}
        onPick={onPick}
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    move(100, 100);
    expect(loupe.pick({ x: 10, y: 10 })).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
    expect(loupe.pick({ x: 40, y: 40 })).toBe('#ff0000');
    expect(loupe.pick()).toBe('#ff0000');
  });

  it('rounds each corner of a square lens by the radii it is told that corner is drawn with', () => {
    let loupe!: LoupeState;
    render(
      <Harness
        shape="square"
        sample={() => '#ff0000'}
        cornerRadius={({ x, y }) => (x < 0 && y < 0 ? { x: 40, y: 20 } : { x: 0, y: 0 })}
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    move(100, 100);
    // The default lens spans 0 to 200 on each axis.
    expect(loupe.pick({ x: 4, y: 4 })).toBeNull();
    expect(loupe.pick({ x: 4, y: 19 })).toBe('#ff0000');
    expect(loupe.pick({ x: 199, y: 199 })).toBe('#ff0000');
  });

  it('still aims after a mount / unmount / remount', () => {
    // What StrictMode does to every effect. The model is created once and
    // `dispose` is one-way, so tearing it down on the first unmount left a
    // magnifier that drew but never moved.
    render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    );
    move(40, 25);
    expect(read('visible')).toBe('true');
    expect(read('aim')).toBe('40,25');
  });

  it('switches mode', () => {
    const seen: LoupeState[] = [];
    render(<Harness seen={(l) => seen.push(l)} />);
    move(40, 25);
    act(() => {
      seen[seen.length - 1].setMode('pixel');
    });
    expect(read('mode')).toBe('pixel');
  });

  it('aims as the committed `enabled` allows, not an abandoned render', () => {
    const seen: LoupeState[] = [];
    // Reads the aim back through the model: the DOM is not re-rendered while
    // the abandoned transition is still pending.
    const aimOf = (p: { x: number; y: number }) => `${p.x},${p.y}`;
    renderThenAbandon({ enabled: false }, { enabled: true }, (p) => (
      <Harness enabled={p.enabled} sample={aimOf} seen={(l) => seen.push(l)} />
    ));
    const before = seen[0]?.pick();
    move(40, 25);
    expect(seen[0]?.pick()).toBe(before);
  });

  it('samples through the committed `sample`, not an abandoned render', () => {
    const seen: LoupeState[] = [];
    const committed = vi.fn(() => '#111111');
    const abandoned = vi.fn(() => '#222222');
    renderThenAbandon({ sample: committed }, { sample: abandoned }, (p) => (
      <Harness sample={p.sample} seen={(l) => seen.push(l)} />
    ));
    // A hidden lens picks nothing, so show it first.
    move(40, 25);
    expect(seen[0]?.pick()).toBe('#111111');
    expect(abandoned).not.toHaveBeenCalled();
  });

  describe('placed by the host', () => {
    const last = (seen: LoupeState[]): LoupeState => seen[seen.length - 1] as LoupeState;

    it('is a diameter box on the aim, at the wheel factor, when nothing places it', () => {
      const seen: LoupeState[] = [];
      render(<Harness seen={(l) => seen.push(l)} />);
      move(40, 30);
      expect(last(seen).lens).toEqual({
        center: { x: 40, y: 30 },
        shows: { x: 40, y: 30 },
        width: 200,
        height: 200,
        factor: 6,
        shape: 'circle',
      });
    });

    it('asks place with the aim and the wheel factor, and draws the box it returns', () => {
      const seen: LoupeState[] = [];
      const place = vi.fn(({ aim }: { aim: { x: number; y: number } }) => ({
        center: { x: 150, y: Math.floor(aim.y / 20) * 20 + 10 },
        width: 300,
        height: 60,
      }));
      render(<Harness shape="square" place={place} seen={(l) => seen.push(l)} />);
      move(40, 33);
      expect(place).toHaveBeenLastCalledWith({ aim: { x: 40, y: 33 }, factor: 6 });
      expect(last(seen).lens).toEqual({
        center: { x: 150, y: 30 },
        shows: { x: 150, y: 30 },
        width: 300,
        height: 60,
        factor: 6,
        shape: 'square',
      });
    });

    it('draws a placement at its center while showing the point it names', () => {
      const seen: LoupeState[] = [];
      render(
        <Harness
          place={() => ({
            center: { x: 50, y: 20 },
            shows: { x: 10, y: 20 },
            width: 100,
            height: 40,
          })}
          seen={(l) => seen.push(l)}
        />,
      );
      move(10, 20);
      expect(last(seen).lens).toMatchObject({ center: { x: 50, y: 20 }, shows: { x: 10, y: 20 } });
    });

    it('shows at the factor place returns, leaving the wheel factor as what place is asked with', () => {
      const seen: LoupeState[] = [];
      const place = vi.fn(({ factor }: { factor: number }) => ({
        center: { x: 0, y: 0 },
        width: 100,
        height: 20,
        factor: Math.min(factor, 2.5),
      }));
      render(<Harness place={place} seen={(l) => seen.push(l)} />);
      move(10, 10);
      expect(last(seen).lens.factor).toBe(2.5);
      expect(last(seen).factor).toBe(6);
    });

    it('falls back to the diameter box when place returns null', () => {
      const seen: LoupeState[] = [];
      render(<Harness place={() => null} seen={(l) => seen.push(l)} />);
      move(40, 30);
      expect(last(seen).lens).toMatchObject({ center: { x: 40, y: 30 }, width: 200, height: 200 });
    });

    it('does not ask place while the lens is down', () => {
      const place = vi.fn(() => null);
      render(<Harness enabled={false} place={place} />);
      move(40, 30);
      expect(place).not.toHaveBeenCalled();
    });

    it('tells onLens where the lens is drawn as it moves, and null once it is put away', () => {
      const onLens = vi.fn();
      render(<Harness shape="square" onLens={onLens} />);
      expect(onLens).not.toHaveBeenCalled();
      move(40, 30);
      expect(onLens).toHaveBeenLastCalledWith({
        center: { x: 40, y: 30 },
        shows: { x: 40, y: 30 },
        width: 200,
        height: 200,
        factor: 6,
        shape: 'square',
      });
      move(50, 30);
      expect(onLens).toHaveBeenLastCalledWith(
        expect.objectContaining({ center: { x: 50, y: 30 } }),
      );
      const calls = onLens.mock.calls.length;
      fireEvent.pointerLeave(screen.getByTestId('host'));
      expect(onLens).toHaveBeenLastCalledWith(null);
      expect(onLens).toHaveBeenCalledTimes(calls + 1);
    });

    it('does not tell onLens again when a render changes nothing about the lens', () => {
      const onLens = vi.fn();
      const { rerender } = render(<Harness onLens={onLens} />);
      move(40, 30);
      const calls = onLens.mock.calls.length;
      rerender(<Harness onLens={onLens} />);
      expect(onLens).toHaveBeenCalledTimes(calls);
    });

    it('tells onLens null when a lens that is up unmounts', () => {
      const onLens = vi.fn();
      const { unmount } = render(<Harness onLens={onLens} />);
      move(40, 30);
      unmount();
      expect(onLens).toHaveBeenLastCalledWith(null);
    });

    it('picks what a placed lens shows, about its own center and factor', () => {
      const seen: LoupeState[] = [];
      render(
        <Harness
          sample={(p) => `#${Math.round(p.x)}`}
          place={() => ({ center: { x: 300, y: 50 }, width: 400, height: 40, factor: 2 })}
          seen={(l) => seen.push(l)}
        />,
      );
      move(100, 50);
      // 100px right of the lens's middle, at 2x, is 50 page px right of the
      // center it shows — not of the aim.
      expect(last(seen).pick({ x: 300 + 100, y: 50 })).toBe('#350');
      // The color under the aim is still the aim's.
      expect(read('color')).toBe('#100');
    });
  });
});

describe('useLoupe: the eyedropper', () => {
  it('picks the host color under the pointer, with the lens down', () => {
    const onPick = vi.fn();
    let loupe!: LoupeState;
    render(
      <Harness
        enabled={false}
        dropping
        onPick={onPick}
        sample={(p) => `#0000${p.x.toString(16).padStart(2, '0')}`}
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    expect(loupe.input.dropping()).toBe(true);
    move(40, 25);
    act(() => loupe.input.pickAtPointer());
    expect(onPick).toHaveBeenCalledExactlyOnceWith('#000028');
  });

  it('samples the aim when an onPick callback resamples synchronously', () => {
    let loupe!: LoupeState;
    const sample = vi.fn<NonNullable<UseLoupeOptions['sample']>>((_point, through) =>
      through ? '#aa0000' : '#0000aa',
    );
    const onPick = vi.fn(() => loupe.resample());
    render(
      <Harness
        sample={sample}
        onPick={onPick}
        place={() => ({
          center: { x: 80, y: 80 },
          shows: { x: 120, y: 120 },
          width: 40,
          height: 40,
        })}
        seen={(value) => {
          loupe = value;
        }}
      />,
    );
    move(40, 25);
    sample.mockClear();
    act(() => {
      loupe.pick({ x: 80, y: 80 });
    });
    expect(onPick).toHaveBeenCalledExactlyOnceWith('#aa0000');
    expect(sample).toHaveBeenLastCalledWith({ x: 40, y: 25 }, undefined);
  });

  it('picks what a lens shows at a click inside it', () => {
    const onPick = vi.fn();
    const sample = vi.fn(
      (p: { x: number; y: number }) => `#${p.x.toString(16).padStart(2, '0')}0000`,
    );
    let loupe!: LoupeState;
    // A lens parked away from what it shows, at 2x.
    const place = () => ({
      center: { x: 300, y: 300 },
      shows: { x: 40, y: 25 },
      width: 100,
      height: 100,
      factor: 2,
    });
    render(
      <Harness
        dropping
        onPick={onPick}
        sample={sample}
        place={place}
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    move(40, 25);
    // 20 px right of the lens's middle at 2x is 10 px right of what it shows.
    move(320, 300);
    act(() => loupe.input.pickAtPointer());
    expect(onPick).toHaveBeenLastCalledWith('#320000');
  });

  it.each([
    ['circle', `#${(345).toString(16)}0000`],
    ['square', '#3e0000'],
  ] as const)(
    'picks the host under a click in a %s lens box corner only where the lens is not drawn',
    (shape, want) => {
      const onPick = vi.fn();
      const sample = (p: { x: number; y: number }) =>
        `#${Math.floor(p.x).toString(16).padStart(2, '0')}0000`;
      let loupe!: LoupeState;
      const place = () => ({
        center: { x: 300, y: 300 },
        shows: { x: 40, y: 25 },
        width: 100,
        height: 100,
        factor: 2,
      });
      render(
        <Harness
          dropping
          onPick={onPick}
          sample={sample}
          place={place}
          shape={shape}
          seen={(l) => {
            loupe = l;
          }}
        />,
      );
      move(40, 25);
      // Inside the lens's box but outside its circle.
      move(345, 345);
      act(() => loupe.input.pickAtPointer());
      expect(onPick).toHaveBeenLastCalledWith(want);
    },
  );

  it('reports the eyedropper off when it is', () => {
    let loupe!: LoupeState;
    render(
      <Harness
        seen={(l) => {
          loupe = l;
        }}
      />,
    );
    expect(loupe.input.dropping()).toBe(false);
  });
});
