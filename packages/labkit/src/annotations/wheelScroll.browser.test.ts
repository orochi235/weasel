/** Handing a wheel on from an annotation's input box, against real layout, stacking, shadow roots and scroll ranges. */
import { afterEach, expect, it } from 'vitest';
import { scrollUnder } from './wheelScroll';

afterEach(() => document.body.replaceChildren());

function el(css: string, ...children: Node[]): HTMLDivElement {
  const div = document.createElement('div');
  div.style.cssText = css;
  div.append(...children);
  return div;
}

/** A 100px square scroller holding a 100×400 (or `wide`, 400×100) page. */
function scroller(css = '', wide = false): HTMLDivElement {
  const page = el(
    wide ? 'width:400px;height:100px;flex:none' : 'width:100px;height:400px;flex:none',
  );
  return el(`width:100px;height:100px;overflow:auto;${css}`, page);
}

/** The input box, fixed over the top left corner of the page, where every wheel below is aimed. */
function mount(target: HTMLElement): HTMLDivElement {
  const box = el('position:fixed;left:0;top:0;width:200px;height:200px;z-index:10');
  document.body.style.margin = '0';
  document.body.append(target, box);
  return box;
}

const wheel = (init: WheelEventInit) =>
  new WheelEvent('wheel', { clientX: 50, clientY: 50, ...init });

it('scrolls a column-reverse scroller up from its start', () => {
  const inner = scroller('display:flex;flex-direction:column-reverse');
  const target = el('', inner);
  const box = mount(target);
  expect(inner.scrollTop).toBe(0);
  expect(scrollUnder(wheel({ deltaY: -30 }), box, target)).toBe(true);
  expect(inner.scrollTop).toBe(-30);
  expect(scrollUnder(wheel({ deltaY: 60 }), box, target)).toBe(true);
  expect(inner.scrollTop).toBe(0);
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(false);
});

it('scrolls a right-to-left scroller left from its start', () => {
  const inner = scroller('direction:rtl', true);
  const target = el('', inner);
  const box = mount(target);
  expect(scrollUnder(wheel({ deltaX: 10 }), box, target)).toBe(false);
  expect(scrollUnder(wheel({ deltaX: -30 }), box, target)).toBe(true);
  expect(inner.scrollLeft).toBe(-30);
});

it('moves the offset at once under scroll-behavior: smooth', () => {
  const inner = scroller('scroll-behavior:smooth');
  const target = el('', inner);
  const box = mount(target);
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(true);
  expect(inner.scrollTop).toBe(30);
});

it('scrolls the scroller painted on top through a target with pointer-events: none', () => {
  const below = scroller('position:absolute;left:0;top:0;z-index:2');
  const above = scroller('position:absolute;left:0;top:0;z-index:1');
  // DOM order puts `above` last; its lower z-index paints it underneath.
  const target = el('position:relative;width:100px;height:100px;pointer-events:none', below, above);
  const box = mount(target);
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(true);
  expect(below.scrollTop).toBe(30);
  expect(above.scrollTop).toBe(0);
  expect(target.style.pointerEvents).toBe('none');
  expect(target.style.getPropertyPriority('pointer-events')).toBe('');
});

it('scrolls a scroller inside an open shadow root, then the scroller outside it', () => {
  const host = el('');
  const inner = scroller();
  host.attachShadow({ mode: 'open' }).append(inner);
  const target = el('', host);
  const outer = scroller();
  outer.replaceChildren(el('height:400px', target));
  const box = mount(outer);
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(true);
  expect(inner.scrollTop).toBe(30);
  expect(outer.scrollTop).toBe(0);
  inner.scrollTop = 300;
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(true);
  expect(outer.scrollTop).toBe(30);
});

it('stops at a scroller whose overscroll is contained', () => {
  const inner = scroller('overscroll-behavior-y:contain');
  const target = el('', inner);
  const outer = scroller();
  outer.replaceChildren(el('height:400px', target));
  const box = mount(outer);
  inner.scrollTop = 300;
  expect(scrollUnder(wheel({ deltaY: 30 }), box, target)).toBe(true);
  expect(outer.scrollTop).toBe(0);
});
