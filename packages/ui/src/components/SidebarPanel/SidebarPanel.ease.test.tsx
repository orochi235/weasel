import { act, fireEvent, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAnimator } from '@weasel-js/animator/react';
import type { Animator } from '@weasel-js/animator';
import { stubReducedMotion } from '@weasel-js/react/testing/stubMatchMedia';
import { renderWithIcons } from '../../testing/withIcons';
import { SidebarPanel, type SidebarPanelProps } from './SidebarPanel';
import type { FoldMove } from './foldEase';

afterEach(() => vi.unstubAllGlobals());

/** An animator on frames the test runs. */
function animatorOn() {
  let now = 0;
  let due: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb: (t: number) => void) => { due.push(cb); return due.length; },
    cancelFrame: () => {},
  }));
  const step = (ms: number) => act(async () => {
    now += ms;
    const frames = due;
    due = [];
    for (const cb of frames) cb(now);
  });
  return { animator: result.current as Animator, step };
}

const tweenOn = (animator: Animator) => vi.fn((fold: FoldMove) => { animator.tween({ ...fold, ms: 100, easing: 'linear' }); });
const draw = (props: Partial<SidebarPanelProps>) =>
  renderWithIcons(<SidebarPanel title="Layers" defaultCollapsed={false} {...props}>body</SidebarPanel>).container.firstElementChild as HTMLElement;
const openness = (root: HTMLElement) => Number(root.style.getPropertyValue('--_fold-open'));
const press = () => fireEvent.click(screen.getByRole('button'));

describe('a SidebarPanel with easeFold', () => {
  it('keeps its body, out of reach, until the fold ends', async () => {
    const { animator, step } = animatorOn();
    const root = draw({ easeFold: tweenOn(animator) });
    const body = screen.getByText('body');
    press();
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
    expect(openness(root)).toBe(1);
    expect(screen.getByText('body')).toBe(body);
    expect(body.closest('[inert]')).not.toBeNull();
    await step(0);
    await step(50);
    expect(openness(root)).toBeCloseTo(0.5, 6);
    await step(60);
    expect(screen.queryByText('body')).toBeNull();
    expect(root.style.getPropertyValue('--_fold-open')).toBe('');
    expect(root).not.toHaveAttribute('data-folding');
  });

  it('opens from folded, and lets its body go once open', async () => {
    const { animator, step } = animatorOn();
    const root = draw({ defaultCollapsed: true, easeFold: tweenOn(animator) });
    press();
    expect(openness(root)).toBe(0);
    expect(screen.getByText('body').closest('[inert]')).toBeNull();
    await step(0);
    await step(25);
    expect(openness(root)).toBeCloseTo(0.25, 6);
    await step(100);
    expect(root).not.toHaveAttribute('data-folding');
    expect(screen.getByText('body')).toBeTruthy();
  });

  it.each([['adding to', undefined], ['interrupting', 'fold']])('turns back from where it stands, %s the one before', async (_, cancelKey) => {
    const { animator, step } = animatorOn();
    const root = draw({ easeFold: (fold) => { animator.tween({ ...fold, ms: 100, easing: 'linear', cancelKey }); } });
    press();
    await step(0);
    await step(50);
    press();
    expect(openness(root)).toBeCloseTo(0.5, 6);
    await step(60);
    expect(screen.getByText('body')).toBeTruthy();
    await step(100);
    expect(root).not.toHaveAttribute('data-folding');
    expect(screen.getByText('body').closest('[inert]')).toBeNull();
  });

  it('ends a fold whose animation is canceled', async () => {
    const { animator, step } = animatorOn();
    draw({ easeFold: tweenOn(animator) });
    press();
    await step(0);
    await step(50);
    await act(async () => animator.cancelAll());
    expect(screen.queryByText('body')).toBeNull();
  });

  it('folds at once where it starts no animation, or the reader asked for less motion', () => {
    const none = vi.fn();
    draw({ easeFold: none });
    press();
    expect(none).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('body')).toBeNull();
    press();
    stubReducedMotion(true);
    press();
    expect(none).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('body')).toBeNull();
  });

  it('folds at once when the reversal starts no animation, though the one it reverses is still running', async () => {
    const { animator, step } = animatorOn();
    const root = draw({ defaultCollapsed: true, easeFold: (fold) => { if (fold.to === 1) animator.tween({ ...fold, ms: 100, easing: 'linear' }); } });
    press();
    await step(0);
    await step(50);
    expect(openness(root)).toBeCloseTo(0.5, 6);
    press();
    expect(screen.queryByText('body')).toBeNull();
    expect(root).not.toHaveAttribute('data-folding');
    await step(100);
    expect(screen.queryByText('body')).toBeNull();
  });
});
