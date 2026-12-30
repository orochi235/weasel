import { afterEach, expect, it, vi } from 'vitest';
import { trackFramePointers } from './framePointers';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** A borderless frame drawn at (`left`, `top`), unscaled, in a body. */
function framed(left: number, top: number, shadow = false) {
  const body = document.body.appendChild(document.createElement('div'));
  const parent = shadow ? body.attachShadow({ mode: 'open' }) : body;
  const frame = parent.appendChild(document.createElement('iframe'));
  frame.style.border = '0';
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, top, 200, 100));
  Object.defineProperty(frame, 'offsetWidth', { value: 200 });
  Object.defineProperty(frame, 'offsetHeight', { value: 100 });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('jsdom gave the frame no document');
  return { body, frame, doc };
}

const event = (type: string, x = 0, y = 0) =>
  new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });

it.each([false, true])(
  'tracks an existing frame without an outer pointerover (shadow: %s)',
  (shadow) => {
    const { body, doc } = framed(10, 20, shadow);
    const seen = vi.fn();
    const off = trackFramePointers(body, seen);
    try {
      doc.body.dispatchEvent(event('pointermove', 5, 5));
      expect(seen).toHaveBeenCalledWith({ x: 15, y: 25 });
    } finally {
      off();
    }
  },
);

it('detaches a removed frame and follows it when reinserted', async () => {
  const { body, frame, doc } = framed(10, 20);
  const seen = vi.fn();
  const off = trackFramePointers(body, seen);
  try {
    frame.remove();
    await Promise.resolve();
    doc.body.dispatchEvent(event('pointermove', 5, 5));
    expect(seen).not.toHaveBeenCalled();
    body.append(frame);
    await Promise.resolve();
    frame.contentDocument?.body.dispatchEvent(event('pointermove', 5, 5));
    expect(seen).toHaveBeenCalledWith({ x: 15, y: 25 });
  } finally {
    off();
  }
});

it('lets go of a frame when detached', () => {
  const { body, frame, doc } = framed(0, 0);
  const seen: unknown[] = [];
  const off = trackFramePointers(body, (p) => seen.push(p));
  frame.dispatchEvent(event('pointerover'));
  off();
  doc.body.dispatchEvent(event('pointermove', 5, 5));
  expect(seen).toEqual([]);
});
