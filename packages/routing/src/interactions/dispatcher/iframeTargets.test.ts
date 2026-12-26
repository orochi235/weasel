import { afterEach, describe, expect, it } from 'vitest';
import { holdSurface, landedNestedIn, pressedNestedIn } from './dispatchCore';
import { inModalOver } from '@weasel-js/gestures';

/** A same-origin iframe's document, whose elements are another window's `Element`s. */
function frameDocument(): Document {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  return frame.contentDocument!;
}

afterEach(() => { document.body.replaceChildren(); });

describe('dispatcher targets in an iframe', () => {
  it('finds a nested pointer surface holding a press in an iframe document', () => {
    const doc = frameDocument();
    const outer = doc.createElement('div');
    const inner = doc.createElement('div');
    const target = doc.createElement('span');
    doc.body.append(outer);
    outer.append(inner);
    inner.append(target);
    const release = holdSurface(inner, { pointer: true });
    expect(pressedNestedIn(outer, target)).toBe(true);
    let landed = false;
    target.addEventListener('wheel', (e) => { landed = landedNestedIn(outer, e); });
    target.dispatchEvent(new (doc.defaultView!.Event)('wheel', { bubbles: true }));
    expect(landed).toBe(true);
    release();
  });

  it('keeps a key that lands in a modal dialog in an iframe document from the canvas behind it', () => {
    const doc = frameDocument();
    const dialog = doc.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const input = doc.createElement('input');
    dialog.append(input);
    doc.body.append(dialog);
    expect(inModalOver(input, document.createElement('canvas'))).toBe(true);
  });
});

describe('dispatcher targets in an open shadow root', () => {
  it('finds a nested pointer surface inside a shadow root, which the event names by its host', () => {
    const outer = document.createElement('div');
    const host = document.createElement('div');
    outer.append(host);
    document.body.append(outer);
    const inner = document.createElement('div');
    const target = document.createElement('span');
    inner.append(target);
    host.attachShadow({ mode: 'open' }).append(inner);
    const release = holdSurface(inner, { pointer: true });
    let pressed = false;
    let landed = false;
    outer.addEventListener('pointerdown', (e) => {
      expect(e.target).toBe(host);
      pressed = pressedNestedIn(outer, e.composedPath()[0] ?? null);
      landed = landedNestedIn(outer, e);
    });
    target.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(pressed).toBe(true);
    expect(landed).toBe(true);
    release();
  });
});
