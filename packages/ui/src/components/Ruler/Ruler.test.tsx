import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { linearScale } from '@weasel-js/scale';
import * as ui from '../../index';
import { Ruler, RulerMark } from './Ruler';

const WIDTH = 500;
const LABEL_W = 30;
let labelW = LABEL_W;
const original = Element.prototype.getBoundingClientRect;

// A label sits LABEL_W wide at its tick's place; the ruler is WIDTH wide.
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element) {
    const at = (this.parentElement as HTMLElement | null)?.style.left;
    const left = at?.endsWith('%') ? (parseFloat(at) / 100) * WIDTH : 0;
    const width = at?.endsWith('%') ? labelW : WIDTH;
    return { x: left, y: 0, top: 0, left, right: left + width, bottom: 20, width, height: 20, toJSON: () => {} } as DOMRect;
  };
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = original;
});

const scale = linearScale({ domain: [0, 100], range: [0, 1] });
const ticksOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-tick-at]')];

describe('Ruler', () => {
  it('places each given tick at its share of the scale', () => {
    const { container } = render(<Ruler scale={scale} ticks={[{ at: 25, label: 'a' }, { at: 80 }]} />);
    const ticks = ticksOf(container);
    expect(ticks.map((t) => t.style.left)).toEqual(['25%', '80%']);
    expect(ticks.map((t) => t.textContent)).toEqual(['a', '']);
  });

  it('spaces its own ticks by the room between them, and labels them plainly', () => {
    const { container } = render(<Ruler scale={scale} ticks={{ minSpacing: 50 }} />);
    expect(ticksOf(container).map((t) => t.textContent)).toEqual(['0', '10', '20', '30', '40', '50', '60', '70', '80', '90', '100']);
  });

  it('labels spaced ticks through `format`, which is told the step', () => {
    const format = vi.fn((v: number, { step }: { step: number }) => `${v}/${step}`);
    const { container } = render(<Ruler scale={scale} ticks={{ minSpacing: 100, format }} />);
    expect(ticksOf(container)[1]!.textContent).toBe('20/20');
  });

  it('hides the less round of two crowded labels and keeps its notch', () => {
    const { container } = render(<Ruler scale={scale} ticks={[{ at: 40, label: '40' }, { at: 44, label: '44' }, { at: 50, label: '50' }]} />);
    const crowded = ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'));
    expect(crowded).toEqual([false, true, false]);
  });

  it('gives way first at a higher level', () => {
    const { container } = render(<Ruler scale={scale} ticks={[{ at: 50, label: '50', level: 1 }, { at: 53, label: '53' }]} />);
    const crowded = ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'));
    expect(crowded).toEqual([true, false]);
  });

  it('lets no empty label crowd out a real one', () => {
    const { container } = render(
      <Ruler scale={scale} ticks={[{ at: 0, label: '0' }, { at: 50, label: null }, { at: 53, label: '53' }]}>
        <RulerMark at={2} label={null} />
      </Ruler>,
    );
    const crowded = ticksOf(container).map((t) => t.firstElementChild?.hasAttribute('data-crowded') ?? false);
    expect(crowded).toEqual([false, false, false]);
  });

  it('always shows a mark’s label, and hides tick labels that crowd it', () => {
    const { container } = render(
      <Ruler scale={scale} ticks={[{ at: 0, label: '0' }, { at: 50, label: '50' }]}>
        <RulerMark at={2} label="lo" side="start" />
      </Ruler>,
    );
    const mark = container.querySelector<HTMLElement>('[data-ruler-mark]')!;
    expect(mark.style.left).toBe('2%');
    expect(mark.firstElementChild!.hasAttribute('data-crowded')).toBe(false);
    expect(ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'))).toEqual([true, false]);
  });

  it('keeps tick labels clear of a mark wrapped in another element', () => {
    const { container } = render(
      <Ruler scale={scale} ticks={[{ at: 0, label: '0' }, { at: 50, label: '50' }]}>
        <span><RulerMark at={2} label="lo" side="start" /></span>
      </Ruler>,
    );
    expect(ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'))).toEqual([true, false]);
  });

  it('leaves a nested ruler\'s marks to that ruler', () => {
    const inner = linearScale({ domain: [0, 100], range: [0, 1] });
    const { container } = render(
      <Ruler scale={scale} ticks={[{ at: 0, label: '0' }]}>
        <Ruler scale={inner}><RulerMark at={2} label="lo" /></Ruler>
      </Ruler>,
    );
    expect(ticksOf(container)[0]!.firstElementChild!.hasAttribute('data-crowded')).toBe(false);
  });

  it('thins each of two nested rulers’ labels by its own marks, at the same places', () => {
    const ticks = [{ at: 0, label: '0' }, { at: 50, label: '50' }];
    const { container } = render(
      <Ruler scale={scale} ticks={ticks}>
        <RulerMark at={51} label="outer" />
        <Ruler scale={scale} ticks={ticks}><RulerMark at={2} label="inner" /></Ruler>
      </Ruler>,
    );
    const crowded = (ruler: Element) => [...ruler.querySelectorAll(':scope > [data-tick-at]')].map((t) => t.firstElementChild!.hasAttribute('data-crowded'));
    const [outer, inner] = container.querySelectorAll('[data-ruler]');
    expect(crowded(outer!)).toEqual([false, true]);
    expect(crowded(inner!)).toEqual([true, false]);
  });

  it('runs the cleanup a callback ref returns when the ruler unmounts', () => {
    const cleanup = vi.fn();
    const ref = vi.fn((el: HTMLDivElement | null) => (el ? cleanup : undefined));
    const { unmount } = render(<Ruler ref={ref} scale={scale} />);
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement));
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(ref).not.toHaveBeenCalledWith(null);
  });

  it('clears an object ref and a callback ref with no cleanup when the ruler unmounts', () => {
    const objectRef: { current: HTMLDivElement | null } = { current: null };
    const callback = vi.fn();
    const first = render(<Ruler ref={objectRef} scale={scale} />);
    expect(objectRef.current).toBeInstanceOf(HTMLDivElement);
    first.unmount();
    expect(objectRef.current).toBeNull();
    render(<Ruler ref={callback} scale={scale} />).unmount();
    expect(callback).toHaveBeenLastCalledWith(null);
  });

  it('thins again when a label resizes with the ruler unchanged, as when a web font loads', () => {
    const resized: (() => void)[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: () => void) { resized.push(cb); }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    try {
      const { container } = render(<Ruler scale={scale} ticks={[{ at: 40, label: '40' }, { at: 50, label: '50' }]} />);
      const crowded = () => ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'));
      expect(crowded()).toEqual([false, false]);
      labelW = 60;
      for (const cb of resized) cb();
      expect(crowded()).toEqual([true, false]);
    } finally {
      labelW = LABEL_W;
      vi.unstubAllGlobals();
    }
  });

  it('watches an empty label too, so one that fills in later without the ruler rendering is thinned', () => {
    const resized: (() => void)[] = [];
    const observed: Element[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: () => void) { resized.push(cb); }
      observe(el: Element) { observed.push(el); }
      unobserve() {}
      disconnect() {}
    });
    let fillTick: (text: string) => void = () => {};
    let fillMark: (text: string) => void = () => {};
    function Late({ onFill }: { onFill: (fill: (text: string) => void) => void }) {
      const [text, setText] = useState<string | null>(null);
      onFill(setText);
      return text;
    }
    try {
      const { container } = render(
        <Ruler scale={scale} ticks={[{ at: 40, label: <Late onFill={(f) => { fillTick = f; }} /> }, { at: 44, label: '44' }, { at: 80, label: '80' }]}>
          <RulerMark at={82} label={<Late onFill={(f) => { fillMark = f; }} />} />
        </Ruler>,
      );
      const crowded = () => ticksOf(container).map((t) => t.firstElementChild!.hasAttribute('data-crowded'));
      const [lateTick] = ticksOf(container);
      const lateMark = container.querySelector('[data-ruler-mark] > [data-ruler-label]')!;
      expect(observed).toContain(lateTick!.firstElementChild);
      expect(observed).toContain(lateMark);
      expect(crowded()).toEqual([false, false, false]);
      act(() => { fillTick('40'); fillMark('mark'); });
      for (const cb of resized) cb();
      expect(crowded()).toEqual([false, true, true]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('passes a mark’s own attributes through', () => {
    const { getByTestId } = render(<Ruler scale={scale}><RulerMark at={30} cursor data-testid="head" /></Ruler>);
    expect(getByTestId('head').style.left).toBe('30%');
  });

  it('draws a cursor at the ruler’s end as closing it, so it sits inside rather than past it', () => {
    const { getByTestId } = render(
      <Ruler scale={scale}>
        <RulerMark at={100} cursor data-testid="end" />
        <RulerMark at={30} cursor data-testid="mid" />
      </Ruler>,
    );
    expect(getByTestId('end').getAttribute('data-side')).toBe('end');
    expect(getByTestId('mid').hasAttribute('data-side')).toBe(false);
  });

  it('refuses a mark outside a ruler', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<RulerMark at={0} />)).toThrow(/child of a Ruler/);
    vi.restoreAllMocks();
  });

  it('is exported from the package entry', () => {
    expect(ui.Ruler).toBe(Ruler);
    expect(ui.RulerMark).toBe(RulerMark);
  });
});
