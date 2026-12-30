import { createHostedAnimator, type Track } from '@weasel-js/animator';
import { useLayoutEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { AnimatedTransport } from './AnimatedTransport';
import { fakeHandle } from './timelineHandle.fixtures';

describe('useTimelinePlayback', () => {
  it('updates the reverse switch when the animator reverses a paused timeline', () => {
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const handle = animator.timeline({ tracks: [], duration: 1000, autoplay: false });
    renderWithIcons(<AnimatedTransport handle={handle} />);
    const reverse = screen.getByRole('switch', { name: 'Reverse' });
    expect(reverse).not.toBeChecked();
    act(() => animator.setTimeScale(-1));
    expect(reverse).toBeChecked();
  });

  it('restores the time and loop policy from a checkpoint', () => {
    const h = fakeHandle({ loop: 2, time: 250 });
    const restore = h.checkpoint();
    h.seek(1500);
    expect(h.time()).toBe(500);
    expect(h.loop()).toBe(false);
    restore();
    expect(h.time()).toBe(250);
    expect(h.loop()).toBe(2);
  });

  it('seeks to a finite position on an endless timeline', () => {
    const h = fakeHandle({ duration: Infinity });
    h.seek(500);
    expect(h.time()).toBe(500);
  });

  it('reads a timeline played backward to 0 as stopped', () => {
    const h = fakeHandle();
    h.setTimeScale(-1);
    h.resume();
    renderWithIcons(<AnimatedTransport handle={h} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('reads a timeline at its end on its last pass as stopped', () => {
    for (const loop of [0, 1]) {
      const h = fakeHandle({ time: 1000, loop });
      h.resume();
      const { unmount } = renderWithIcons(<AnimatedTransport handle={h} />);
      expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
      unmount();
    }
  });

  it('reads a canceled timeline as stopped', () => {
    const h = fakeHandle();
    h.resume();
    renderWithIcons(<AnimatedTransport handle={h} />);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    act(() => { h.cancel(); });
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('rewinds a timeline played backward to 0 to its end on play', () => {
    const h = fakeHandle();
    h.setTimeScale(-1);
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.seek).toHaveBeenLastCalledWith(1000);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('shows a duration an edit changes', () => {
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    const tracks: Track[] = [];
    const h = animator.timeline({ tracks, autoplay: false });
    renderWithIcons(<AnimatedTransport handle={h} />);
    act(() => h.edit(() => tracks.push({ kind: 'event', events: [{ t: 2000 }] })));
    expect(screen.getByTestId('timeline-time').textContent).toBe('0.00s / 2.00s');
  });

  it('shows a negative time scale as reversed, at its speed', () => {
    const h = fakeHandle();
    h.setTimeScale(-2);
    renderWithIcons(<AnimatedTransport handle={h} />);
    expect(screen.getByRole('switch', { name: 'Reverse' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('slider', { name: 'Rate' }).getAttribute('aria-valuetext')).not.toMatch(/-/);
    fireEvent.click(screen.getByRole('switch', { name: 'Reverse' }));
    expect(h.setTimeScale).toHaveBeenLastCalledWith(2);
  });

  it('shows Play for an unpaused handle that is not advancing', () => {
    // A zero rate, or a loop turned on after the last pass ended: the handle says it is not moving.
    const h = fakeHandle({ loop: true, scale: 0 });
    h.resume();
    renderWithIcons(<AnimatedTransport handle={h} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('plays backward from 0 without rewinding when the handle goes on into an earlier lap', () => {
    const h = fakeHandle({ loop: 3, time: 1250, scale: -1 });
    h.seek(0);
    vi.mocked(h.seek).mockClear();
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.seek).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('shows a seek made before its subscriptions attach', () => {
    const h = fakeHandle();
    function SeeksOnMount() {
      useLayoutEffect(() => { h.seek(500); }, []);
      return <AnimatedTransport handle={h} />;
    }
    renderWithIcons(<SeeksOnMount />);
    expect(screen.getByTestId('timeline-time').textContent).toBe('0.50s / 1.00s');
  });

  it('disables the transport once its timeline is canceled', () => {
    const h = fakeHandle({ time: 1000 });
    h.cancel();
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.seek).not.toHaveBeenCalled();
    expect(h.resume).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('leaves an endless timeline played backward from 0 where it is on play', () => {
    const h = fakeHandle({ duration: Infinity });
    h.setTimeScale(-1);
    renderWithIcons(<AnimatedTransport handle={h} scrub={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.seek).not.toHaveBeenCalled();
  });

  it("reads the direction the handle plays in, the animator's included, and restarts from that end", () => {
    // The animator plays every animation backward while the timeline's own scale stays +1.
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
    animator.setTimeScale(-1);
    const h = animator.timeline({ tracks: [], duration: 1000, autoplay: false });
    const seek = vi.spyOn(h, 'seek');
    const setTimeScale = vi.spyOn(h, 'setTimeScale');
    renderWithIcons(<AnimatedTransport handle={h} />);
    expect(screen.getByRole('switch', { name: 'Reverse' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(seek).toHaveBeenLastCalledWith(1000);
    fireEvent.click(screen.getByRole('switch', { name: 'Reverse' }));
    expect(setTimeScale).toHaveBeenLastCalledWith(-1);
  });

  it('keeps a direction chosen at a zero rate once a rate is chosen', () => {
    const h = fakeHandle();
    h.setTimeScale(0);
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Reverse' }));
    expect(screen.getByRole('switch', { name: 'Reverse' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Rate' }), { key: 'ArrowRight' });
    expect(h.timeScale()).toBeLessThan(0);
  });

  it('leaves a timeline held at a zero rate at its end on play', () => {
    const h = fakeHandle({ time: 1000 });
    h.setTimeScale(0);
    renderWithIcons(<AnimatedTransport handle={h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(h.resume).toHaveBeenCalled();
    expect(h.seek).not.toHaveBeenCalled();
  });

  it('shows a seek past the end of a looping timeline where it lands, on its last pass', () => {
    const h = fakeHandle();
    h.setLoop(2);
    h.resume();
    renderWithIcons(<AnimatedTransport handle={h} />);
    act(() => { h.seek(2000); });
    expect(screen.getByTestId('timeline-time').textContent).toBe('1.00s / 1.00s');
    expect(screen.getByRole('switch', { name: 'Loop' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
});
