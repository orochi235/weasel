import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useTrialToolSlot } from './useTrialToolSlot';

const MAIN = { select: [{ key: 'v' }] };
const DETAIL = { select: [{ key: 's' }], pen: [{ key: 'p' }] };

function slot() {
  return renderHook(() => useTrialToolSlot('select', () => {}));
}

describe('useTrialToolSlot', () => {
  it.each([
    ['the newer', 'detail', MAIN],
    ['the older', 'main', DETAIL],
  ] as const)("keeps one owner's keys when %s withdraws", (_, leaving, left) => {
    const { result } = slot();
    const owners = { main: {}, detail: {} };
    act(() => result.current.trial.setToolShortcuts(MAIN, owners.main));
    act(() => result.current.trial.setToolShortcuts(DETAIL, owners.detail));
    expect(result.current.chrome.toolShortcuts).toEqual(DETAIL);
    act(() => result.current.trial.setToolShortcuts(undefined, owners[leaving]));
    expect(result.current.chrome.toolShortcuts).toEqual(left);
  });

  it("keeps an owner's place when it reports again, and shows none once every owner withdraws", () => {
    const { result } = slot();
    const main = {};
    const detail = {};
    act(() => result.current.trial.setToolShortcuts(MAIN, main));
    act(() => result.current.trial.setToolShortcuts(DETAIL, detail));
    act(() => result.current.trial.setToolShortcuts({ select: [{ key: 'x' }] }, main));
    expect(result.current.chrome.toolShortcuts).toEqual(DETAIL);
    act(() => result.current.trial.setToolShortcuts(undefined, detail));
    expect(result.current.chrome.toolShortcuts).toEqual({ select: [{ key: 'x' }] });
    act(() => result.current.trial.setToolShortcuts(undefined, main));
    expect(result.current.chrome.toolShortcuts).toBeUndefined();
  });

  it('keeps the chrome as it was when a report reads the same', () => {
    const { result } = slot();
    act(() => result.current.trial.setToolShortcuts({ select: [{ key: 'v' }] }));
    const chrome = result.current.chrome;
    act(() => result.current.trial.setToolShortcuts({ select: [{ key: 'v' }] }));
    expect(result.current.chrome).toBe(chrome);
  });
});
