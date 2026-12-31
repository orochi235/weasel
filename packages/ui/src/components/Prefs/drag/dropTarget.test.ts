import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formAttrs, prefDropTargetAt } from './dropTarget';

// jsdom lays nothing out, so each element is given its client rect in `data-r` ("left,top,right,bottom").
let under: Element | null = null;

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [l, t, r, b] = (this.getAttribute('data-r') ?? '0,0,0,0').split(',').map(Number) as [number, number, number, number];
    return DOMRect.fromRect({ x: l, y: t, width: r - l, height: b - t });
  });
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => under });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'elementFromPoint');
  document.body.innerHTML = '';
  under = null;
});

/** Draws `html` and returns its first element, with the element the pointer is over named by `#under`. */
function draw(html: string): HTMLElement {
  document.body.innerHTML = html;
  under = document.querySelector('#under');
  return document.body.firstElementChild as HTMLElement;
}

describe('prefDropTargetAt', () => {
  it('drops into a root bar over its own empty space', () => {
    const form = draw(`<div id="under" data-pref-form data-pref-into="" data-pref-bar data-r="0,0,300,30">
      <div data-pref-path="a" data-pref-leaf data-r="0,0,100,30"></div>
    </div>`);
    expect(prefDropTargetAt(form, 250, 15)).toEqual({ path: '', where: 'into' });
  });

  it('answers nothing for a root inside a form, which holds no form of its own', () => {
    draw(`<div data-pref-form data-r="0,0,300,200">
      <div data-pref-path="g" data-r="0,0,300,200">
        <div id="under" data-r="0,100,300,200"></div>
        <div data-pref-path="g.a" data-pref-leaf data-r="0,0,300,30"></div>
      </div>
    </div>`);
    expect(prefDropTargetAt(under!, 150, 150)).toBeNull();
  });

  it('hides a row under the title stuck over it, that of the innermost section holding it', () => {
    const form = draw(`<div data-pref-form data-dropping data-r="0,0,300,200">
      <div id="under" data-pref-scroll data-r="0,0,300,200">
        <div data-pref-path="o" data-r="0,0,300,1000">
          <div data-pref-sticky data-r="0,0,300,10"></div>
          <div data-pref-path="o.i" data-r="0,100,300,600">
            <div data-pref-sticky data-r="0,100,300,130"></div>
            <div data-pref-path="o.i.a" data-pref-leaf data-r="0,130,300,220"></div>
            <div data-pref-path="o.i.b" data-pref-leaf data-r="0,220,300,300"></div>
          </div>
        </div>
      </div>
    </div>`);
    const scroller = form.firstElementChild!;
    expect(prefDropTargetAt(form, 150, 150)).toEqual({ path: 'o.i.a', where: 'before' });
    // The inner title now sticks over the rows at 200 to 230 in the scroller's content.
    scroller.scrollTop = 200;
    expect(prefDropTargetAt(form, 150, 25)).toEqual({ path: 'o.i', where: 'into' });
  });

  it('moves rows by the scroll as drawn under a scaled ancestor', () => {
    const form = draw(`<div data-pref-form data-dropping data-r="0,0,150,100">
      <div id="under" data-pref-scroll data-r="0,0,150,100">
        <div data-pref-path="a" data-pref-leaf data-r="0,0,150,15"></div>
        <div data-pref-path="b" data-pref-leaf data-r="0,15,150,30"></div>
        <div data-pref-path="c" data-pref-leaf data-r="0,30,150,45"></div>
      </div>
    </div>`);
    // Drawn at half size: 300 by 200 CSS pixels.
    const scroller = form.firstElementChild as HTMLElement;
    Object.defineProperty(scroller, 'offsetWidth', { value: 300 });
    Object.defineProperty(scroller, 'offsetHeight', { value: 200 });
    expect(prefDropTargetAt(form, 75, 5)).toEqual({ path: 'a', where: 'before' });
    // 30 CSS pixels down moves the rows 15 client pixels up, so b is where a was.
    scroller.scrollTop = 30;
    expect(prefDropTargetAt(form, 75, 5)).toEqual({ path: 'b', where: 'before' });
  });

  it('takes a slide still running off a row as drawn under a scaled ancestor', () => {
    const form = draw(`<div id="under" data-pref-form data-dropping data-r="0,0,300,400">
      <div data-pref-path="a" data-pref-leaf data-r="0,0,300,100"></div>
      <div data-pref-path="b" data-pref-leaf data-r="0,120,300,220"></div>
    </div>`);
    // Drawn at twice its size, so the slide's 10 CSS pixels left in it are 20 client pixels.
    Object.defineProperty(form, 'offsetWidth', { value: 150 });
    Object.defineProperty(form, 'offsetHeight', { value: 200 });
    const b = form.querySelector('[data-pref-path="b"]')!;
    Object.defineProperty(form, 'getAnimations', { configurable: true, value: () => [{ id: 'pref-drop-reflow', effect: { target: b } }] });
    // jsdom computes no transform: b is drawn 10 CSS pixels down from where it lies.
    const computed = window.getComputedStyle;
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = computed(el, pseudo);
      // A Proxy, not an Object.create of the style: jsdom's other getters (`rotate`) refuse that as their receiver.
      return el === b
        ? new Proxy(style, { get: (target, key) => (key === 'transform' ? 'slid' : Reflect.get(target, key)) })
        : style;
    });
    vi.stubGlobal('DOMMatrixReadOnly', class {
      m41 = 0;
      m42: number;
      constructor(transform: string) { this.m42 = transform === 'slid' ? 10 : 0; }
    });
    try {
      expect(prefDropTargetAt(form, 150, 105)).toEqual({ path: 'b', where: 'before' });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('follows a scroller inside a scroller through either scroll, and shows nothing the outer one clips', () => {
    const form = draw(`<div data-pref-form data-dropping data-r="0,0,300,400">
      <div id="under" data-pref-scroll data-r="0,0,300,200">
        <div data-pref-path="o" data-pref-leaf data-r="0,0,300,100"></div>
        <div data-pref-scroll data-r="0,100,300,300">
          <div data-pref-path="i.a" data-pref-leaf data-r="0,100,300,150"></div>
          <div data-pref-path="i.b" data-pref-leaf data-r="0,150,300,200"></div>
          <div data-pref-path="i.c" data-pref-leaf data-r="0,200,300,300"></div>
        </div>
      </div>
    </div>`);
    const outer = form.firstElementChild!;
    const inner = outer.lastElementChild!;
    expect(prefDropTargetAt(form, 150, 110)).toEqual({ path: 'i.a', where: 'before' });
    inner.scrollTop = 50;
    expect(prefDropTargetAt(form, 150, 110)).toEqual({ path: 'i.b', where: 'before' });
    inner.scrollTop = 0;
    outer.scrollTop = 50;
    expect(prefDropTargetAt(form, 150, 60)).toEqual({ path: 'i.a', where: 'before' });
    inner.scrollTop = 50;
    expect(prefDropTargetAt(form, 150, 60)).toEqual({ path: 'i.b', where: 'before' });
    inner.scrollTop = 0;
    outer.scrollTop = 0;
    // Inside the inner scroller's rect, but below the outer one's bottom edge.
    expect(prefDropTargetAt(form, 150, 250)).toBeNull();
  });

  it('drops before a cell set across from its leading side, which is its right in a right-to-left row', () => {
    // A fragment's rows: `a` is first, so drawn rightmost.
    const form = draw(`<div data-pref-form data-r="0,0,300,30">
      <div data-pref-path="bar" data-pref-bar data-r="0,0,300,30">
        <div data-pref-path="bar.f" data-pref-fragment>
          <div id="under" data-pref-path="bar.f.a" data-pref-leaf style="direction: rtl" data-r="200,0,300,30"></div>
          <div data-pref-path="bar.f.b" data-pref-leaf style="direction: rtl" data-r="100,0,200,30"></div>
        </div>
        <div data-pref-path="bar.c" data-pref-leaf style="direction: rtl" data-r="0,0,100,30"></div>
      </div>
    </div>`);
    expect(prefDropTargetAt(form, 270, 15)).toEqual({ path: 'bar.f.a', where: 'before' });
    expect(prefDropTargetAt(form, 230, 15)).toEqual({ path: 'bar.f.a', where: 'after' });
    expect(prefDropTargetAt(form, 298, 15)).toEqual({ path: 'bar.f', where: 'before' });
    under = form.querySelector('[data-pref-path="bar.f.b"]');
    expect(prefDropTargetAt(form, 102, 15)).toEqual({ path: 'bar.f', where: 'after' });
  });

  it('measures none of the rows of a form nested in one of its own', () => {
    const form = draw(`<div data-pref-form data-r="0,0,300,200">
      <div id="under" data-pref-path="g" data-r="0,0,300,200">
        <div data-pref-path="g.host" data-pref-leaf data-r="0,0,300,100">
          <div data-pref-form data-r="0,0,300,100">
            <div data-pref-path="a" data-pref-leaf data-r="0,80,300,105"></div>
          </div>
        </div>
      </div>
    </div>`);
    expect(prefDropTargetAt(form, 150, 110)).toEqual({ path: 'g.host', where: 'after' });
  });

  it('takes no drop into a root bar nested in one of its rows', () => {
    const form = draw(`<div data-pref-form data-r="0,0,300,200">
      <div data-pref-path="g" data-r="0,0,300,90">
        <div data-pref-path="g.host" data-pref-leaf data-r="0,0,300,90">
          <div data-pref-form data-pref-into="" data-r="0,0,300,200"></div>
        </div>
      </div>
      <div id="under" data-r="0,100,300,200"></div>
    </div>`);
    expect(prefDropTargetAt(form, 150, 150)).toBeNull();
  });

  it('reads a form drawing a drop with nowhere to land as it lay before, as for any drop', () => {
    expect(formAttrs({ path: '', where: 'home', nodes: [], from: ['a'] }, true)).toMatchObject({ 'data-dropping': '' });
    expect(formAttrs(null, true)['data-dropping']).toBeUndefined();
  });
});

