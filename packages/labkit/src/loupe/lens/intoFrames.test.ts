import { afterEach, describe, expect, it, vi } from 'vitest';

import { intoFrames } from './intoFrames';

function frameAt(
  box: { left: number; top: number; width: number; height: number },
  offset: { w: number; h: number },
) {
  const frame = document.createElement('iframe');
  document.body.append(frame);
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
    expect(intoFrames(frame, 110, 45)).toEqual({ el: inner, x: 100, y: 50 });
    expect(hit).toHaveBeenCalledWith(100, 50);
  });

  it('maps a uniformly scaled frame by its scale', () => {
    const { frame, inner } = frameAt(
      { left: 0, top: 0, width: 100, height: 50 },
      { w: 200, h: 100 },
    );
    expect(intoFrames(frame, 50, 25)).toEqual({ el: inner, x: 100, y: 50 });
  });
});
