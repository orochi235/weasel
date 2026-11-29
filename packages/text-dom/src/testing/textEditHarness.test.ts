import { expect, it } from 'vitest';
import { dispatchBeforeInput, makeHarness, makeRichHarness } from './textEditHarness';

it('keeps a node whose id names an Object.prototype member as an entry of its own', () => {
  const h = makeRichHarness({});
  expect(h.opts.getText('constructor')).toBe('');
  h.opts.setText!('__proto__', 'x');
  expect(h.opts.getText('__proto__')).toBe('x');
  expect(Object.keys(h.data)).toEqual(['__proto__']);
});

it('keeps a plain node whose id names an Object.prototype member as an entry of its own', () => {
  const h = makeHarness({});
  expect(h.opts.getText('constructor')).toBe('');
  h.opts.setText!('__proto__', 'x');
  expect(h.opts.getText('__proto__')).toBe('x');
  expect(h.opts.getScreenPose('__proto__')).not.toBeNull();
});

it('types over a selection that spans the whole overlay, as a browser would', () => {
  const overlay = document.createElement('div');
  overlay.innerHTML = '<span data-run="">abc</span>';
  document.body.appendChild(overlay);
  const range = document.createRange();
  range.selectNodeContents(overlay);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  dispatchBeforeInput(overlay, 'x');
  expect(overlay.textContent).toBe('x');
  overlay.remove();
});
