import { runsToPlainText } from '@weasel-js/text';
import { domToRuns } from '../domText/domRuns';

import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { readSelectionOffsets } from '../domText/overlaySelection';
import { useTextEdit } from '../useTextEdit';
import {
  appendChar, dispatchBeforeInput, getOverlay, makeHarness, makeRichHarness, makeTrackingHarness, placeCaretAtChar, pressKey, selectChars,
} from './textEditHarness';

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

it('selects source offsets across a line break in an iframe', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  try {
    const doc = iframe.contentDocument!;
    const overlay = doc.body.appendChild(doc.createElement('div'));
    selectChars(overlay, 0, 0);
    expect(doc.getSelection()?.anchorNode).toBe(overlay);
    overlay.innerHTML = 'a<br>bc';
    selectChars(overlay, 2, 3);
    expect(doc.getSelection()?.toString()).toBe('b');
    dispatchBeforeInput(overlay, 'x');
    expect(overlay.innerHTML).toBe('a<br>xc');
  } finally {
    iframe.remove();
  }
});

it('refuses to type into a selection outside the overlay', () => {
  const overlay = document.body.appendChild(document.createElement('div'));
  const other = document.body.appendChild(document.createElement('div'));
  other.textContent = 'outside';
  try {
    const selection = document.getSelection()!;
    selection.selectAllChildren(other);
    expect(() => dispatchBeforeInput(overlay, 'x')).toThrow('selection inside the overlay');
    expect(other.textContent).toBe('outside');
  } finally {
    overlay.remove();
    other.remove();
  }
});

it('appends source text after an atomic small-caps stand-in', () => {
  const overlay = document.createElement('div');
  overlay.innerHTML = '<span data-shows="SS"><span>ẞ</span><span>SS</span></span>';
  document.body.appendChild(overlay);
  appendChar(overlay, 'x');
  expect(runsToPlainText(domToRuns(overlay))).toBe('ẞx');
  overlay.remove();
});

it('selects backward from a start past the end', () => {
  const overlay = document.body.appendChild(document.createElement('div'));
  overlay.textContent = 'abcd';
  selectChars(overlay, 3, 1);
  expect(readSelectionOffsets(overlay)).toEqual({ start: 1, end: 3, backward: true });
  overlay.remove();
});

it('appends as a keystroke: the armed style applies and onInput hears it', () => {
  const h = makeRichHarness({ a: { text: 'ab' } });
  const onInput = vi.fn();
  const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
  act(() => result.current.startEdit('a'));
  const overlay = getOverlay(h.container)!;
  placeCaretAtChar(overlay, 2);
  act(() => { pressKey(overlay, 'b', { meta: true }); });
  appendChar(overlay, 'c');
  expect(onInput.mock.calls).toEqual([['a', { text: 'abc', runs: [{ text: 'ab' }, { text: 'c', bold: true }] }]]);
});

it('reopens an edit committed through the tracking harness with what it wrote', () => {
  const h = makeTrackingHarness([{ text: 'ab', bold: true }], { fontSize: 16 });
  const { result } = renderHook(() => useTextEdit(h.opts));
  act(() => result.current.startEdit('a'));
  appendChar(getOverlay(h.container)!, 'c');
  act(() => result.current.commitEdit());
  expect(h.runCommits).toEqual([{ id: 'a', runs: [{ text: 'abc', bold: true }] }]);
  act(() => result.current.startEdit('a'));
  expect(domToRuns(getOverlay(h.container)!)).toEqual([{ text: 'abc', bold: true }]);
});
