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
});
