import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { requireValue } from '../../testing/require';
import { frameViewAt } from '../frameView';
import { applyAffine } from '../placement';
import { intoFrames, outOfFrame } from './intoFrames';

function frameAt(
  box: { left: number; top: number; width: number; height: number },
  offset: { w: number; h: number },
  parent: ParentNode = document.body,
) {
  const frame = document.createElement('iframe');
  frame.style.border = '0';
  parent.append(frame);
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(box.left, box.top, box.width, box.height),
  );
  Object.defineProperty(frame, 'offsetWidth', { value: offset.w });
  Object.defineProperty(frame, 'offsetHeight', { value: offset.h });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('jsdom gave the frame no document');
  const inner = doc.createElement('div');
  doc.body.append(inner);
  const hit = vi.fn<(x: number, y: number) => Element | null>(() => inner);
  doc.elementFromPoint = hit;
  return { frame, inner, hit };
}

describe('intoFrames', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('maps each axis by its own scale in a frame scaled unevenly', () => {
    const { frame, inner, hit } = frameAt(
      { left: 10, top: 20, width: 200, height: 50 },
      { w: 200, h: 100 },
    );
    expect(intoFrames(frame, 110, 45)).toEqual({
      el: inner,
      x: 100,
      y: 50,
    });
    expect(hit).toHaveBeenCalledWith(100, 50);
  });

  it('maps a uniformly scaled frame by its scale', () => {
    const { frame, inner } = frameAt(
      { left: 0, top: 0, width: 100, height: 50 },
      { w: 200, h: 100 },
    );
    expect(intoFrames(frame, 50, 25)).toEqual({
      el: inner,
      x: 100,
      y: 50,
    });
  });

  it('follows a point on a shadow host into its open shadow tree, and into a frame there', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    const { frame, inner } = frameAt(
      { left: 0, top: 0, width: 100, height: 50 },
      { w: 100, h: 50 },
      root,
    );
    root.elementFromPoint = () => frame;
    const at = intoFrames(host, 30, 20);
    expect(at.el).toBe(inner);
    expect([at.x, at.y]).toEqual([30, 20]);
  });

  describe('through a transformed frame', () => {
    /** jsdom parses no transform; the browser's `DOMMatrixReadOnly` reads the `matrix(…)` a computed style gives. */
    class Matrix {
      a: number;
      b: number;
      c: number;
      d: number;
      constructor(css: string) {
        [this.a, this.b, this.c, this.d] = (css.match(/-?[\d.]+/g) ?? []).map(Number) as number[];
      }
    }
    const view = window as { DOMMatrixReadOnly?: unknown };
    let had: unknown;
    beforeEach(() => {
      had = view.DOMMatrixReadOnly;
      view.DOMMatrixReadOnly = Matrix;
    });
    afterEach(() => {
      view.DOMMatrixReadOnly = had;
    });

    it('lands a point near a mirrored frame’s visible left edge near its document’s right edge', () => {
      const { frame, hit } = frameAt(
        { left: 10, top: 20, width: 200, height: 100 },
        { w: 200, h: 100 },
      );
      frame.style.transform = 'matrix(-1, 0, 0, 1, 0, 0)';
      const at = intoFrames(frame, 30, 70);
      expect(hit).toHaveBeenCalledWith(180, 50);
      const view = requireValue(frameViewAt(frame, { x: 30, y: 70 }, document));
      expect(applyAffine(view.map, { x: at.x + 1, y: at.y })).toEqual({ x: 29, y: 70 });
    });

    it('keeps the inner frame’s turned axes through an uneven outer scale', () => {
      const outer = frameAt({ left: 0, top: 0, width: 400, height: 100 }, { w: 200, h: 100 });
      const inner = frameAt(
        { left: 0, top: 0, width: 40, height: 80 },
        { w: 80, h: 40 },
        outer.inner,
      );
      Object.assign(requireValue(outer.inner.ownerDocument.defaultView), {
        DOMMatrixReadOnly: Matrix,
      });
      outer.hit.mockReturnValue(inner.frame);
      inner.frame.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
      const at = intoFrames(outer.frame, 60, 40);
      expect(at).toMatchObject({ el: inner.inner, x: 40, y: 10 });
      const view = requireValue(frameViewAt(inner.frame, { x: 60, y: 40 }, document));
      expect(view.at).toEqual({ x: 40, y: 10 });
      expect(applyAffine(view.map, { x: 41, y: 10 })).toEqual({ x: 60, y: 41 });
      expect(applyAffine(view.map, { x: 40, y: 11 })).toEqual({ x: 58, y: 40 });
    });

    it('turns a point back through a frame rotated a quarter turn inside a scaled ancestor', () => {
      const outer = document.body.appendChild(document.createElement('div'));
      outer.style.transform = 'matrix(2, 0, 0, 2, 0, 0)';
      // 200 × 100, turned clockwise and doubled: drawn 200 wide and 400 tall.
      const { frame, hit } = frameAt(
        { left: 0, top: 0, width: 200, height: 400 },
        { w: 200, h: 100 },
        outer,
      );
      frame.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
      // The frame's top left is drawn at the box's top right; 40 px along its top edge is 80 down from there.
      const at = intoFrames(frame, 200 - 20, 80);
      expect(hit).toHaveBeenCalledWith(40, 10);
      expect(at).toMatchObject({ x: 40, y: 10 });
    });
  });

  it('stops at the host when a shadow hit belongs to another tree', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const sibling = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'open' });
    root.elementFromPoint = () => sibling;
    expect(intoFrames(host, 5, 5).el).toBe(host);
  });

  it('stops at a shadow host its own shadow root answers with', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.elementFromPoint = () => host;
    expect(intoFrames(host, 5, 5).el).toBe(host);
  });
});

describe('intoFrames through nested frames', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('reads the transform on a frame’s ancestor inside another frame’s document', () => {
    const { inner: outerInner } = frameAt(
      { left: 0, top: 0, width: 200, height: 100 },
      { w: 200, h: 100 },
    );
    const view = outerInner.ownerDocument.defaultView as Window & typeof globalThis;
    const seen: Element[] = [];
    const getComputedStyle = view.getComputedStyle.bind(view);
    vi.spyOn(view, 'getComputedStyle').mockImplementation((el: Element) => {
      seen.push(el);
      return getComputedStyle(el);
    });
    const { frame } = frameAt(
      { left: 0, top: 0, width: 100, height: 50 },
      { w: 100, h: 50 },
      outerInner,
    );
    intoFrames(frame, 10, 10);
    expect(seen).toContain(outerInner);
  });
});

describe('outOfFrame', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('undoes the step intoFrames takes into a scaled frame', () => {
    const { frame, hit } = frameAt(
      { left: 10, top: 20, width: 200, height: 50 },
      { w: 200, h: 100 },
    );
    intoFrames(frame, 110, 45);
    const [x, y] = hit.mock.calls[0] as [number, number];
    expect(outOfFrame(frame, x, y)).toEqual({ x: 110, y: 45 });
  });
});
