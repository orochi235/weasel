/** The loop's own handle reaches its frame even when a descendant asks for a frame before the loop's effects run. */
import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { useVisibleRaf, type VisibleRaf } from './useVisibleRaf';

afterEach(cleanup);

function Child({ loop }: { loop: VisibleRaf }) {
  useLayoutEffect(() => { loop.request(); }, [loop]);
  return null;
}

const seen: (VisibleRaf | null)[] = [];

function Parent() {
  // A clock that calls back before returning, as a test clock or a polyfill may.
  const loop = useVisibleRaf((_, self) => { seen.push(self); }, { requestFrame: (cb) => { cb(0); return 1; } });
  return <Child loop={loop} />;
}

it('hands the frame its handle when a child requests one synchronously on mount', () => {
  seen.length = 0;
  render(<Parent />);
  expect(seen).toHaveLength(1);
  expect(seen[0]).not.toBeNull();
  expect(typeof seen[0]?.request).toBe('function');
});
