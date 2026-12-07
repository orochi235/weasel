/** A target whose element leaves while its declaration stays takes its input box with it. */
import { act, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { Harness } from './overlay.fixture';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
    setTimeout(() => cb(0), 16),
  );
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const boxOf = (container: HTMLElement, id: string) =>
  container.querySelector(`.lk-annotate__input[data-annotation-target="${id}"]`);

it("drops a target's input box when its element unmounts, and puts it back when the element returns", () => {
  const { container, rerender } = render(<Harness />);
  act(() => {
    vi.advanceTimersByTime(64);
  });
  expect(boxOf(container, 'pane:a')).not.toBeNull();

  rerender(<Harness hideA />);
  act(() => {
    vi.advanceTimersByTime(64);
  });
  expect(boxOf(container, 'pane:a')).toBeNull();
  expect(boxOf(container, 'pane:b')).not.toBeNull();

  rerender(<Harness />);
  act(() => {
    vi.advanceTimersByTime(64);
  });
  expect(boxOf(container, 'pane:a')).not.toBeNull();
});
