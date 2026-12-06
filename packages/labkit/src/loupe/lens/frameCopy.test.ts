import { afterEach, describe, expect, it, vi } from 'vitest';
import { framedRootAt } from './frameCopy';

/** An iframe under `parent` drawn at its own size from (0, 0), whose document's hit test answers `inner`. */
function frameIn(parent: ParentNode) {
  const frame = document.createElement('iframe');
  parent.append(frame);
  frame.getBoundingClientRect = () => new DOMRect(0, 0, 100, 50);
  Object.defineProperty(frame, 'offsetWidth', { value: 100 });
  Object.defineProperty(frame, 'offsetHeight', { value: 50 });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('jsdom gave the frame no document');
  const inner = doc.createElement('p');
  doc.body.append(inner);
  doc.elementFromPoint = () => inner;
  return { frame, doc };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('framedRootAt', () => {
  it('finds the document of a frame inside an open shadow root, from its host', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const { frame, doc } = frameIn(shadow);
    shadow.elementFromPoint = () => frame;
    const framed = framedRootAt(host, { x: 30, y: 20 });
    expect(framed?.root).toBe(doc.documentElement);
    expect(framed?.frame).toBe(frame);
  });

  it('answers null for an element that leads into no frame', () => {
    const el = document.body.appendChild(document.createElement('div'));
    expect(framedRootAt(el, { x: 30, y: 20 })).toBeNull();
  });
});
