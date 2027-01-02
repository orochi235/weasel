import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTextEdit } from './useTextEdit';
import type { UseTextEditReturn } from './textEditTypes';
import { getOverlay, makeHarness } from './testing/textEditHarness';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('useTextEdit — an edit ends only itself', () => {
  it('leaves open an edit the commit\'s change callback starts', () => {
    const h = makeHarness({ a: 'hi', b: 'yo' });
    let edit: () => UseTextEditReturn = () => { throw new Error('unrendered'); };
    h.opts.onChange = (id, e) => {
      h.texts[id] = e.text;
      if (id === 'a') edit().startEdit('b');
    };
    const { result } = renderHook(() => useTextEdit(h.opts));
    edit = () => result.current;
    act(() => result.current.startEdit('a'));
    getOverlay(h.container)!.textContent = 'hello';
    act(() => result.current.commitEdit());
    expect(h.texts.a).toBe('hello');
    expect(result.current.editingId).toBe('b');
    expect(getOverlay(h.container)!.textContent).toBe('yo');
  });

  it('ignores a blur from the old overlay once another edit has opened', () => {
    const h = makeHarness({ a: 'hi', b: 'yo' });
    const control = document.createElement('button');
    document.body.appendChild(control);
    h.opts.onStart = (id) => { if (id === 'b') control.focus(); };
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    expect(document.activeElement).toBe(getOverlay(h.container));
    act(() => result.current.startEdit('b'));
    expect(result.current.editingId).toBe('b');
    expect(getOverlay(h.container)!.textContent).toBe('yo');
  });

  it('keeps the edit open and committable when the host\'s write throws', () => {
    const h = makeHarness({ a: 'hi' });
    let refuse = true;
    h.opts.onChange = (id, e) => {
      if (refuse) throw new Error('refused');
      h.texts[id] = e.text;
    };
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    getOverlay(h.container)!.textContent = 'hello';
    expect(() => act(() => result.current.commitEdit())).toThrow('refused');
    expect(result.current.editingId).toBe('a');
    refuse = false;
    act(() => result.current.commitEdit());
    expect(h.texts.a).toBe('hello');
    expect(result.current.editingId).toBeNull();
  });

  it('keeps the draft when deciding whether to save plain text throws', () => {
    const h = makeHarness({ a: 'hi' });
    let refuse = false;
    h.opts.isPlain = () => {
      if (refuse) throw new Error('unavailable');
      return false;
    };
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    getOverlay(h.container)!.textContent = 'hello';
    refuse = true;
    expect(() => act(() => result.current.commitEdit())).toThrow('unavailable');
    refuse = false;
    act(() => result.current.commitEdit());
    expect(h.texts.a).toBe('hello');
  });

  it('opens a canceled and reopened edit from the node\'s text, though its container changed in the same batch', () => {
    const h = makeHarness({ a: 'hi' });
    const next = document.createElement('div');
    document.body.appendChild(next);
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container } },
    );
    act(() => result.current.startEdit('a'));
    getOverlay(h.container)!.textContent = 'hello';
    act(() => {
      result.current.cancelEdit();
      result.current.startEdit('a');
      rerender({ container: next });
    });
    expect(result.current.editingId).toBe('a');
    expect(getOverlay(next)!.textContent).toBe('hi');
  });
});
