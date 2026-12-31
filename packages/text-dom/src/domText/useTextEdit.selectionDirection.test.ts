/** A selection made right to left stays one through every rewrite of the overlay, so Shift+Left keeps growing it. */
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTextEdit } from '../useTextEdit';
import { charOffsetToDomPosition } from './domRuns';
import { readSelectionOffsets } from './overlaySelection';
import { getOverlay, makeRichHarness, pressKey } from '../testing/textEditHarness';

/** Select `[start, end)` of `overlay` with the focus at `start`, as Shift+Left does. */
function selectBackward(overlay: HTMLElement, start: number, end: number): void {
  const a = charOffsetToDomPosition(overlay, start)!;
  const b = charOffsetToDomPosition(overlay, end)!;
  window.getSelection()!.setBaseAndExtent(b.node, b.offset, a.node, a.offset);
}

/** Where the DOM selection's focus is, as a character offset. */
function focusAt(overlay: HTMLElement): number {
  const { focusNode, focusOffset, anchorNode, anchorOffset } = window.getSelection()!;
  const at = readSelectionOffsets(overlay)!;
  const atFocus = charOffsetToDomPosition(overlay, at.start)!;
  if (focusNode === anchorNode && focusOffset === anchorOffset) return at.start;
  return focusNode === atFocus.node && focusOffset === atFocus.offset ? at.start : at.end;
}

function open(isEditorChrome?: (el: Element) => boolean) {
  const h = makeRichHarness({ a: { text: 'abcdef', runs: [{ text: 'abcdef' }] } });
  h.opts.isEditorChrome = isEditorChrome;
  const hook = renderHook(() => useTextEdit(h.opts));
  act(() => hook.result.current.startEdit('a'));
  return { hook, el: getOverlay(h.container)! };
}

describe('useTextEdit — the direction of a selection', () => {
  it('reads and publishes a selection made right to left as backward', () => {
    const { hook, el } = open();
    act(() => selectBackward(el, 1, 4));
    expect(readSelectionOffsets(el)).toEqual({ start: 1, end: 4, backward: true });
    act(() => { document.dispatchEvent(new Event('selectionchange')); });
    expect(hook.result.current.selection).toEqual({ start: 1, end: 4, backward: true });
  });

  it('keeps the focus at the start through Cmd+B', () => {
    const { el } = open();
    selectBackward(el, 1, 4);
    act(() => pressKey(el, 'b', { meta: true }));
    expect(readSelectionOffsets(el)).toEqual({ start: 1, end: 4, backward: true });
    expect(focusAt(el)).toBe(1);
  });

  it('keeps it through a restyle from a control that took focus', () => {
    const button = document.createElement('button');
    document.body.append(button);
    const { hook, el } = open((node) => node === button);
    selectBackward(el, 1, 4);
    act(() => { document.dispatchEvent(new Event('selectionchange')); });
    act(() => button.focus());
    act(() => hook.result.current.applyStyleToSelection({ italic: true }));
    expect(document.activeElement === el || el.contains(document.activeElement)).toBe(true);
    expect(focusAt(el)).toBe(1);
    button.remove();
  });

  it('puts a backward selection back as one on undo', () => {
    const { el } = open();
    selectBackward(el, 1, 4);
    act(() => pressKey(el, 'b', { meta: true }));
    act(() => pressKey(el, 'z', { ctrl: true }));
    expect(readSelectionOffsets(el)).toEqual({ start: 1, end: 4, backward: true });
    expect(focusAt(el)).toBe(1);
  });
});
