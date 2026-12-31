/**
 * The overlay's own undo: a restyle, an armed character, and the node style a flag rewrite holds are each a step,
 * typing at one caret is one step, and each step puts the selection back as it stood. Real keys against Chromium's
 * stack are in `overlayHistory.browser.test.tsx`.
 */
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { TextStyle } from '@weasel-js/text';
import { useTextEdit } from '../useTextEdit';
import { domToRuns } from './domRuns';
import { readSelectionOffsets } from './overlaySelection';
import {
  dispatchBeforeInput, getOverlay, makeRichHarness, placeCaretAndSettle, placeCaretAtChar, pressKey, selectChars,
} from '../testing/textEditHarness';

/** Mod+Z and Shift+Mod+Z off an Apple platform, which jsdom is not. */
const undo = (el: HTMLElement) => act(() => { pressKey(el, 'z', { ctrl: true }); });
const redo = (el: HTMLElement) => act(() => { pressKey(el, 'z', { ctrl: true, shift: true }); });

function open(text: string, style: TextStyle = {}) {
  const h = makeRichHarness({ a: { text, runs: [{ text }] } });
  h.opts.getStyle = () => ({ fontSize: 16, ...style });
  h.opts.onChange = (id, edit) => { h.data[id] = { text: edit.text, runs: edit.runs }; };
  const hook = renderHook(() => useTextEdit(h.opts));
  act(() => hook.result.current.startEdit('a', { caret: 0 }));
  return { h, hook, el: getOverlay(h.container)! };
}

describe('useTextEdit — undo inside the edit', () => {
  it('takes a restyle back and puts the range it styled back under the selection', () => {
    const { hook, el } = open('abcd');
    selectChars(el, 1, 3);
    act(() => hook.result.current.toggleStyle('bold'));
    expect(domToRuns(el)).toEqual([{ text: 'a' }, { text: 'bc', bold: true }, { text: 'd' }]);
    placeCaretAtChar(el, 4);
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'abcd' }]);
    expect(readSelectionOffsets(el)).toEqual({ start: 1, end: 3 });
    expect(hook.result.current.selection).toEqual({ start: 1, end: 3 });
    redo(el);
    expect(domToRuns(el)).toEqual([{ text: 'a' }, { text: 'bc', bold: true }, { text: 'd' }]);
  });

  it('undoes typing at one caret as one step, and what was typed before a restyle after it', () => {
    const { hook, el } = open('ab');
    placeCaretAtChar(el, 2);
    act(() => { dispatchBeforeInput(el, 'c'); dispatchBeforeInput(el, 'd'); });
    selectChars(el, 0, 1);
    act(() => hook.result.current.toggleStyle('italic'));
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'abcd' }]);
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'ab' }]);
    expect(readSelectionOffsets(el)).toEqual({ start: 2, end: 2 });
    act(() => hook.result.current.commitEdit());
  });

  it('starts a new step for what is typed after a style is armed at the caret', () => {
    const { hook, el } = open('ab');
    placeCaretAtChar(el, 2);
    act(() => { dispatchBeforeInput(el, 'c'); });
    act(() => hook.result.current.toggleStyle('bold'));
    act(() => { dispatchBeforeInput(el, 'd'); });
    expect(domToRuns(el)).toEqual([{ text: 'abc' }, { text: 'd', bold: true }]);
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'abc' }]);
    act(() => hook.result.current.commitEdit());
  });

  it('starts a new step for typing after the caret leaves and comes back', async () => {
    const { hook, el } = open('xy');
    placeCaretAtChar(el, 1);
    act(() => { dispatchBeforeInput(el, 'a'); dispatchBeforeInput(el, 'b'); });
    await placeCaretAndSettle(el, 2);
    await placeCaretAndSettle(el, 3);
    act(() => { dispatchBeforeInput(el, 'c'); });
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'xaby' }]);
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'xy' }]);
    act(() => hook.result.current.commitEdit());
  });

  it('keeps typing one step across the selectionchange each keystroke fires', async () => {
    const { hook, el } = open('xy');
    placeCaretAtChar(el, 1);
    act(() => { dispatchBeforeInput(el, 'a'); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    act(() => { dispatchBeforeInput(el, 'b'); });
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'xy' }]);
    act(() => hook.result.current.commitEdit());
  });

  it('undoes a character typed under an armed style', () => {
    const { el } = open('ab');
    placeCaretAtChar(el, 2);
    act(() => { pressKey(el, 'b', { ctrl: true }); });
    act(() => dispatchBeforeInput(el, 'X'));
    expect(domToRuns(el)).toEqual([{ text: 'ab' }, { text: 'X', bold: true }]);
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'ab' }]);
  });

  it('puts back the node style a flag rewrite held, so the commit writes none', () => {
    const { h, hook, el } = open('abcd', { underline: true });
    h.opts.setStyle = () => {};
    selectChars(el, 1, 3);
    act(() => hook.result.current.applyStyleToSelection({ underline: false }));
    expect(hook.result.current.nodeStyle).not.toBeNull();
    undo(el);
    expect(hook.result.current.nodeStyle).toBeNull();
    expect(el.style.textDecoration).toBe('underline');
    let written: unknown = 'nothing';
    h.opts.onChange = (_id, edit) => { written = edit; };
    act(() => hook.result.current.commitEdit());
    expect(written).toBe('nothing');
  });

  it('steps nothing for a styling armed and left unused', () => {
    const { el } = open('ab');
    placeCaretAtChar(el, 2);
    act(() => dispatchBeforeInput(el, 'c'));
    act(() => { pressKey(el, 'b', { ctrl: true }); });
    undo(el);
    expect(domToRuns(el)).toEqual([{ text: 'ab' }]);
  });
});

describe('useTextEdit — undo over a selection and the caret holder', () => {
  const paste = (el: HTMLElement, text: string) => act(() => {
    const ev = new InputEvent('beforeinput', { inputType: 'insertFromPaste', cancelable: true, bubbles: true });
    Object.defineProperty(ev, 'dataTransfer', { value: { getData: (t: string) => (t === 'text/plain' ? text : '') } });
    el.dispatchEvent(ev);
  });
  const shown = (el: HTMLElement) => domToRuns(el).map((r) => r.text).join('');

  it('puts back the blank last line a caret holder held open, and commits none of it', () => {
    const { hook, h, el } = open('ab');
    placeCaretAtChar(el, 2);
    paste(el, 'x\n');
    expect(shown(el)).toBe('abx\n\n');
    selectChars(el, 0, 4);
    paste(el, 'Y');
    expect(shown(el)).toBe('Y');
    undo(el);
    expect(shown(el)).toBe('abx\n\n');
    expect(readSelectionOffsets(el)).toEqual({ start: 0, end: 4 });
    redo(el);
    expect(shown(el)).toBe('Y');
    undo(el);
    expect(shown(el)).toBe('abx\n\n');
    act(() => hook.result.current.commitEdit());
    expect(h.data.a!.text).toBe('abx\n');
  });

  it('adds no holder in putting back text that ended in a break of its own', () => {
    const { hook, h, el } = open('ab\n');
    selectChars(el, 0, 3);
    paste(el, 'Y');
    undo(el);
    expect(shown(el)).toBe('ab\n');
    expect(readSelectionOffsets(el)).toEqual({ start: 0, end: 3 });
    act(() => hook.result.current.commitEdit());
    expect(h.data.a!.text).toBe('ab\n');
  });
});

describe('useTextEdit — undo across drag and drop', () => {
  /** The browser's deletion of the selected `start`–`end`, as a drag takes it out. */
  const dragOut = (el: HTMLElement, start: number, end: number) => act(() => {
    selectChars(el, start, end);
    el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteByDrag', cancelable: true, bubbles: true }));
    const text = el.querySelector('[data-run]')!.firstChild as Text;
    text.deleteData(start, end - start);
    window.getSelection()!.collapse(text, start);
    el.dispatchEvent(new InputEvent('input', { inputType: 'deleteByDrag', bubbles: true }));
  });
  const dropIn = (el: HTMLElement, at: number, text: string) => act(() => {
    placeCaretAtChar(el, at);
    const ev = new InputEvent('beforeinput', { inputType: 'insertFromDrop', cancelable: true, bubbles: true });
    Object.defineProperty(ev, 'dataTransfer', { value: { getData: (t: string) => (t === 'text/plain' ? text : '') } });
    el.dispatchEvent(ev);
  });
  const drop = (el: HTMLElement) => act(() => { el.dispatchEvent(new Event('drop', { bubbles: true })); });
  const shown = (el: HTMLElement) => domToRuns(el).map((r) => r.text).join('');

  it('undoes a move within the overlay as one step', () => {
    const { hook, el } = open('abcd');
    drop(el);
    dragOut(el, 0, 2);
    dropIn(el, 2, 'ab');
    expect(shown(el)).toBe('cdab');
    undo(el);
    expect(shown(el)).toBe('abcd');
    act(() => hook.result.current.commitEdit());
  });

  it('undoes a drag out of the overlay and a later drop into it as two steps', () => {
    const { hook, el } = open('abcd');
    dragOut(el, 0, 2);
    drop(el);
    dropIn(el, 2, 'XY');
    expect(shown(el)).toBe('cdXY');
    undo(el);
    expect(shown(el)).toBe('cd');
    undo(el);
    expect(shown(el)).toBe('abcd');
    act(() => hook.result.current.commitEdit());
  });
});
