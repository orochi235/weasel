import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClockDemo } from '../ClockDemo';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ClockDemo', () => {
  it('advances while playing and holds still at a rate of 0', () => {
    const queued = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      queued.set(nextId, cb);
      return nextId++;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { queued.delete(id); });
    let now = 0;
    const step = (ms: number): void => {
      now += ms;
      const due = [...queued.values()];
      queued.clear();
      act(() => { for (const cb of due) cb(now); });
    };
    const inPass = () => Number.parseInt(screen.getByTestId('in-pass').textContent!, 10);

    render(<ClockDemo />);
    for (let i = 0; i < 10; i++) step(50);
    const played = inPass();
    expect(played).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('radio', { name: '0×' }));
    for (let i = 0; i < 10; i++) step(50);
    expect(inPass()).toBe(played);
  });

  it('holds the thumb at the end of the pass when it reaches the right end', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    render(<ClockDemo />);
    fireEvent.click(screen.getByRole('radio', { name: '0×' }));
    const thumb = screen.getByRole('slider', { name: 'Time in pass' });
    fireEvent.keyDown(thumb, { key: 'End' });
    fireEvent.keyDown(thumb, { key: 'End' });
    expect(screen.getByTestId('pass').textContent).toBe('0');
    expect(screen.getByTestId('in-pass').textContent).toBe('3000 ms');
  });
});
