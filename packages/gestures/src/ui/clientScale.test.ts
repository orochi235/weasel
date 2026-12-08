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

  it('reads an axis a given rect leaves out as unscaled', () => {
    expect(clientScaleOf(shown(2), { width: 400 })).toEqual({ x: 2, y: 1 });
  });
});
