import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { arcShape, trackRun, type Point, type TrackShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { Slider, type SliderProps, type TrackCtx } from './index';

// jsdom lays nothing out: a thumb (and the probe a curve reads its size from) is 10 by 20 here and 10 wide
// untransformed, everything else 200 by 200 at (0, 0).
const thumbLike = (el: Element) => el.getAttribute('role') === 'slider' || el.hasAttribute('data-slider-thumb-probe');
const realRect = Element.prototype.getBoundingClientRect;
const realOffset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
const realOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box(this: Element) {
    const [width, height] = thumbLike(this) ? [10, 20] : [200, 200];
    return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height, toJSON: () => {} } as DOMRect;
  };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) { return thumbLike(this) ? 10 : 200; },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) { return thumbLike(this) ? 20 : 200; },
  });
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = realRect;
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', realOffset);
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', realOffsetHeight);
});

const top = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
const run = trackRun(top);
const at = (g: number): Point => run.at(g).point;
/** The point on top's circle `deg` degrees clockwise from 12 o'clock. */
const onCircle = (deg: number): Point => {
  const r = (deg * Math.PI) / 180;
  return { x: 100 + 80 * Math.sin(r), y: 100 - 80 * Math.cos(r) };
};

/** A slider in an `Along` laid on `shape`, or straight with `shape: null`. */
function mount({ shape = top, ...props }: Partial<SliderProps> & { shape?: TrackShape | null } = {}) {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const slider = <Slider thumbFit="overhang" min={0} max={100} thumbs={[{ value: 25 }]} onInput={onInput} onChange={onChange} {...props} />;
  const view = render(shape === null ? slider : <Along shape={shape}>{slider}</Along>);
  const band = view.container.querySelector('[data-slider-band]') as Element;
  const thumbs = Array.from(view.container.querySelectorAll<HTMLElement>('[role="slider"]'));
  return { ...view, onInput, onChange, band, thumbs };
}

const values = (fn: ReturnType<typeof vi.fn>): number[] => fn.mock.calls.at(-1)![0].map((t: { value: number }) => t.value);
const placed = (el: HTMLElement) => ({ x: el.style.getPropertyValue('--at-x'), y: el.style.getPropertyValue('--at-y') });

function drag(el: HTMLElement, from: Point, to: Point, init: { shiftKey?: boolean } = {}) {
  fireEvent.pointerDown(el, { clientX: from.x, clientY: from.y, pointerId: 1, ...init });
  fireEvent.pointerMove(document, { clientX: to.x, clientY: to.y, pointerId: 1 });
}

describe('Slider on a curve', () => {
  test("a thumb on an arc sits at the arc's point for its value, tipped", () => {
    const { thumbs } = mount();
    const p = run.at(0.25);
    expect(thumbs[0]!.style.getPropertyValue('--at-x')).toBe(`${p.point.x}px`);
    expect(thumbs[0]!.style.getPropertyValue('--at-y')).toBe(`${p.point.y}px`);
    expect(thumbs[0]!.style.getPropertyValue('--at-angle')).toBe(`${p.angle}deg`);
  });

  test('a press on the band picks the value at the nearest point along the arc', () => {
    const { band, onInput } = mount({ step: 1 });
    const { point: p, normal: n } = run.at(0.75);
    fireEvent.pointerDown(band, { clientX: p.x - 3 * n.x, clientY: p.y - 3 * n.y, pointerId: 1 });
    expect(onInput).toHaveBeenLastCalledWith([{ value: 75 }]);
  });

  test('a thumb dragged along the arc follows the projected fraction', () => {
    const { thumbs, onInput } = mount({ step: 1 });
    drag(thumbs[0]!, at(0.25), at(0.6));
    expect(values(onInput)).toEqual([60]);
  });

  test('shift-drag moves every thumb by the difference of the projected fractions', () => {
    const { thumbs, onInput } = mount({ step: 1, allowShiftAll: true, thumbs: [{ value: 20 }, { value: 40 }] });
    drag(thumbs[0]!, at(0.2), at(0.3), { shiftKey: true });
    expect(values(onInput)).toEqual([30, 50]);
  });

  test('shift-drag past an end of the arc keeps moving by angle, as a line keeps moving past its end', () => {
    const { thumbs, onInput } = mount({ step: 1, allowShiftAll: true, thumbs: [{ value: 70 }, { value: 80 }] });
    // 0.05 of the 120° sweep past the end is 66°: a clamped projection would stop the move at 0.1.
    drag(thumbs[0]!, at(0.9), onCircle(66), { shiftKey: true });
    expect(values(onInput)).toEqual([85, 95]);
    fireEvent.pointerMove(document, { clientX: onCircle(90).x, clientY: onCircle(90).y, pointerId: 1 });
    expect(values(onInput)).toEqual([90, 100]);
  });

  test('a stop attracts within STOP_SNAP_PX measured along the arc', () => {
    const near = mount({ stops: [50], thumbs: [{ value: 0 }] });
    const p = at(0.5 + 6 / run.length);
    fireEvent.pointerDown(near.band, { clientX: p.x, clientY: p.y, pointerId: 1 });
    expect(values(near.onInput)).toEqual([50]);
    fireEvent.pointerUp(document, { pointerId: 1 });
    near.unmount();

    const far = mount({ stops: [50], thumbs: [{ value: 0 }] });
    const q = at(0.5 + 12 / run.length);
    fireEvent.pointerDown(far.band, { clientX: q.x, clientY: q.y, pointerId: 1 });
    expect(values(far.onInput)[0]).not.toBe(50);
    expect(values(far.onInput)[0]).toBeCloseTo(50 + (12 / run.length) * 100, 5);
  });

  // jsdom applies no stylesheet, and with no stop ticks drawn the reach is the 7px unstyled band: the boundary sits
  // 10.5px off the arc.
  test.each([[12, true], [9, false]])('dragging %ipx out from the arc removes the thumb: %s', (off, removed) => {
    const onRemoveThumb = vi.fn(() => true);
    const { thumbs, onChange } = mount({ thumbs: [{ value: 50 }], onRemoveThumb });
    const { point, normal } = run.at(0.5);
    const to = { x: point.x + normal.x * off, y: point.y + normal.y * off };
    drag(thumbs[0]!, point, to);
    fireEvent.pointerUp(document, { clientX: to.x, clientY: to.y, pointerId: 1 });
    expect(onRemoveThumb).toHaveBeenCalledTimes(removed ? 1 : 0);
    // Straight out from the arc moves no value: kept, the thumb was not edited, so nothing commits.
    if (removed) expect(values(onChange)).toHaveLength(0);
    else expect(onChange).not.toHaveBeenCalled();
  });

  test('a thumb on a curve has no aria-orientation; a straight one keeps horizontal', () => {
    const curved = mount();
    expect(curved.thumbs[0]!.hasAttribute('aria-orientation')).toBe(false);
    curved.unmount();
    const straight = mount({ shape: null });
    expect(straight.thumbs[0]!.getAttribute('aria-orientation')).toBe('horizontal');
  });

  test('arrow, Page, Home and End step a thumb on a curve as on a line', () => {
    const { thumbs, onInput } = mount({ step: 1, thumbs: [{ value: 50 }] });
    const press = (key: string) => { fireEvent.keyDown(thumbs[0]!, { key }); return values(onInput); };
    expect(press('ArrowRight')).toEqual([51]);
    expect(press('PageUp')).toEqual([60]);
    expect(press('Home')).toEqual([0]);
    expect(press('End')).toEqual([100]);
  });

  test('thumbFit inside starts the span half a thumb along the arc', () => {
    const { thumbs } = mount({ thumbFit: undefined, thumbs: [{ value: 0 }] });
    const start = trackRun(top, 5 / top.length, 1 - 5 / top.length).at(0).point;
    expect(placed(thumbs[0]!)).toEqual({ x: `${start.x}px`, y: `${start.y}px` });
  });

  test('an arc shorter than a thumb collapses the span to its middle rather than inverting', () => {
    const short = arcShape({ center: { x: 100, y: 100 }, radius: 2, start: 0, end: 90 });
    const { thumbs } = mount({ shape: short, thumbFit: undefined, thumbs: [{ value: 0 }, { value: 100 }] });
    const mid = short.at(0.5).point;
    expect(placed(thumbs[0]!)).toEqual({ x: `${mid.x}px`, y: `${mid.y}px` });
    expect(placed(thumbs[1]!)).toEqual(placed(thumbs[0]!));
  });

  test('the track painter gets the value span as a shape', () => {
    let seen: TrackCtx | undefined;
    mount({ renderTrack: (ctx) => { seen = ctx; return null; } });
    expect(seen!.shape.at(seen!.valueToFraction(25)).point).toEqual(run.at(0.25).point);
    expect(seen!.trackWidth).toBeCloseTo(run.length, 9);
  });

  test('a Slider inside Along follows its arc', () => {
    // A 200px box less an inset of 20 is top's circle.
    const { container } = render(
      <Along arc={{ start: 300, end: 60, inset: 20 }}>
        <Slider thumbFit="overhang" min={0} max={100} thumbs={[{ value: 25 }]} onInput={() => {}} />
      </Along>,
    );
    const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
    expect(thumb.closest('[data-shape]')?.getAttribute('data-shape')).toBe('arc');
    const p = at(0.25);
    expect(Number.parseFloat(placed(thumb).x)).toBeCloseTo(p.x, 9);
    expect(Number.parseFloat(placed(thumb).y)).toBeCloseTo(p.y, 9);
  });
});

describe('readouts along a curve', () => {
  test.each(['below-thumb', 'inline-after'] as const)('%s draws one readout per thumb at that thumb\'s place', (readoutPlacement) => {
    const { container, thumbs } = mount({ thumbs: [{ value: 25 }, { value: 75 }], readoutPlacement });
    const readouts = Array.from(container.querySelectorAll<HTMLElement>('[data-readout="below"]'));
    expect(readouts).toHaveLength(2);
    expect(container.querySelector('[data-readout="inline"]')).toBeNull();
    readouts.forEach((r, i) => expect(r.style.getPropertyValue('--at-x')).toBe(placed(thumbs[i]!).x));
  });

  test('placement none draws none', () => {
    expect(mount().container.querySelector('[data-readout]')).toBeNull();
  });

  test('restacks the readouts when a stop label grows on its own, moving them down the normal', () => {
    const observers: { notify: () => void; els: Element[] }[] = [];
    vi.stubGlobal('ResizeObserver', class {
      els: Element[] = [];
      constructor(notify: () => void) { observers.push({ notify, els: this.els }); }
      observe(el: Element) { this.els.push(el); }
      disconnect() {}
    });
    let labelHeight = 12;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-slider-stop-label')) return labelHeight;
      return thumbLike(this) ? 20 : 200;
    });
    try {
      const { container } = mount({ stops: [{ value: 0, label: 'a' }, { value: 100, label: 'b' }], readoutPlacement: 'below-thumb' });
      const measured = vi.spyOn(window, 'getComputedStyle');
      labelHeight = 18;
      const labels = observers.find((o) => o.els.some((el) => el.hasAttribute('data-slider-stop-label')))!;
      act(() => labels.notify());
      expect(container.querySelector<HTMLElement>('[data-shape]')!.style.getPropertyValue('--rp-stop-labels-h')).toBe('18px');
      // A proxy for the restack, which jsdom cannot lay out: the readouts are measured again.
      expect(measured.mock.calls.some(([el]) => (el as HTMLElement).dataset?.readout === 'below')).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});

describe('Slider on a curve, right to left', () => {
  const rtl = trackRun(top, 0, 1, { direction: 'rtl' });
  function mountRtl() {
    const onInput = vi.fn();
    const view = render(
      <div dir="rtl">
        <Along shape={top}>
          <Slider thumbFit="overhang" min={0} max={100} step={1} thumbs={[{ value: 25 }]} onInput={onInput} />
        </Along>
      </div>,
    );
    const band = view.container.querySelector('[data-slider-band]') as Element;
    const thumb = view.container.querySelector<HTMLElement>('[role="slider"]')!;
    return { onInput, band, thumb };
  }

  test('its values run from the right end of the arc', () => {
    const { thumb } = mountRtl();
    expect(placed(thumb)).toEqual({ x: `${rtl.at(0.25).point.x}px`, y: `${rtl.at(0.25).point.y}px` });
    expect(rtl.at(0.25).point.x).toBeGreaterThan(100);
  });

  test('a press on the band reads the mirrored value', () => {
    const { band, onInput } = mountRtl();
    const { point: p } = rtl.at(0.75);
    fireEvent.pointerDown(band, { clientX: p.x, clientY: p.y, pointerId: 1 });
    expect(values(onInput)).toEqual([75]);
  });

  test('ArrowRight steps down and ArrowLeft up', () => {
    const { thumb, onInput } = mountRtl();
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(values(onInput)).toEqual([24]);
    fireEvent.keyDown(thumb, { key: 'ArrowLeft' });
    expect(values(onInput)).toEqual([26]);
  });
});

describe("Slider on an arc that runs right to left: values follow the arc, min at the run's start", () => {
  // top's circle, drawn counterclockwise from its right end.
  const ccw = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 60, end: 300, direction: 'ccw' });

  test('its min sits at the right end, where the arc starts', () => {
    const { thumbs } = mount({ shape: ccw });
    const p = at(0.75);
    expect(Number.parseFloat(placed(thumbs[0]!).x)).toBeCloseTo(p.x, 9);
    expect(Number.parseFloat(placed(thumbs[0]!).y)).toBeCloseTo(p.y, 9);
  });

  test('a press on the band reads the value along the arc', () => {
    const { band, onInput } = mount({ shape: ccw, step: 1 });
    const p = at(0.25);
    fireEvent.pointerDown(band, { clientX: p.x, clientY: p.y, pointerId: 1 });
    expect(values(onInput)).toEqual([75]);
  });

  test('ArrowRight moves the thumb to the right on screen, stepping down', () => {
    const { thumbs, onInput } = mount({ shape: ccw, step: 1 });
    fireEvent.keyDown(thumbs[0]!, { key: 'ArrowRight' });
    expect(values(onInput)).toEqual([24]);
  });

  test('a clockwise bottom arc runs from its right end too', () => {
    const bottom = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 120, end: 240 });
    const { thumbs } = mount({ shape: bottom, thumbs: [{ value: 0 }] });
    expect(Number.parseFloat(placed(thumbs[0]!).x)).toBeCloseTo(bottom.at(0).point.x, 9);
  });
});
