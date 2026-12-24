// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { clientScaleOf } from './clientScale';

/** An element of `layout` size, its offset size rounded as layout rounds it, shown at `scale` by an ancestor. */
function shown(scale: number, layout = { width: 200, height: 100 }): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: Math.round(layout.width) });
  Object.defineProperty(el, 'offsetHeight', { value: Math.round(layout.height) });
  el.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: layout.width * scale, height: layout.height * scale });
  return el;
}

afterEach(() => { document.body.replaceChildren(); });

/** `shown`, in the document with its exact layout size in its style. */
function styled(scale: number, layout: { width: number; height: number }): HTMLElement {
  const el = shown(scale, layout);
  el.style.boxSizing = 'border-box';
  el.style.width = `${layout.width}px`;
  el.style.height = `${layout.height}px`;
  document.body.append(el);
  return el;
}

describe('clientScaleOf', () => {
  it('reads a small scale on a small element, under the half px offset sizes round away', () => {
    const scale = clientScaleOf(styled(1.04, { width: 10, height: 10 }));
    expect(scale.x).toBeCloseTo(1.04, 9);
    expect(scale.y).toBeCloseTo(1.04, 9);
  });

  it('reads an unscaled element of fractional size as unscaled', () => {
    expect(clientScaleOf(styled(1, { width: 200.4, height: 10.3 }))).toEqual({ x: 1, y: 1 });
  });

  describe.each([0.375, 10.3, 100.25, 100])('on a box %spx across', (size) => {
    // Within an exact size's layout-unit slack, a client size reads as unscaled.
    const expected = (scale: number): number => (Math.abs(size * scale - size) > 1 / 32 ? scale : 1);
    it.each([0, 0.999, 1, 1.04, 2])('reads a scale of %s on one axis and on both', (scale) => {
      const one = styled(1, { width: size, height: size });
      one.getBoundingClientRect = () => DOMRect.fromRect({ width: size * scale, height: size });
      const along = clientScaleOf(one);
      expect(along.x).toBeCloseTo(expected(scale), 9);
      expect(along.y).toBe(1);
      const both = styled(scale, { width: size, height: size });
      const read = clientScaleOf(both);
      expect(read.x).toBeCloseTo(expected(scale), 9);
      expect(read.y).toBeCloseTo(expected(scale), 9);
    });
  });

  it.each([10.3, 100.25])('reads a %spx box scaled to its whole-px offset size as scaled', (size) => {
    const el = styled(1, { width: size, height: 50 });
    el.getBoundingClientRect = () => DOMRect.fromRect({ width: Math.round(size), height: 50 });
    expect(clientScaleOf(el).x).toBeCloseTo(Math.round(size) / size, 9);
  });

  it('reads an element with no layout, its style giving a size it does not have, as unscaled', () => {
    const hidden = shown(0, { width: 0, height: 0 });
    hidden.style.width = '100px';
    hidden.style.height = '0.5em';
    document.body.append(hidden);
    expect(clientScaleOf(hidden)).toEqual({ x: 1, y: 1 });
  });

  it('reads an axis a given rect leaves out as unscaled', () => {
    expect(clientScaleOf(shown(2), { width: 400 })).toEqual({ x: 2, y: 1 });
  });
});
