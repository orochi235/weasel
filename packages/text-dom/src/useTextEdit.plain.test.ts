import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useTextEdit } from './useTextEdit';
import { appendChar, getOverlay, makeRichHarness, pressKey, selectChars } from './testing/textEditHarness';

afterEach(cleanup);

/** An open edit of `a`, whose text is plain, beside `b`, whose text is not. */
function open(id: 'a' | 'b') {
  const h = makeRichHarness({ a: { text: 'hello' }, b: { text: 'hello' } });
  h.opts.isPlain = (of) => of === 'a';
  const { result } = renderHook(() => useTextEdit(h.opts));
  act(() => result.current.startEdit(id));
  return { h, result, overlay: getOverlay(h.container)! };
}

function send(overlay: HTMLElement, inputType: string, html = ''): InputEvent {
  const ev = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
  const data: Record<string, string> = { 'text/html': html, 'text/plain': 'plain' };
  if (html !== '') Object.defineProperty(ev, 'dataTransfer', { value: { getData: (type: string) => data[type] ?? '' } });
  act(() => { overlay.dispatchEvent(ev); });
  return ev;
}

describe('useTextEdit on plain text', () => {
  it('declines a shortcut and a control, over a range and at a caret, and writes the text alone', () => {
    const { h, result, overlay } = open('a');
    selectChars(overlay, 0, 5);
    let key: KeyboardEvent;
    act(() => { key = pressKey(overlay, 'b', { meta: true }); });
    // Taken all the same, or the browser would make the text bold itself.
    expect(key!.defaultPrevented).toBe(true);
    act(() => result.current.applyStyleToSelection({ italic: true, fontSize: 30 }));
    expect(overlay.querySelector('[data-run]')).toBeNull();
    selectChars(overlay, 5, 5);
    act(() => result.current.toggleStyle('underline'));
    expect(result.current.pendingStyle).toEqual({});
    appendChar(overlay, '!');
    act(() => result.current.commitEdit());
    expect(h.textCommits).toEqual([{ id: 'a', text: 'hello!' }]);
    expect(h.runCommits).toEqual([]);
  });

  it('takes a styled paste as its text, and refuses the browser\'s own formatting', () => {
    const { h, result, overlay } = open('a');
    selectChars(overlay, 0, 5);
    send(overlay, 'insertFromPaste', '<b>bold</b> <i>word</i>');
    expect(send(overlay, 'formatBold').defaultPrevented).toBe(true);
    act(() => result.current.commitEdit());
    expect(h.textCommits).toEqual([{ id: 'a', text: 'bold word' }]);
    expect(h.runCommits).toEqual([]);
  });

  it('styles any other node as before', () => {
    const { h, result, overlay } = open('b');
    selectChars(overlay, 0, 5);
    act(() => { pressKey(overlay, 'b', { meta: true }); });
    act(() => result.current.commitEdit());
    expect(h.runCommits).toEqual([{ id: 'b', runs: [{ text: 'hello', bold: true }] }]);
  });
});
