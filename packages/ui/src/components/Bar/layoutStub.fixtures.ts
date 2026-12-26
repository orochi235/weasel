import { vi } from 'vitest';

/** How a stub lays an element out: its untransformed size and offsets, and where its border box sits on screen, which
 *  a transform may move apart from them. Null for an element with no layout box, as under `display: none`. */
export interface StubBox {
  width: number;
  height: number;
  left?: number;
  top?: number;
  /** The box on screen, where a transform moves it off its layout box. Default: the layout box. */
  shown?: { left: number; top: number; width: number; height: number };
}

const rectOf = ({ left, top, width, height }: { left: number; top: number; width: number; height: number }): DOMRect =>
  ({ x: left, y: top, left, top, right: left + width, bottom: top + height, width, height, toJSON: () => {} }) as DOMRect;

/**
 * Stubs jsdom's layout, which lays nothing out, from `boxOf`: every element's offset size and offsets, its box on
 * screen and its client rects. Spied, so `vi.restoreAllMocks()` puts the real ones back.
 */
export function stubLayout(boxOf: (el: Element) => StubBox | null): void {
  const read = (el: Element) => boxOf(el);
  const prop = (key: 'offsetWidth' | 'offsetHeight' | 'offsetLeft' | 'offsetTop', of: (box: StubBox) => number) =>
    vi.spyOn(HTMLElement.prototype, key, 'get').mockImplementation(function get(this: HTMLElement) {
      const box = read(this);
      return box === null ? 0 : Math.round(of(box));
    });
  prop('offsetWidth', (box) => box.width);
  prop('offsetHeight', (box) => box.height);
  prop('offsetLeft', (box) => box.left ?? 0);
  prop('offsetTop', (box) => box.top ?? 0);
  const shown = (box: StubBox | null) =>
    box === null ? { left: 0, top: 0, width: 0, height: 0 } : (box.shown ?? { left: box.left ?? 0, top: box.top ?? 0, width: box.width, height: box.height });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(this: Element) {
    return rectOf(shown(read(this)));
  });
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rects(this: Element) {
    const box = read(this);
    return (box === null ? [] : [rectOf(shown(box))]) as unknown as DOMRectList;
  });
}
