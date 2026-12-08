// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { clientScaleOf } from './clientScale';

/** An element of `layout` size, its offset size rounded as layout rounds it, shown at `scale` by an ancestor. */
function shown(scale: number, layout = { width: 200, height: 100 }): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: Math.round(layout.width) });
  Object.defineProperty(el, 'offsetHeight', { value: Math.round(layout.height) });
  el.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: layout.width * scale, height: layout.height * scale });
  return el;
}

describe('clientScaleOf', () => {
  it('reads an axis a given rect leaves out as unscaled', () => {
    expect(clientScaleOf(shown(2), { width: 400 })).toEqual({ x: 2, y: 1 });
  });
});
