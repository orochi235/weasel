import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStoryShow } from './storyShow';

describe('useStoryShow', () => {
  it('answers a show asked for in the same batch as another holder’s release', async () => {
    const host = document.createElement('div');
    const { result } = renderHook(() => useStoryShow(host, false));
    let first: (() => void) | undefined;
    await act(async () => {
      first = await result.current.show();
    });
    expect(result.current.live).toBe(true);
    let second: Promise<() => void> | undefined;
    act(() => {
      first!();
      second = result.current.show();
    });
    const answered = await Promise.race([second!.then(() => true), new Promise((r) => setTimeout(() => r(false), 50))]);
    expect(answered).toBe(true);
  });
});
