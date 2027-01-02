import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { getOverlay, makeHarness, makeRichHarness, selectChars } from './testing/textEditHarness';

// A face that never finishes loading, so only the hold decides when the overlay shows.
const cssOutlineFaceOutcome = vi.hoisted(() => vi.fn((_family: string, _weight?: number, _style?: string) => new Promise<'loaded' | 'fallback'>(() => {})));
vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  cssOutlineFaceOutcome,
}));

const { useTextEdit } = await import('./useTextEdit');

describe('useTextEdit fontHold', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    cssOutlineFaceOutcome.mockClear();
  });

  it('waits on the face of a run set bold or italic in the node\'s family', () => {
    const h = makeRichHarness({ a: { text: 'abc', runs: [{ text: 'a' }, { text: 'b', bold: true }, { text: 'c', italic: true }] } });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    const variants = cssOutlineFaceOutcome.mock.calls.map(([, weight, style]) => [weight, style]);
    expect(variants).toContainEqual([700, 'normal']);
    expect(variants).toContainEqual([400, 'italic']);
  });

  it('hides the overlay while a face loads by default', () => {
    const h = makeHarness({ a: 'hi' });
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    expect(getOverlay(h.container)!.style.opacity).toBe('0');
  });

  it('shows the overlay at once under a hold of 0', () => {
    const h = makeHarness({ a: 'hi' });
    h.opts.fontHold = 0;
    const { result } = renderHook(() => useTextEdit(h.opts));
    act(() => result.current.startEdit('a'));
    expect(getOverlay(h.container)!.style.opacity).toBe('');
  });

  it('keeps the overlay hidden for the whole of a hold longer than one timer holds', () => {
    vi.useFakeTimers();
    try {
      const h = makeHarness({ a: 'hi' });
      h.opts.fontHold = 2 ** 31;
      const { result } = renderHook(() => useTextEdit(h.opts));
      act(() => result.current.startEdit('a'));
      act(() => { vi.advanceTimersByTime(1); });
      expect(getOverlay(h.container)!.style.opacity).toBe('0');
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits, on an edit moved to another container, on the faces of what the edit holds', () => {
    const h = makeRichHarness({ a: { text: 'abc', runs: [{ text: 'abc' }] } });
    const next = document.createElement('div');
    document.body.appendChild(next);
    const { result, rerender } = renderHook(
      ({ container }: { container: HTMLElement }) => useTextEdit({ ...h.opts, container }),
      { initialProps: { container: h.container } },
    );
    act(() => result.current.startEdit('a'));
    selectChars(getOverlay(h.container)!, 1, 2);
    act(() => result.current.applyStyleToSelection({ fontFamily: 'Carried' }));
    cssOutlineFaceOutcome.mockClear();
    rerender({ container: next });
    expect(cssOutlineFaceOutcome.mock.calls.map(([family]) => family)).toContain('Carried');
  });
});
