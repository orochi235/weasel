import { expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useSessionState } from './sessionState';

it('lets go of what one session published once the next clears it', () => {
  const NONE = { runs: 'none' };
  const publishingRef = { current: 1 };
  const { result } = renderHook(() => useSessionState({ session: publishingRef.current, publishingRef }, NONE));
  const publish = (change: (prev: typeof NONE) => typeof NONE) => act(() => result.current[1](change));
  publish(() => ({ runs: 'a whole document' }));
  publishingRef.current = 2;
  publish(() => NONE);

  publishingRef.current = 1;
  let held: typeof NONE | undefined;
  publish((prev) => { held = prev; return prev; });
  expect(held).toBe(NONE);
});
