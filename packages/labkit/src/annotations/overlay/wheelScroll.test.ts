import { WHEEL_LINE_PX } from '@weasel-js/ui-input';
import { afterEach, expect, it } from 'vitest';
import { scrollUnder } from './wheelScroll';

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(document, 'elementsFromPoint');
});

type Range = [min: number, max: number];

/**
 * An element jsdom believes scrolls. jsdom lays nothing out and clamps no offset, so the scroll range on each axis is
 * stated and the offsets clamp to it as a browser's do; it computes no longhand from the `overflow` shorthand, so
 * those are stated too.
 */
function scroller(
  overflow: string,
  range: { x?: Range; y?: Range } = {},
  at: { x?: number; y?: number } = {},
): HTMLDivElement {
  const el = document.createElement('div');
  el.style.overflowX = overflow;
  el.style.overflowY = overflow;
  const rx = range.x ?? [0, 300];
  const ry = range.y ?? [0, 300];
  const clamp = (v: number, [min, max]: Range) => Math.min(max, Math.max(min, v));
  let left = at.x ?? 0;
  let top = at.y ?? 0;
  Object.defineProperties(el, {
    clientWidth: { value: 100 },
    clientHeight: { value: 100 },
    scrollLeft: {
      get: () => left,
      set: (v: number) => {
        left = clamp(v, rx);
      },
    },
    scrollTop: {
      get: () => top,
      set: (v: number) => {
        top = clamp(v, ry);
      },
    },
    scrollBy: {
      value: (o: ScrollToOptions) => {
        left = clamp(left + (o.left ?? 0), rx);
        top = clamp(top + (o.top ?? 0), ry);
      },
    },
  });
  return el;
}

function setup(range?: { x?: Range; y?: Range }, at?: { x?: number; y?: number }) {
  const target = document.createElement('div');
  const scroll = scroller('auto', range, at);
  target.append(scroll);
  const box = document.createElement('div');
  document.body.append(target, box);
  document.elementsFromPoint = () => [box, scroll, target, document.body];
  return { target, scroll, box };
}

it('scrolls the scroller under the pointer by the wheel delta', () => {
  const { target, scroll, box } = setup();
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target)).toBe(true);
  expect(scroll.scrollTop).toBe(30);
});

it('converts lines to pixels, and turns shift+vertical into sideways', () => {
  const { target, scroll, box } = setup();
  scrollUnder(new WheelEvent('wheel', { deltaY: 2, deltaMode: 1 }), box, target);
  expect(scroll.scrollTop).toBe(2 * WHEEL_LINE_PX);
  scrollUnder(new WheelEvent('wheel', { deltaY: 10, shiftKey: true }), box, target);
  expect(scroll.scrollLeft).toBe(10);
});

it('scrolls a right-to-left scroller left from its start, and not right past it', () => {
  const { target, scroll, box } = setup({ x: [-300, 0] });
  expect(scrollUnder(new WheelEvent('wheel', { deltaX: 10 }), box, target)).toBe(false);
  expect(scrollUnder(new WheelEvent('wheel', { deltaX: -30 }), box, target)).toBe(true);
  expect(scroll.scrollLeft).toBe(-30);
});

it('scrolls a column-reverse scroller up from its start, whose range runs below zero', () => {
  const { target, scroll, box } = setup({ y: [-300, 0] });
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target)).toBe(false);
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: -30 }), box, target)).toBe(true);
  expect(scroll.scrollTop).toBe(-30);
});

it('leaves a scroller at its end alone and reports nothing scrolled', () => {
  const { target, scroll, box } = setup();
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: -30 }), box, target)).toBe(false);
  expect(scroll.scrollTop).toBe(0);
});

it('ignores an element under the pointer that is outside the target', () => {
  const { target, scroll, box } = setup();
  const outside = scroller('auto');
  document.body.append(outside);
  document.elementsFromPoint = () => [box, outside, scroll];
  scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target);
  expect(outside.scrollTop).toBe(0);
  expect(scroll.scrollTop).toBe(30);
});

it('hands a wheel on from a scroller resting at a fractional end', () => {
  const { target, box } = setup({ y: [0.5, 299.5] }, { y: 299.5 });
  const outer = scroller('auto');
  document.body.replaceChildren(outer, box);
  outer.append(target);
  document.elementsFromPoint = () => [box, target.firstElementChild as Element, target, outer];
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target)).toBe(true);
  expect(outer.scrollTop).toBe(30);
  const inner = target.firstElementChild as HTMLElement;
  inner.scrollTop = 0.5;
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: -30 }), box, target)).toBe(true);
  expect(inner.scrollTop).toBe(0.5);
  expect(outer.scrollTop).toBe(0);
});

it('scrolls the last half pixel of a scroller resting a fraction short of its end', () => {
  const { target, scroll, box } = setup({ y: [0, 300] }, { y: 299.5 });
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target)).toBe(true);
  expect(scroll.scrollTop).toBe(300);
});

it('stops at a scroller whose overscroll is contained, and still reports the wheel handled', () => {
  const outer = scroller('auto');
  const target = document.createElement('div');
  const inner = scroller('auto', {}, { y: 300 });
  inner.style.setProperty('overscroll-behavior-y', 'contain');
  outer.append(target);
  target.append(inner);
  const box = document.createElement('div');
  document.body.append(outer, box);
  document.elementsFromPoint = () => [box, inner, target, outer];
  expect(scrollUnder(new WheelEvent('wheel', { deltaY: 30 }), box, target)).toBe(true);
  expect(outer.scrollTop).toBe(0);
  // Containment on y leaves x free to chain.
  inner.scrollLeft = 300;
  expect(scrollUnder(new WheelEvent('wheel', { deltaX: 30 }), box, target)).toBe(true);
  expect(outer.scrollLeft).toBe(30);
});
