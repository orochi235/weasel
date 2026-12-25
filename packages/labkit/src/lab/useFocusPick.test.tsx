import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import { useFocusPick } from './useFocusPick';

const record = (id: string) =>
  ({ id, instrumentName: 'T', config: {}, state: {}, view: null }) as unknown as TrialRecord;

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('useFocusPick', () => {
  it('picks from a frame that took focus only in the lab holding it', () => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="a"><section data-trial-id="t1"><iframe title="f"></iframe></section></div>
      <div id="b"><section data-trial-id="t1"></section></div>`;
    const store = createLabStore();
    store.setState({ trials: [record('t1')] });
    const pickA = vi.fn();
    const pickB = vi.fn();
    const a = document.getElementById('a') as HTMLElement;
    const b = document.getElementById('b') as HTMLElement;
    renderHook(() => {
      useFocusPick(a, store, pickA);
      useFocusPick(b, store, pickB);
    });
    (document.querySelector('iframe') as HTMLIFrameElement).focus();
    act(() => {
      window.dispatchEvent(new Event('blur'));
      vi.runAllTimers();
    });
    expect(pickA).toHaveBeenCalledWith('t1');
    expect(pickB).not.toHaveBeenCalled();
  });
});
