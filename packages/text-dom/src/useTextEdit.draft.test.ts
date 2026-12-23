import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { TextStyle } from '@weasel-js/text';
import { useTextEdit } from './useTextEdit';
import {
  appendChar, getOverlay, makeHarness, makeRichHarness, placeCaretAtChar, pressKey, selectChars,
} from './testing/textEditHarness';

describe('useTextEdit — onInput', () => {
  it("reports the overlay's text on each input, and writes nothing until the commit", () => {
    const h = makeHarness({ a: 'hi' });
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    appendChar(overlay, '!');
    appendChar(overlay, '?');
    expect(onInput.mock.calls).toEqual([['a', { text: 'hi!' }], ['a', { text: 'hi!?' }]]);
    expect(h.commits).toEqual([]);
  });

  it('carries the runs when the node has some', () => {
    const h = makeRichHarness({ a: { text: 'a b', runs: [{ text: 'a ' }, { text: 'b', bold: true }] } });
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    appendChar(getOverlay(h.container)!, 'c');
    expect(onInput).toHaveBeenLastCalledWith('a', { text: 'a bc', runs: [{ text: 'a ' }, { text: 'bc', bold: true }] });
  });

  it('reports a restyled range with no keystroke', () => {
    const h = makeRichHarness({ a: { text: 'abcd', runs: [{ text: 'abcd' }] } });
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    selectChars(overlay, 0, 2);
    act(() => { pressKey(overlay, 'b', { meta: true }); });
    expect(onInput).toHaveBeenLastCalledWith('a', { text: 'abcd', runs: [{ text: 'ab', bold: true }, { text: 'cd' }] });
  });

  it("reports a rewritten node style with the runs, as a commit would write it", () => {
    const styles: Record<string, TextStyle> = { a: { fontSize: 16, underline: true } };
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    h.opts.getStyle = (id) => styles[id];
    h.opts.setStyle = (id, style) => { styles[id] = style; };
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    selectChars(overlay, 4, 7);
    act(() => { pressKey(overlay, 'u', { meta: true }); });
    expect(onInput).toHaveBeenLastCalledWith('a', {
      text: 'one two',
      runs: [{ text: 'one ', underline: true }, { text: 'two' }],
      style: { fontSize: 16 },
    });
  });

  it('reports a restyle that lowers a node flag and sets more besides once', () => {
    const styles: Record<string, TextStyle> = { a: { fontSize: 16, underline: true } };
    const h = makeRichHarness({ a: { text: 'one two', runs: [{ text: 'one two' }] } });
    h.opts.getStyle = (id) => styles[id];
    h.opts.setStyle = (id, style) => { styles[id] = style; };
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    selectChars(getOverlay(h.container)!, 4, 7);
    act(() => result.current.applyStyleToSelection({ underline: false, bold: true }));
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onInput.mock.calls[0]![1].runs).toEqual([{ text: 'one ', underline: true }, { text: 'two', bold: true }]);
  });

  it('reports nothing for a restyle that changes nothing', () => {
    const h = makeRichHarness({ a: { text: 'abcd', runs: [{ text: 'ab', bold: true }, { text: 'cd' }] } });
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    selectChars(getOverlay(h.container)!, 0, 2);
    act(() => result.current.applyStyleToSelection({ bold: true }));
    expect(onInput).not.toHaveBeenCalled();
  });

  it('reports nothing for styling armed at a collapsed caret', () => {
    const h = makeRichHarness({ a: { text: 'abcd', runs: [{ text: 'abcd' }] } });
    const onInput = vi.fn();
    const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
    act(() => result.current.startEdit('a'));
    const overlay = getOverlay(h.container)!;
    placeCaretAtChar(overlay, 2);
    act(() => { pressKey(overlay, 'b', { meta: true }); });
    expect(onInput).not.toHaveBeenCalled();
  });

  describe('carries only what the configured writers save', () => {
    function boldFirstWord(configure: (h: ReturnType<typeof makeRichHarness>) => void) {
      const h = makeRichHarness({ a: { text: 'one two' } });
      configure(h);
      const onInput = vi.fn();
      const { result } = renderHook(() => useTextEdit({ ...h.opts, onInput }));
      act(() => result.current.startEdit('a'));
      const overlay = getOverlay(h.container)!;
      selectChars(overlay, 0, 3);
      act(() => { pressKey(overlay, 'b', { meta: true }); });
      return { h, onInput, overlay, commit: () => act(() => result.current.commitEdit()) };
    }
    const runs = [{ text: 'one', bold: true }, { text: ' two' }];

    it('sends and writes nothing for a bolded word with setText alone, and the text alone once it changes', () => {
      const plain = (h: ReturnType<typeof makeRichHarness>) => { delete h.opts.setRuns; };
      const styled = boldFirstWord(plain);
      expect(styled.onInput).not.toHaveBeenCalled();
      styled.commit();
      expect(styled.h.textCommits).toEqual([]);

      const typed = boldFirstWord(plain);
      appendChar(typed.overlay, '!');
      expect(typed.onInput.mock.calls).toEqual([['a', { text: 'one two!' }]]);
      typed.commit();
      expect(typed.h.textCommits).toEqual([{ id: 'a', text: 'one two!' }]);
    });

    it('sends the runs with setRuns', () => {
      const { h, onInput, commit } = boldFirstWord(() => {});
      expect(onInput.mock.calls).toEqual([['a', { text: 'one two', runs }]]);
      commit();
      expect(h.runCommits).toEqual([{ id: 'a', runs }]);
    });

    it('sends the runs with onChange', () => {
      const onChange = vi.fn();
      const { onInput, commit } = boldFirstWord((h) => { delete h.opts.setRuns; h.opts.onChange = onChange; });
      expect(onInput.mock.calls).toEqual([['a', { text: 'one two', runs }]]);
      commit();
      expect(onChange.mock.calls).toEqual([['a', { text: 'one two', runs }]]);
    });
  });
});
