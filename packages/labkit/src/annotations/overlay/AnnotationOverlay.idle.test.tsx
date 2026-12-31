/** An overlay whose rail tool makes no marks stays out of the way of the instrument under it, keyboard included. */
import { act, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Harness } from './overlay.fixture';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

describe('an idle annotation overlay', () => {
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

  const box = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('.lk-annotate__input');

  it('is no tab stop while the rail holds a tool that makes no marks', () => {
    const { container, rerender } = render(<Harness toolId="rect" />);
    act(() => {
      vi.advanceTimersByTime(64);
    });
    expect(box(container)?.tabIndex).toBe(0);
    rerender(<Harness toolId="pointer" />);
    expect(box(container)?.hasAttribute('tabindex')).toBe(false);
  });

  it('gives up focus when its tool goes idle, so its keymap no longer hears keys', () => {
    const { container, rerender } = render(<Harness toolId="rect" />);
    act(() => {
      vi.advanceTimersByTime(64);
    });
    const input = box(container);
    act(() => input?.focus());
    expect(document.activeElement).toBe(input);
    rerender(<Harness toolId="pointer" />);
    expect(document.activeElement).not.toBe(input);
  });
});
