import { describe, expect, it, beforeEach, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { Suspense, createElement, startTransition, useState } from 'react';
import { Hang } from '@weasel-js/react/testing/abandonRender';
import { useTextEdit } from './useTextEdit';
import { makeHarness, getOverlay, appendChar, pressKey, seedPlainOverlay } from './testing/textEditHarness';

describe('useTextEdit — the caret an edit opens with', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('publishes a numeric caret as a collapsed selection there', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a', { caret: 3 }));
    expect(result.current.selection).toEqual({ start: 3, end: 3 });
  });

  it('clamps a caret past the text to its end', () => {
    const h = makeHarness({ a: 'hi' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a', { caret: 99 }));
    expect(result.current.selection).toEqual({ start: 2, end: 2 });
  });
});

describe('useTextEdit — an edit that changed nothing writes nothing', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('opening and closing leaves the text alone, trailing newline included', () => {
    const h = makeHarness({ a: 'abc\n' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    act(() => result.current.commitEdit());
    expect(h.commits).toEqual([]);
    expect(h.texts.a).toBe('abc\n');
  });

  it('writes nothing when undo takes text ending in a break back to how it opened', () => {
    const h = makeHarness({ a: 'ab\n' });
    const onChange = vi.fn();
    h.opts.onChange = onChange;
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    act(() => { pressKey(overlay, 'b', { ctrl: true }); });
    act(() => { pressKey(overlay, 'z', { ctrl: true }); });
    act(() => result.current.commitEdit());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not call `commit` either', () => {
    const h = makeHarness({ a: 'hi' });
    const commit = vi.fn();
    h.opts.onChange = commit;
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    act(() => result.current.commitEdit());
    expect(commit).not.toHaveBeenCalled();
  });

  it('writes nothing when the text was changed and changed back', () => {
    const h = makeHarness({ a: 'hi' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    overlay.textContent = 'hello';
    overlay.textContent = 'hi';
    act(() => result.current.commitEdit());
    expect(h.commits).toEqual([]);
  });

  it('still writes an edit that changed the text', () => {
    const h = makeHarness({ a: 'hi' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    getOverlay(h.container)!.textContent = 'hello';
    act(() => result.current.commitEdit());
    expect(h.commits).toEqual([{ id: 'a', text: 'hello' }]);
  });
});

describe('useTextEdit', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('starts with no editing id and no overlay', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    expect(result.current.editingId).toBeNull();
    expect(getOverlay(h.container)).toBeNull();
  });

  it('startEdit mounts an overlay seeded with the current text', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container);
    expect(overlay).not.toBeNull();
    expect(overlay?.textContent).toBe('hello');
    expect(result.current.isEditing('a')).toBe(true);
  });

  it('commit() writes the overlay text back via setText and tears down', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'goodbye');
    act(() => result.current.commitEdit());
    expect(h.commits).toEqual([{ id: 'a', text: 'goodbye' }]);
    expect(result.current.editingId).toBeNull();
    expect(getOverlay(h.container)).toBeNull();
  });

  it('cancelEdit tears down without calling setText', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'goodbye');
    act(() => result.current.cancelEdit());
    expect(h.commits).toEqual([]);
    expect(getOverlay(h.container)).toBeNull();
  });

  it('Enter (no shift) commits via the overlay keydown handler', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'edited');
    act(() => {
      overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    expect(h.commits).toEqual([{ id: 'a', text: 'edited' }]);
  });

  it('leaves Enter and Escape to an open IME composition', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'edited');
    for (const key of ['Enter', 'Escape']) {
      const composing = new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true, cancelable: true });
      // Safari reports the confirming key with `isComposing` already false.
      const safari = new KeyboardEvent('keydown', { key, keyCode: 229, bubbles: true, cancelable: true });
      act(() => { overlay.dispatchEvent(composing); overlay.dispatchEvent(safari); });
      expect(composing.defaultPrevented).toBe(false);
      expect(safari.defaultPrevented).toBe(false);
    }
    expect(h.commits).toEqual([]);
    expect(result.current.editingId).toBe('a');
  });

  it('Escape cancels via the overlay keydown handler', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'edited');
    act(() => {
      overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(h.commits).toEqual([]);
    expect(result.current.editingId).toBeNull();
  });

  it("Escape commits instead when the editor's escape is 'commit'", () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit({ ...h.opts, escape: 'commit' }));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'edited');
    act(() => {
      overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(h.commits).toEqual([{ id: 'a', text: 'edited' }]);
    expect(result.current.editingId).toBeNull();
  });

  it('blur commits the current overlay contents', () => {
    const h = makeHarness({ a: 'hello' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    seedPlainOverlay(overlay, 'on blur');
    act(() => {
      overlay.dispatchEvent(new FocusEvent('blur'));
    });
    expect(h.commits).toEqual([{ id: 'a', text: 'on blur' }]);
  });

  it('does nothing when container is null', () => {
    const h = makeHarness({ a: 'hello' });
    const opts = { ...h.opts, container: null };
    const { result } = renderHook(() => useTextEdit(opts));
    act(() => result.current.startEdit('a'));
    expect(getOverlay(document.body)).toBeNull();
    expect(result.current.editingId).toBe('a');
  });

  it('mounts the overlay when the container arrives after the edit started', () => {
    const h = makeHarness({ a: 'hello' });
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement | null }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: null as HTMLElement | null } },
    );
    act(() => result.current.startEdit('a'));
    expect(getOverlay(h.container)).toBeNull();
    rerender({ container: h.container });
    expect(getOverlay(h.container)?.textContent).toBe('hello');
  });
});

describe('useTextEdit — abandoned renders', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('commits through the committed options, not an abandoned render\'s', async () => {
    const h = makeHarness({ a: 'hi' });
    const setB = vi.fn();
    let api: ReturnType<typeof useTextEdit> | null = null;
    let abandon: () => void = () => {};
    function Host(): ReturnType<typeof createElement> {
      const [b, setB2] = useState(false);
      abandon = () => setB2(true);
      api = useTextEdit(b ? { ...h.opts, setText: setB } : h.opts);
      return createElement(Suspense, { fallback: null }, createElement(Hang, { hang: b }));
    }
    render(createElement(Host));
    act(() => api!.startEdit('a'));
    act(() => { startTransition(() => abandon()); });
    const el = getOverlay(h.container)!;
    appendChar(el, '!');
    await act(async () => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(setB).not.toHaveBeenCalled();
    expect(h.commits).toEqual([{ id: 'a', text: 'hi!' }]);
  });
});

describe('useTextEdit — ending an edit and restarting it in one dispatch', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('opens a fresh overlay after a commit, so what is typed next is committed', () => {
    const h = makeHarness({ a: 'ab' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, 'c');
    act(() => {
      result.current.commitEdit();
      result.current.startEdit('a');
    });
    expect(h.texts.a).toBe('abc');
    const el = getOverlay(h.container)!;
    expect(el.textContent).toBe('abc');
    appendChar(el, 'd');
    act(() => result.current.commitEdit());
    expect(h.texts.a).toBe('abcd');
  });

  it('opens a fresh overlay from the node after a cancel, dropping the canceled text', () => {
    const h = makeHarness({ a: 'ab' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, 'x');
    act(() => {
      result.current.cancelEdit();
      result.current.startEdit('a');
    });
    expect(getOverlay(h.container)!.textContent).toBe('ab');
    expect(result.current.editingId).toBe('a');
  });
});

describe('useTextEdit — a handler bound before the edit opened', () => {
  it('commits the open edit when a startEdit from an earlier render opens another', () => {
    const h = makeHarness({ a: 'hello', b: 'world' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    const staleStart = result.current.startEdit;
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, '!');
    act(() => staleStart('b'));
    expect(h.texts.a).toBe('hello!');
    expect(result.current.editingId).toBe('b');
  });
});
