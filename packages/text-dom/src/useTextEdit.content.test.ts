import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTextEdit } from './useTextEdit';
import type { TextEditContent } from './textEditTypes';
import { appendChar, getOverlay, makeHarness, makeRichHarness, pressKey, selectChars } from './testing/textEditHarness';

/** What each `onContent` call of `h`'s hook read. */
function watched(h: { opts: Parameters<typeof useTextEdit>[0] }) {
  const seen: TextEditContent[] = [];
  const onEnd = vi.fn();
  h.opts.onContent = (_id, read) => { seen.push(read()); };
  h.opts.onEnd = onEnd;
  const { result } = renderHook(() => useTextEdit(h.opts));
  return { seen, onEnd, result };
}

const textOf = (c: TextEditContent): string => c.runs.map((r) => r.text).join('');

describe("useTextEdit — an edit's content", () => {
  it('reports what the edit holds as it opens, and after a key, a styling, and an undo', () => {
    const h = makeRichHarness({ a: { text: 'ab' } });
    const w = watched(h);
    act(() => w.result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    expect(w.seen.map(textOf)).toEqual(['ab']);
    appendChar(overlay, 'c');
    expect(textOf(w.seen.at(-1)!)).toBe('abc');
    act(() => {
      selectChars(overlay, 0, 1);
      w.result.current.toggleStyle('bold');
    });
    expect(w.seen.at(-1)!.runs).toEqual([{ text: 'a', bold: true }, { text: 'bc' }]);
    act(() => { pressKey(overlay, 'z', { ctrl: true }); });
    expect(textOf(w.seen.at(-1)!)).toBe('abc');
    expect(w.seen.at(-1)!.runs.some((r) => r.bold)).toBe(false);
  });

  it('writes content into the open edit, which a commit then saves, and undoes it in one step', () => {
    const h = makeRichHarness({ a: { text: 'ab' } });
    const { result } = watched(h);
    act(() => result.current.startEdit('a'));
    const next: TextEditContent = {
      runs: [{ text: 'new ' }, { text: 'text', bold: true }], selection: { start: 8, end: 8 }, style: null,
    };
    act(() => { expect(result.current.writeContent(next)).toBe(true); });
    expect(getOverlay(h.container)!.textContent).toBe('new text');
    act(() => { pressKey(getOverlay(h.container)!, 'z', { ctrl: true }); });
    expect(getOverlay(h.container)!.textContent).toBe('ab');
    act(() => { result.current.writeContent(next); });
    act(() => result.current.commitEdit());
    expect(h.data.a).toEqual({ text: 'new text', runs: next.runs });
  });

  it('writes nothing with no edit open, and leaves an edit given what it holds as it was', () => {
    const h = makeHarness({ a: 'ab' });
    const { seen, result } = watched(h);
    const same: TextEditContent = { runs: [{ text: 'ab' }], selection: { start: 1, end: 1 }, style: null };
    expect(result.current.writeContent(same)).toBe(false);
    act(() => result.current.startEdit('a'));
    act(() => { expect(result.current.writeContent(same)).toBe(true); });
    expect(seen).toHaveLength(1);
    expect(result.current.selection).toEqual({ start: 1, end: 1 });
    act(() => result.current.commitEdit());
    expect(result.current.writeContent(same)).toBe(false);
    expect(h.commits).toEqual([]);
  });

  it('keeps the caret on an empty last line through a write', () => {
    const h = makeHarness({ a: 'ab' });
    const { seen, result } = watched(h);
    act(() => result.current.startEdit('a'));
    act(() => { result.current.writeContent({ runs: [{ text: 'ab\n' }], selection: { start: 3, end: 3 }, style: null, holder: true }); });
    expect(seen.at(-1)).toMatchObject({ holder: true, selection: { start: 3, end: 3 } });
    expect(textOf(seen.at(-1)!)).toBe('ab\n');
    act(() => result.current.commitEdit());
    expect(h.texts.a).toBe('ab\n');
  });

  it('says whether an edit was committed or canceled', () => {
    const h = makeHarness({ a: 'ab', b: 'cd' });
    const { onEnd, result } = watched(h);
    act(() => result.current.startEdit('a'));
    act(() => result.current.cancelEdit());
    act(() => result.current.startEdit('a'));
    act(() => result.current.startEdit('b'));
    act(() => { pressKey(getOverlay(h.container)!, 'Enter'); });
    expect(onEnd.mock.calls).toEqual([['a', 'cancel'], ['a', 'commit'], ['b', 'commit']]);
  });
});
