import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TrialClockDemo } from '../TrialClockDemo';

// windease lays a lab's tiles out only once something measures them, and jsdom ships no ResizeObserver.
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) { this.#cb = cb; }
    observe(target: Element) {
      this.#cb([{ target, contentRect: { width: 800, height: 600, x: 0, y: 0, top: 0, left: 0 } } as ResizeObserverEntry], this as never);
    }
    unobserve() {}
    disconnect() {}
  });
});
afterEach(cleanup);

const click = (name: string) => act(() => { fireEvent.click(screen.getByRole('button', { name })); });
const has = (name: string) => screen.queryByRole('button', { name }) !== null;
const reverse = () => screen.getByRole('switch', { name: 'Reverse' });
const reversed = () => reverse().getAttribute('aria-checked') === 'true';

describe('TrialClockDemo', () => {
  it('opens playing, and keeps its direction across a pause', () => {
    render(<TrialClockDemo />);
    expect(has('Pause')).toBe(true);
    act(() => { fireEvent.click(reverse()); });
    click('Pause');
    expect(reversed()).toBe(true);
    click('Play');
    expect(has('Pause')).toBe(true);
    expect(reversed()).toBe(true);
  });

  it('turns the direction round while paused without starting the clock', () => {
    render(<TrialClockDemo />);
    click('Pause');
    act(() => { fireEvent.click(reverse()); });
    expect(has('Play')).toBe(true);
    expect(reversed()).toBe(true);
  });
});
