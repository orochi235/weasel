import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { TextStyle } from '@weasel-js/text';
import { useTextEdit } from '../useTextEdit';
import type { UseTextEditReturn } from '../textEditTypes';
import { readSelectionOffsets } from './overlaySelection';
import { domToRuns } from './domRuns';
import {
  appendChar, dispatchBeforeInput, getOverlay, makeRichHarness, placeCaretAtChar, pressKey, selectChars, selectCharsAndSettle,
} from '../testing/textEditHarness';

describe('useTextEdit — a container that changes mid-edit', () => {
  it('moves the open edit to the new container with what was typed, its selection, and its node style', () => {
    const styles: Record<string, TextStyle> = { a: { fontSize: 16, underline: true } };
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    h.opts.getStyle = (id) => styles[id];
    const setStyle = vi.fn((id: string, style: TextStyle) => { styles[id] = style; });
    h.opts.setStyle = setStyle;
    const onEnd = vi.fn();
    const next = document.createElement('div');
    document.body.appendChild(next);
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement }) => useTextEdit({ ...h.opts, container, onEnd }),
      { initialProps: { container: h.container } },
    );
    act(() => result.current.startEdit('a'));
    const first = getOverlay(h.container)!;
    selectChars(first, 4, 7);
    act(() => { pressKey(first, 'u', { meta: true }); });
    appendChar(first, '!');
    selectChars(first, 1, 3);

    rerender({ container: next });
    const moved = getOverlay(next)!;
    expect(getOverlay(h.container)).toBeNull();
    expect(moved.textContent).toBe('one two!');
    expect(readSelectionOffsets(moved)).toEqual({ start: 1, end: 3 });
    expect(result.current.editingId).toBe('a');
    expect(result.current.nodeStyle).toEqual({ fontSize: 16 });
    expect(onEnd).not.toHaveBeenCalled();

    act(() => result.current.commitEdit());
    expect(setStyle).toHaveBeenCalledWith('a', { fontSize: 16 });
    expect(h.runCommits[0].runs).toEqual([{ text: 'one ', underline: true }, { text: 'two!' }]);
    next.remove();
  });

  it('reports the node style it holds while it waits with no container, and none once it ends', () => {
    const styles: Record<string, TextStyle> = { a: { fontSize: 16, underline: true } };
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    h.opts.getStyle = (id) => styles[id];
    h.opts.setStyle = vi.fn((id: string, style: TextStyle) => { styles[id] = style; });
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    const first = getOverlay(h.container)!;
    selectChars(first, 4, 7);
    act(() => { pressKey(first, 'u', { meta: true }); });

    rerender({ container: null });
    expect(result.current.editingId).toBe('a');
    expect(result.current.nodeStyle).toEqual({ fontSize: 16 });
    expect(result.current.effectiveStyle?.underline).toBeFalsy();

    act(() => result.current.cancelEdit());
    expect(result.current.nodeStyle).toBeNull();
  });

  it('moves the open edit with its undo history and the style armed at its caret', () => {
    const h = makeRichHarness({ a: { text: 'ab', runs: [{ text: 'ab' }] } });
    const next = document.createElement('div');
    document.body.appendChild(next);
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container } },
    );
    act(() => result.current.startEdit('a', { caret: 'end' }));
    const first = getOverlay(h.container)!;
    placeCaretAtChar(first, 2);
    act(() => { dispatchBeforeInput(first, 'c'); });
    act(() => { pressKey(first, 'b', { meta: true }); });

    rerender({ container: next });
    const moved = getOverlay(next)!;
    expect(result.current.pendingStyle).toEqual({ bold: true });
    act(() => { dispatchBeforeInput(moved, 'X'); });
    expect(domToRuns(moved)).toEqual([{ text: 'abc' }, { text: 'X', bold: true }]);
    act(() => { pressKey(moved, 'z', { ctrl: true }); });
    act(() => { pressKey(moved, 'z', { ctrl: true }); });
    expect(domToRuns(moved)).toEqual([{ text: 'ab' }]);
    next.remove();
  });

  it('commits what an edit carried while it had no container', () => {
    const styles: Record<string, TextStyle> = { a: { fontSize: 16, underline: true } };
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    h.opts.getStyle = (id) => styles[id];
    h.opts.setStyle = (id, style) => { styles[id] = style; };
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    const first = getOverlay(h.container)!;
    selectChars(first, 4, 7);
    act(() => { pressKey(first, 'u', { meta: true }); });
    appendChar(first, '!');
    rerender({ container: null });
    act(() => result.current.commitEdit());
    expect(result.current.editingId).toBeNull();
    expect(styles.a).toEqual({ fontSize: 16 });
    expect(h.runCommits[0].runs).toEqual([{ text: 'one ', underline: true }, { text: 'two!' }]);
  });

  it('opens a later edit of the same node from the node, not from an edit canceled while it had no container', () => {
    const h = makeRichHarness({ a: { text: 'hello', runs: [{ text: 'hello' }] } });
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, '!');
    rerender({ container: null });
    act(() => result.current.cancelEdit());
    rerender({ container: h.container });
    act(() => result.current.startEdit('a'));
    expect(getOverlay(h.container)!.textContent).toBe('hello');
  });
  it('opens an edit of the same node committed and reopened in one handler from the node, not the carried edit', () => {
    const h = makeRichHarness({ a: { text: 'hello', runs: [{ text: 'hello' }] } });
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, '!');
    rerender({ container: null });
    act(() => { result.current.commitEdit(); result.current.startEdit('a'); });
    expect(h.runCommits).toHaveLength(1);
    h.data.a = { text: 'fresh', runs: [{ text: 'fresh' }] };
    rerender({ container: h.container });
    expect(getOverlay(h.container)!.textContent).toBe('fresh');
    act(() => result.current.commitEdit());
    expect(h.runCommits).toHaveLength(1);
  });
});

it('leaves editor chrome focused when the text overlay moves', async () => {
  const h = makeRichHarness({ a: { text: 'abc', runs: [{ text: 'abc' }] } });
  const input = document.createElement('input');
  const next = document.createElement('div');
  document.body.append(input, next);
  const { result, rerender } = renderHook(
    ({ container }) => useTextEdit({ ...h.opts, container, isEditorChrome: (el) => el === input }),
    { initialProps: { container: h.container } },
  );
  act(() => result.current.startEdit('a'));
  await selectCharsAndSettle(getOverlay(h.container)!, 1, 2);
  act(() => input.focus());
  rerender({ container: next });
  expect(document.activeElement).toBe(input);
  expect(result.current.selection).toMatchObject({ start: 1, end: 2 });
  input.remove();
  next.remove();
});

it.each([true, false])('opens in a new container at the caret asked for while it had none, focused before: %s', async (focused) => {
  const h = makeRichHarness({ a: { text: 'abc', runs: [{ text: 'abc' }] } });
  const input = document.createElement('input');
  const next = document.createElement('div');
  document.body.append(input, next);
  const { result, rerender } = renderHook(
    ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container, isEditorChrome: (el) => el === input }),
    { initialProps: { container: h.container as HTMLElement | null } },
  );
  act(() => result.current.startEdit('a', { caret: 1 }));
  await selectCharsAndSettle(getOverlay(h.container)!, 1, 1);
  act(() => result.current.applyStyleToSelection({ bold: true }));
  if (!focused) act(() => input.focus());

  rerender({ container: null });
  act(() => result.current.startEdit('a', { caret: 'end' }));
  rerender({ container: next });
  const overlay = getOverlay(next)!;
  expect(document.activeElement).toBe(overlay);
  expect(readSelectionOffsets(overlay)).toEqual({ start: 3, end: 3 });
  expect(result.current.selection).toEqual({ start: 3, end: 3 });
  expect(result.current.pendingStyle).toEqual({});

  selectChars(overlay, 0, 2);
  rerender({ container: h.container });
  expect(readSelectionOffsets(getOverlay(h.container)!)).toEqual({ start: 0, end: 2 });
  input.remove();
  next.remove();
});

describe('useTextEdit — what an edit publishes while it waits with no container', () => {
  function waiting() {
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    const next = document.createElement('div');
    document.body.appendChild(next);
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    return { overlay: getOverlay(h.container)!, next, edit: () => result.current, move: (container: HTMLElement | null) => rerender({ container }) };
  }

  it('keeps a selected word and its styling', async () => {
    const { overlay, next, edit, move } = waiting();
    await selectCharsAndSettle(overlay, 0, 3);
    act(() => edit().applyStyleToSelection({ bold: true }));
    for (const container of [null, next]) {
      move(container);
      expect(edit().selection).toEqual({ start: 0, end: 3 });
      expect(edit().rangeStyle).toMatchObject({ bold: true });
      expect(edit().effectiveStyle).toMatchObject({ bold: true });
    }
  });

  it('keeps the style armed at the caret', async () => {
    const { overlay, next, edit, move } = waiting();
    await selectCharsAndSettle(overlay, 7, 7);
    act(() => edit().applyStyleToSelection({ bold: true }));
    for (const container of [null, next]) {
      move(container);
      expect(edit().selection).toEqual({ start: 7, end: 7 });
      expect(edit().pendingStyle).toEqual({ bold: true });
    }
    act(() => { dispatchBeforeInput(getOverlay(next)!, '!'); });
    expect(domToRuns(getOverlay(next)!)).toEqual([{ text: 'one two' }, { text: '!', bold: true }]);
  });

  it.each(['cancelEdit', 'commitEdit'] as const)('clears both when %s ends the edit, and arms nothing in the next', async (end) => {
    const { overlay, next, edit, move } = waiting();
    await selectCharsAndSettle(overlay, 7, 7);
    act(() => edit().applyStyleToSelection({ bold: true }));
    move(null);
    act(() => edit()[end]());
    expect(edit().selection).toBeNull();
    expect(edit().rangeStyle).toBeNull();
    expect(edit().pendingStyle).toEqual({});
    act(() => edit().startEdit('a', { caret: 'end' }));
    move(next);
    act(() => { dispatchBeforeInput(getOverlay(next)!, '!'); });
    expect(domToRuns(getOverlay(next)!)).toEqual([{ text: 'one two!' }]);
  });
});

it('publishes nothing of one edit in the first render of the next', () => {
  const h = makeRichHarness({ a: { text: 'one', runs: [{ text: 'one' }] }, b: { text: 'two' } });
  h.opts.getStyle = (id) => (id === 'a' ? { fontSize: 16, underline: true } : { fontSize: 16 });
  h.opts.setStyle = () => {};
  const seen: UseTextEditReturn[] = [];
  const { result } = renderHook(() => {
    const edit = useTextEdit(h.opts);
    useLayoutEffect(() => { if (edit.editingId === 'b') seen.push(edit); });
    return edit;
  });
  act(() => result.current.startEdit('a', { caret: 'end' }));
  act(() => result.current.applyStyleToSelection({ underline: false, bold: true }));
  expect(result.current.pendingStyle).toMatchObject({ bold: true });
  expect(result.current.nodeStyle).toEqual({ fontSize: 16 });
  act(() => result.current.startEdit('b'));
  expect(seen[0]).toMatchObject({ selection: null, rangeStyle: null, pendingStyle: {}, nodeStyle: null });
  expect(seen[0].effectiveStyle).toMatchObject({ fontSize: 16, bold: false });
  expect(result.current.selection).toEqual({ start: 0, end: 3 });
});

describe('useTextEdit — a container switched from inside onInput', () => {
  /** An edit of `ab` whose host moves it to another container, synchronously, from its first `onInput`. */
  function switching() {
    const h = makeRichHarness({ a: { text: 'ab', runs: [{ text: 'ab' }] } });
    const next = document.createElement('div');
    document.body.appendChild(next);
    let switched = false;
    const { result } = renderHook(() => {
      const [container, setContainer] = useState<HTMLElement>(h.container);
      return useTextEdit({
        ...h.opts,
        container,
        onInput: () => {
          if (switched) return;
          switched = true;
          flushSync(() => setContainer(next));
        },
      });
    });
    act(() => result.current.startEdit('a', { caret: 'end' }));
    const moved = () => getOverlay(next)!;
    const undo = () => act(() => { pressKey(moved(), 'z', { ctrl: true }); });
    return { first: getOverlay(h.container)!, moved, undo, edit: () => result.current, done: () => next.remove() };
  }

  it('carries the step of the keystroke that moved it', () => {
    const { first, moved, undo, done } = switching();
    placeCaretAtChar(first, 2);
    act(() => { dispatchBeforeInput(first, 'c'); });
    expect(moved().textContent).toBe('abc');
    undo();
    expect(domToRuns(moved())).toEqual([{ text: 'ab' }]);
    done();
  });

  it('carries the step of the restyle that moved it', () => {
    const { first, moved, undo, edit, done } = switching();
    selectChars(first, 0, 1);
    act(() => edit().toggleStyle('bold'));
    expect(domToRuns(moved())).toEqual([{ text: 'a', bold: true }, { text: 'b' }]);
    undo();
    expect(domToRuns(moved())).toEqual([{ text: 'ab' }]);
    done();
  });

  it('carries the step of the paste that moved it', () => {
    const { first, moved, undo, done } = switching();
    placeCaretAtChar(first, 2);
    const ev = new InputEvent('beforeinput', { inputType: 'insertFromPaste', bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'dataTransfer', { value: { getData: (type: string) => (type === 'text/plain' ? 'X' : '') } });
    act(() => { first.dispatchEvent(ev); });
    expect(moved().textContent).toBe('abX');
    undo();
    expect(domToRuns(moved())).toEqual([{ text: 'ab' }]);
    done();
  });
});
