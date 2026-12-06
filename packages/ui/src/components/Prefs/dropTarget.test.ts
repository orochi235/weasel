import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefDropTargetAt } from './dropTarget';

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
});
