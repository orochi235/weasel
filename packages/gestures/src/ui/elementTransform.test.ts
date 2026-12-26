// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accumulatedTransformOf, elementTransformOf } from './elementTransform';
import { clientScaleOf } from './clientScale';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Computed `scale` and `rotate` by element, the rest none: jsdom computes neither, nor has a DOMMatrix. */
function styles(by: Map<Element, { scale?: string; rotate?: string }>): void {
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
    const own = by.get(el);
    const style = real(el);
    return new Proxy(style, {
      get(target, key) {
        if (key === 'scale') return own?.scale ?? 'none';
        if (key === 'rotate') return own?.rotate ?? 'none';
        if (key === 'transform') return 'none';
        const v = Reflect.get(target, key) as unknown;
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
      },
    });
  });
}

describe('accumulatedTransformOf', () => {
  it('composes an element\'s own and its ancestors\' scale and rotate', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    outer.append(inner);
    document.body.append(outer);
    styles(new Map([[outer, { scale: '-1 1' }], [inner, { scale: '2' }]]));
    expect(elementTransformOf(inner)).toEqual([2, 0, 0, 2]);
    expect(accumulatedTransformOf(inner)).toEqual([-2, 0, 0, 2]);
  });

  it('is the identity for an element in no window and for one with no transform', () => {
    const loose = document.implementation.createHTMLDocument('').createElement('div');
    expect(accumulatedTransformOf(loose)).toEqual([1, 0, 0, 1]);
    const plain = document.createElement('div');
    document.body.append(plain);
    expect(accumulatedTransformOf(plain)).toEqual([1, 0, 0, 1]);
  });

  it('reads a half turn as both axes reflected', () => {
    const el = document.createElement('div');
    document.body.append(el);
    styles(new Map([[el, { rotate: '180deg' }]]));
    const [a, , , d] = accumulatedTransformOf(el);
    expect(a).toBeCloseTo(-1, 9);
    expect(d).toBeCloseTo(-1, 9);
  });
});

describe('clientScaleOf under a reflection', () => {
  it('is negative on the axis a mirrored ancestor runs backward, and unchanged in size', () => {
    const outer = document.createElement('div');
    const el = document.createElement('div');
    outer.append(el);
    document.body.append(outer);
    Object.defineProperty(el, 'offsetWidth', { value: 200 });
    Object.defineProperty(el, 'offsetHeight', { value: 100 });
    el.getBoundingClientRect = () => DOMRect.fromRect({ width: 400, height: 200 });
    styles(new Map([[outer, { scale: '-2 2' }]]));
    expect(clientScaleOf(el)).toEqual({ x: -2, y: 2 });
  });
});
