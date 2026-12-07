import { afterEach, expect, it, vi } from 'vitest';
import { trackFramePointers } from './framePointers';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** A frame drawn at (`left`, `top`), unscaled, in a body. */
function framed(left: number, top: number) {
  const body = document.body.appendChild(document.createElement('div'));
  const frame = body.appendChild(document.createElement('iframe'));
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, top, 200, 100));
  Object.defineProperty(frame, 'offsetWidth', { value: 200 });
  Object.defineProperty(frame, 'offsetHeight', { value: 100 });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('jsdom gave the frame no document');
  return { body, frame, doc };
}

const event = (type: string, x = 0, y = 0) =>
  new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });

it('reports moves in a frame the pointer entered, in the outer client px, until it moves over anything else', () => {
  const { body, frame, doc } = framed(10, 20);
  const seen: { x: number; y: number }[] = [];
  const off = trackFramePointers(body, (p) => seen.push(p));
  doc.body.dispatchEvent(event('pointermove', 5, 5));
  expect(seen).toEqual([]);
  frame.dispatchEvent(event('pointerover'));
  doc.body.dispatchEvent(event('pointermove', 5, 5));
  expect(seen).toEqual([{ x: 15, y: 25 }]);
  body.dispatchEvent(event('pointerover'));
  doc.body.dispatchEvent(event('pointermove', 6, 6));
  expect(seen).toHaveLength(1);
  off();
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
