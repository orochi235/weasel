import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ScoreMood, ScoreOptions, ScoreState } from '@weasel-js/audio';

/** Every unlock asked for, oldest first; `unlocked` and `refused` settle the latest. */
const unlocks: { resolve: () => void; reject: (err: Error) => void }[] = [];
let unlocked!: () => void;
let refused!: (err: Error) => void;
const start = vi.fn();
const stop = vi.fn();
let onBar: ScoreOptions['onBar'];
let engineNow = 0;
vi.mock('@weasel-js/audio', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/audio')>();
  return {
    ...real,
    createAudioEngine: () => ({
      unlock: () => new Promise<void>((resolve, reject) => {
        unlocks.push({ resolve, reject });
        unlocked = resolve;
        refused = reject;
      }),
      now: () => engineNow,
      dispose: () => {},
    }),
    createScore: (_engine: unknown, opts: ScoreOptions) => {
      onBar = opts.onBar;
      return { start, stop, isPlaying: () => false, setMood: () => {} };
    },
  };
});

const audio = await import('@weasel-js/audio');
const stateAt = (bar: number, mood: ScoreMood = audio.SCORE_CUES[1].mood): ScoreState => ({
  bar, cueBar: bar, mood, cue: audio.readScoreCue(mood), params: audio.resolveScoreMood(mood),
});

beforeEach(() => {
  unlocks.length = 0;
  start.mockClear();
  stop.mockClear();
  engineNow = 0;
  vi.stubGlobal('AudioContext', class {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const { ScoreDemo } = await import('../ScoreDemo');

describe('ScoreDemo', () => {
  it('starts no score on the engine it disposed when it unmounts while audio unlocks', async () => {
    vi.stubGlobal('AudioContext', class {});
    try {
      const { getByRole, unmount } = render(<ScoreDemo />);
      fireEvent.click(getByRole('button', { name: 'play' }));
      unmount();
      await act(async () => { unlocked(); });
      expect(start).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says so when the browser refuses to start audio', async () => {
    vi.stubGlobal('AudioContext', class {});
    try {
      const { getByRole, getByTestId } = render(<ScoreDemo />);
      fireEvent.click(getByRole('button', { name: 'play' }));
      await act(async () => { refused(new Error('not allowed')); });
      expect(getByTestId('bar').textContent).toBe('audio blocked by the browser');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('shows stop from the press, and a second press while audio unlocks cancels the start', async () => {
    const { getByRole } = render(<ScoreDemo />);
    fireEvent.click(getByRole('button', { name: 'play' }));
    expect(getByRole('button', { name: 'stop' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(getByRole('button', { name: 'stop' }));
    expect(getByRole('button', { name: 'play' })).toBeTruthy();
    await act(async () => { unlocked(); });
    expect(start).not.toHaveBeenCalled();
  });

  it('starts once on play, cancel, play, whichever unlock settles first', async () => {
    const { getByRole } = render(<ScoreDemo />);
    fireEvent.click(getByRole('button', { name: 'play' }));
    fireEvent.click(getByRole('button', { name: 'stop' }));
    fireEvent.click(getByRole('button', { name: 'play' }));
    await act(async () => { unlocks[0].resolve(); });
    expect(start).not.toHaveBeenCalled();
    await act(async () => { unlocks[1].resolve(); });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('does not report a refusal for a request already cancelled', async () => {
    const { getByRole, getByTestId } = render(<ScoreDemo />);
    fireEvent.click(getByRole('button', { name: 'play' }));
    fireEvent.click(getByRole('button', { name: 'stop' }));
    await act(async () => { refused(new Error('not allowed')); });
    expect(getByTestId('bar').textContent).toBe('stopped');
  });

  it('shows a booked bar only once it sounds, and none after a stop', async () => {
    vi.useFakeTimers();
    const { getByRole, getByTestId } = render(<ScoreDemo />);
    fireEvent.click(getByRole('button', { name: 'play' }));
    await act(async () => { unlocked(); });
    act(() => { onBar!(stateAt(0), 0); });
    act(() => { vi.advanceTimersByTime(0); });
    expect(getByTestId('bar').textContent).toBe('bar 1, 1 into the cue');

    act(() => { onBar!(stateAt(1), 400); });
    act(() => { vi.advanceTimersByTime(399); });
    expect(getByTestId('bar').textContent, 'the booked bar is still ahead').toBe('bar 1, 1 into the cue');
    act(() => { vi.advanceTimersByTime(1); });
    expect(getByTestId('bar').textContent).toBe('bar 2, 2 into the cue');

    act(() => { onBar!(stateAt(2), 800); });
    fireEvent.click(getByRole('button', { name: 'stop' }));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(getByTestId('bar').textContent).toBe('stopped');
    expect(stop).toHaveBeenCalled();
  });
});
