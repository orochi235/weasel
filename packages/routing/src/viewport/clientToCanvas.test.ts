import { afterEach, describe, expect, it } from 'vitest';
import { canvasToClient, clientToCanvas, clientToCanvasRect, contentBoxOf, layoutBoxOf, scrolledPlaceOf } from './clientToCanvas';

/** A 200×100 element laid out at client (10, 20), shown at `scale` by an ancestor transform. */
function shown(scale: number, layout = { width: 200, height: 100 }): HTMLElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: Math.round(layout.width) });
  Object.defineProperty(el, 'offsetHeight', { value: Math.round(layout.height) });
  el.getBoundingClientRect = () => ({
    left: 10, top: 20, width: layout.width * scale, height: layout.height * scale,
    right: 10 + layout.width * scale, bottom: 20 + layout.height * scale, x: 10, y: 20, toJSON: () => ({}),
  });
  return el;
}

describe('clientToCanvas under an ancestor transform', () => {
  it("answers in the element's own CSS pixels, not client pixels", () => {
    // A stage at half size: the element's right edge is 100 client px in.
    expect(clientToCanvas(shown(0.5), 110, 70)).toEqual([200, 100]);
  });

  it('round-trips through canvasToClient', () => {
    const el = shown(1.5);
    expect(canvasToClient(el, ...clientToCanvas(el, 70, 50)!)).toEqual([70, 50]);
  });

  it('measures the layout box, not the transformed one', () => {
    expect(layoutBoxOf(shown(2))).toMatchObject({ width: 200, height: 100, scale: { x: 2, y: 2 } });
  });

  it('keeps a fractional width that offsetWidth rounds', () => {
    expect(layoutBoxOf(shown(1, { width: 200.4, height: 100 })).width).toBe(200.4);
  });

  it('keeps a fractional width that offsetWidth rounds under a transform', () => {
    const el = shown(2, { width: 100.4, height: 50 });
    el.style.boxSizing = 'border-box';
    el.style.width = '100.4px';
    document.body.append(el);
    try {
      const box = layoutBoxOf(el);
      expect(box.width).toBeCloseTo(100.4, 9);
      expect(box.scale.x).toBeCloseTo(2, 9);
    } finally {
      el.remove();
    }
  });

  it('maps no client point into a box flattened on either axis', () => {
    expect(clientToCanvasRect({ left: 10, top: 20, scale: { x: 0, y: 1 } }, 60, 60)).toBeNull();
    expect(clientToCanvasRect({ left: 10, top: 20, scale: { x: 1, y: 0 } }, 60, 60)).toBeNull();
    expect(clientToCanvas(shown(0), 60, 60)).toBeNull();
  });

  it('keeps the layout size of an element a transform flattens to nothing', () => {
    const box = layoutBoxOf(shown(0, { width: 300, height: 100 }));
    expect(box).toMatchObject({ width: 300, height: 100, scale: { x: 0, y: 0 } });
  });

  it.each(['content-box', 'border-box'])('keeps a fractional layout size on a flattened axis, sized by its %s', (sizing) => {
    const el = shown(1, { width: 100.5, height: 50.5 });
    const inner = sizing === 'content-box' ? 10 : 0;
    el.style.cssText = `box-sizing: ${sizing}; padding: 5px; width: ${100.5 - inner}px; height: ${50.5 - inner}px`;
    document.body.append(el);
    try {
      el.getBoundingClientRect = () => DOMRect.fromRect({ x: 10, y: 20, width: 0, height: 50.5 });
      expect(layoutBoxOf(el)).toMatchObject({ width: 100.5, height: 50.5, scale: { x: 0, y: 1 } });
      expect(contentBoxOf(el)).toMatchObject({ width: 90.5, height: 40.5 });
      el.getBoundingClientRect = () => DOMRect.fromRect({ x: 10, y: 20, width: 100.5, height: 0 });
      expect(contentBoxOf(el)).toMatchObject({ width: 90.5, height: 40.5, scale: { x: 1, y: 0 } });
    } finally {
      el.remove();
    }
  });

  it('reads an element with no layout size (jsdom) as unscaled', () => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ left: 5, top: 5, width: 50, height: 50 }) as DOMRect;
    expect(clientToCanvas(el, 30, 30)).toEqual([25, 25]);
  });
});

describe('layoutBoxOf', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('keeps the offset sizes an adapter reports when its rect gives only a position', () => {
    const adapter = { offsetWidth: 300, offsetHeight: 150, getBoundingClientRect: () => ({ left: 4, top: 8 }) };
    expect(layoutBoxOf(adapter)).toEqual({ left: 4, top: 8, width: 300, height: 150, scale: { x: 1, y: 1 } });
  });

  it("reads an outermost svg's layout size off its computed style, under an ancestor scale", () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.style.width = '200px';
    svg.style.height = '100px';
    svg.getBoundingClientRect = () => DOMRect.fromRect({ x: 10, y: 20, width: 400, height: 200 });
    document.body.append(svg);
    expect(layoutBoxOf(svg)).toEqual({ left: 10, top: 20, width: 200, height: 100, scale: { x: 2, y: 2 } });
    expect(clientToCanvas(svg, 110, 20)).toEqual([50, 0]);
  });

  it('reads an inner svg element, and an svg whose style gives no length, as unscaled', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    svg.append(rect);
    document.body.append(svg);
    rect.getBoundingClientRect = () => DOMRect.fromRect({ width: 40, height: 20 });
    svg.getBoundingClientRect = () => DOMRect.fromRect({ width: 400, height: 200 });
    expect(layoutBoxOf(rect).scale).toEqual({ x: 1, y: 1 });
    expect(layoutBoxOf(svg).scale).toEqual({ x: 1, y: 1 });
  });
});

describe('contentBoxOf', () => {
  afterEach(() => { document.body.replaceChildren(); });

  /** `shown(scale)` with a 3px border and 5px × 7px padding, layout size including both. In the document, which a
   *  computed style needs. */
  function bordered(scale: number): HTMLElement {
    const el = shown(scale, { width: 200 + 20, height: 100 + 16 });
    el.style.border = '3px solid';
    el.style.padding = '5px 7px';
    document.body.append(el);
    return el;
  }

  it('takes the border and padding off the layout box, scaled as the element is shown', () => {
    expect(contentBoxOf(bordered(2))).toEqual({ left: 30, top: 36, width: 200, height: 100, scale: { x: 2, y: 2 } });
    expect(layoutBoxOf(bordered(2))).toMatchObject({ left: 10, top: 20, width: 220, height: 116 });
  });

  it('is the box clientToCanvas and canvasToClient map against', () => {
    const el = bordered(1);
    expect(clientToCanvas(el, 20, 28)).toEqual([0, 0]);
    expect(canvasToClient(el, 200, 100)).toEqual([220, 128]);
  });

  /** `shown(1)`, 300 × 150, in the document with `border` and client sizes as a scroller reports them. */
  function scroller(client: { width: number; height: number; left?: number; top?: number }, border = '0'): HTMLElement {
    const el = shown(1, { width: 300, height: 150 });
    el.style.border = `${border} solid`;
    for (const [k, v] of Object.entries({
      clientWidth: client.width, clientHeight: client.height, clientLeft: client.left ?? 0, clientTop: client.top ?? 0,
    })) Object.defineProperty(el, k, { value: v });
    document.body.append(el);
    return el;
  }

  it('takes a scrollbar off the side it is drawn on', () => {
    expect(contentBoxOf(scroller({ width: 285, height: 150 }))).toMatchObject({ left: 10, width: 285, height: 150 });
    // Right to left draws the scrollbar on the left, past the border.
    expect(contentBoxOf(scroller({ width: 285, height: 135, left: 15 }))).toMatchObject({ left: 25, width: 285, height: 135 });
  });

  it('maps the origin inside both scrollbar gutters', () => {
    const el = scroller({ width: 270, height: 150, left: 15 });
    expect(contentBoxOf(el)).toMatchObject({ left: 25, width: 270 });
    expect(clientToCanvas(el, 25, 20)).toEqual([0, 0]);
  });

  it('keeps the fractional size of an element with no scrollbar, which whole-px client sizes round', () => {
    const el = shown(1, { width: 300.6, height: 150 });
    el.style.border = '1px solid';
    // 298.6 rounded: the offset and client sizes differ by the borders' 2 px and a rounding, no scrollbar.
    for (const [k, v] of Object.entries({ clientWidth: 299, clientHeight: 148, clientLeft: 1, clientTop: 1 })) {
      Object.defineProperty(el, k, { value: v });
    }
    document.body.append(el);
    const box = contentBoxOf(el);
    expect(box.width).toBeCloseTo(298.6, 9);
    expect(box.height).toBe(148);
  });

  it('reads an object that is not an element as having no inset', () => {
    const box = { getBoundingClientRect: () => ({ left: 5, top: 6, width: 50, height: 40 }) };
    expect(contentBoxOf(box)).toEqual({ left: 5, top: 6, width: 50, height: 40, scale: { x: 1, y: 1 } });
  });
});

describe('scrolledPlaceOf', () => {
  it("answers in the scroller's own px, scrolled and inside its border, whatever scale an ancestor draws it at", () => {
    const scroller = shown(2);
    for (const [k, v] of Object.entries({ scrollTop: 30, scrollLeft: 5, clientTop: 1, clientLeft: 1 })) Object.defineProperty(scroller, k, { value: v });
    const row = { getBoundingClientRect: () => DOMRect.fromRect({ x: 30, y: 60, width: 40, height: 20 }) };
    expect(scrolledPlaceOf(row, scroller)).toEqual({ x: 14, y: 49 });
  });
});

describe('clientToCanvasRect', () => {
  it("divides out a layout box's scale, and maps a bare rect unscaled", () => {
    expect(clientToCanvasRect(layoutBoxOf(shown(2)), 50, 60)).toEqual([20, 20]);
    expect(clientToCanvasRect({ left: 10, top: 20 }, 50, 60)).toEqual([40, 40]);
  });
});
