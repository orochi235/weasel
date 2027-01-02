import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { useEnterAnimation, useExitAnimation } from './overlayAnimation';

class FakeTransition {
  playState: AnimationPlayState = 'running';
  readonly finished = new Promise<never>(() => {});
  constructor(private readonly endTime: number) {}
  get effect() {
    return { getComputedTiming: () => ({ endTime: this.endTime }) };
  }
  cancel = vi.fn(() => {
    this.playState = 'idle';
  });
}

/** Gives jsdom's elements `getAnimations`, answering `running` without canceled animations. */
function animate(running: (el: Element) => FakeTransition[]): void {
  vi.stubGlobal('CSSTransition', FakeTransition);
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value(this: HTMLElement) {
      return running(this).filter((a) => a.playState !== 'idle');
    },
  });
}

afterEach(() => {
  cleanup();
  delete (HTMLElement.prototype as Partial<HTMLElement>).getAnimations;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function Exiting({ open }: { open: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { exiting } = useExitAnimation(ref, open);
  return <div ref={ref} data-testid="overlay" data-exiting={exiting || undefined} />;
}

describe('useExitAnimation', () => {
  it('ends the exit without waiting on an animation that repeats forever', () => {
    const spinner = new FakeTransition(Infinity);
    animate(() => [spinner]);
    const view = render(<Exiting open />);
    view.rerender(<Exiting open={false} />);
    expect(view.getByTestId('overlay').hasAttribute('data-exiting')).toBe(false);
  });
});

function Entering({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const entering = useEnterAnimation(ref, ready);
  return <div ref={ref} data-testid="overlay" data-entering={entering || undefined} />;
}

describe('useEnterAnimation', () => {
  it('cancels a transition from before placement, and leaves the one the entry styles start', () => {
    const placing = new FakeTransition(200);
    const entry = new FakeTransition(200);
    animate((el) => (el.hasAttribute('data-entering') ? [placing, entry] : [placing]));
    const view = render(<Entering ready={false} />);
    view.rerender(<Entering ready />);
    expect(placing.cancel).toHaveBeenCalled();
    expect(entry.cancel).not.toHaveBeenCalled();
    expect(view.getByTestId('overlay').hasAttribute('data-entering')).toBe(true);
  });
});

it('cancels pre-placement transitions from the overlay document', () => {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  const frame = iframe.contentDocument!.defaultView!;
  class FrameTransition extends FakeTransition {}
  const placing = new FrameTransition(200);
  vi.stubGlobal('CSSTransition', class {});
  Object.defineProperty(frame, 'CSSTransition', { value: FrameTransition });
  Object.defineProperty(frame.HTMLElement.prototype, 'getAnimations', { value: () => [placing] });
  const view = render(<Entering ready={false} />, { container: frame.document.body.appendChild(frame.document.createElement('div')) });
  view.rerender(<Entering ready />);
  expect(placing.cancel).toHaveBeenCalled();
  view.unmount();
  iframe.remove();
});

it('does not wait for an animation that was already running before exit', () => {
  const highlight = new FakeTransition(2000);
  animate(() => [highlight]);
  const view = render(<Exiting open />);
  view.rerender(<Exiting open={false} />);
  expect(view.getByTestId('overlay').hasAttribute('data-exiting')).toBe(false);
});

it('waits for a finite animation started by the exit styles', () => {
  const highlight = new FakeTransition(2000);
  const exit = new FakeTransition(100);
  animate((el) => el.hasAttribute('data-exiting') ? [highlight, exit] : [highlight]);
  const view = render(<Exiting open />);
  view.rerender(<Exiting open={false} />);
  expect(view.getByTestId('overlay').hasAttribute('data-exiting')).toBe(true);
});

it('waits for a paused animation resumed by the exit styles', () => {
  const exit = new FakeTransition(200);
  animate((el) => {
    exit.playState = el.hasAttribute('data-exiting') ? 'running' : 'paused';
    return [exit];
  });
  const view = render(<Exiting open />);
  view.rerender(<Exiting open={false} />);
  expect(view.getByTestId('overlay')).toHaveAttribute('data-exiting');
});

it('does not wait for a highlight already running before placement', () => {
  const highlight = new FakeTransition(2000);
  animate(() => [highlight]);
  vi.stubGlobal('CSSTransition', class {});
  const view = render(<Entering ready={false} />);
  view.rerender(<Entering ready />);
  expect(view.getByTestId('overlay')).not.toHaveAttribute('data-entering');
});

it('releases an exit animation paused after closing starts', () => {
  vi.useFakeTimers();
  const exit = new FakeTransition(200);
  animate((el) => el.hasAttribute('data-exiting') ? [exit] : []);
  const view = render(<Exiting open />);
  view.rerender(<Exiting open={false} />);
  expect(view.getByTestId('overlay')).toHaveAttribute('data-exiting');
  exit.playState = 'paused';
  act(() => vi.advanceTimersByTime(200));
  expect(view.getByTestId('overlay')).not.toHaveAttribute('data-exiting');
});

it('releases an entry animation paused after placement', () => {
  vi.useFakeTimers();
  const entry = new FakeTransition(200);
  animate((el) => el.hasAttribute('data-entering') ? [entry] : []);
  const view = render(<Entering ready={false} />);
  view.rerender(<Entering ready />);
  expect(view.getByTestId('overlay')).toHaveAttribute('data-entering');
  entry.playState = 'paused';
  act(() => vi.advanceTimersByTime(200));
  expect(view.getByTestId('overlay')).not.toHaveAttribute('data-entering');
});
