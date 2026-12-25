import { act, cleanup, screen } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SlideNavigationDemo } from '../SlideNavigationDemo';

const press = (key: string) => {
  act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key })); });
  act(() => { document.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key })); });
};

// jsdom lays nothing out: the canvas measures `stage`, and a resize is reported to every observer by hand.
const stage = { width: 640, height: 360 };
const observers = new Set<ResizeObserverCallback>();
const realObserver = globalThis.ResizeObserver;
const realRect = HTMLCanvasElement.prototype.getBoundingClientRect;
beforeAll(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientWidth', { configurable: true, get: () => stage.width });
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientHeight', { configurable: true, get: () => stage.height });
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({
    left: 0, top: 0, x: 0, y: 0, width: stage.width, height: stage.height,
    right: stage.width, bottom: stage.height, toJSON: () => ({}),
  }) as DOMRect;
  globalThis.ResizeObserver = class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) { this.#cb = cb; }
    observe() { observers.add(this.#cb); }
    unobserve() {}
    disconnect() { observers.delete(this.#cb); }
  } as unknown as typeof ResizeObserver;
  window.history.replaceState(null, '', '/?test=1');
});
afterAll(() => {
  delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>)['clientWidth'];
  delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>)['clientHeight'];
  HTMLCanvasElement.prototype.getBoundingClientRect = realRect;
  globalThis.ResizeObserver = realObserver;
});
beforeEach(() => { stage.width = 640; stage.height = 360; });
afterEach(() => {
  cleanup();
  observers.clear();
  delete window.__weaselTest;
});

const view = () => window.__weaselTest!.getView();
const resize = (width: number, height: number) => {
  stage.width = width;
  stage.height = height;
  act(() => { for (const cb of [...observers]) cb([], {} as ResizeObserver); });
};
/** Whether the first slide, at world (0, 0) and 320 × 180, is wholly in a `width` × `height` view. */
const firstSlideInView = (width: number, height: number) => {
  const v = view();
  const sx = (x: number) => (x - v.x) * v.scale.x, sy = (y: number) => (y - v.y) * v.scale.y;
  return sx(0) >= -0.5 && sy(0) >= -0.5 && sx(320) <= width + 0.5 && sy(180) <= height + 0.5;
};

describe('SlideNavigationDemo', () => {
  it('steps through its slides with the keys', () => {
    render(<SlideNavigationDemo />);
    expect(screen.getByText('Slide 1 of 4')).toBeTruthy();
    press('ArrowRight');
    expect(screen.getByText('Slide 2 of 4')).toBeTruthy();
    press('End');
    expect(screen.getByText('Slide 4 of 4')).toBeTruthy();
    press('ArrowLeft');
    expect(screen.getByText('Slide 3 of 4')).toBeTruthy();
  });

  it('refits the slide in view when the stage shrinks', () => {
    render(<SlideNavigationDemo />);
    expect(firstSlideInView(640, 360)).toBe(true);
    resize(400, 360);
    expect(firstSlideInView(400, 360)).toBe(true);
  });

  it('refits the slide in view when a collapsed stage reopens at another size', () => {
    render(<SlideNavigationDemo />);
    resize(0, 0);
    resize(400, 360);
    expect(firstSlideInView(400, 360)).toBe(true);
  });

  it('pans with the wheel, keeps a panned view through a resize, and steps on from the slide then showing', () => {
    const { container } = render(<SlideNavigationDemo />);
    const canvas = container.querySelector('canvas')!;
    const before = view();
    // One slide and its gap is 380 world units, about 660 px at the opening fit.
    act(() => { canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 660, deltaY: 0 })); });
    const panned = view();
    expect(panned.x).not.toBeCloseTo(before.x, 1);
    resize(600, 360);
    expect(view().x).toBeCloseTo(panned.x, 6);
    expect(view().scale.x).toBeCloseTo(panned.scale.x, 6);
    press('ArrowRight');
    expect(screen.getByText('Slide 3 of 4')).toBeTruthy();
  });
});
