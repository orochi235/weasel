import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { useExitAnimation } from './overlayAnimation';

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

/** Gives jsdom's elements `getAnimations`, answering `running` filtered to what is still running. */
function animate(running: (el: Element) => FakeTransition[]): void {
  vi.stubGlobal('CSSTransition', FakeTransition);
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value(this: HTMLElement) {
      return running(this).filter((a) => a.playState === 'running');
    },
  });
}

afterEach(() => {
  cleanup();
  delete (HTMLElement.prototype as Partial<HTMLElement>).getAnimations;
  vi.unstubAllGlobals();
});

function Exiting({ open }: { open: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const exiting = useExitAnimation(ref, open);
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
