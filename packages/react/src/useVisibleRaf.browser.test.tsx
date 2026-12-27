/** jsdom renders nothing, so only a browser can say that a target has no box. */
import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useVisibleRaf } from './useVisibleRaf';

afterEach(cleanup);

const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
};

it('runs no frame for a target in a display:none pane until the pane shows', async () => {
  const frame = vi.fn();
  function Host({ shown }: { shown: boolean }) {
    const target = useRef<HTMLDivElement>(null);
    const loop = useVisibleRaf(frame, { target });
    useLayoutEffect(() => loop.request(), [loop]);
    return <div style={{ display: shown ? 'block' : 'none' }}><div ref={target} style={{ width: 20, height: 20 }} /></div>;
  }
  const { rerender } = render(<Host shown={false} />);
  await act(() => frames(3));
  expect(frame).not.toHaveBeenCalled();
  rerender(<Host shown />);
  await expect.poll(() => frame.mock.calls.length).toBe(1);
});
