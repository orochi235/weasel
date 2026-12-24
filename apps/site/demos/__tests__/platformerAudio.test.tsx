import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useAnimator } from '@weasel-js/animator/react';
import { createHostedAnimator, type Animator, type EventTrack, type TimelineHandle, type TimelineOptions } from '@weasel-js/animator';

let bedStarts = 0;
let engineNow = 0;
const engines: { disposed: boolean; suspended: boolean; context: EventTarget; resolveUnlock: () => void; gains: number[]; allGains: number[]; mutes: boolean[] }[] = [];

vi.mock('@weasel-js/audio', () => ({
  createAudioEngine: () => {
    let resolveUnlock!: () => void;
    const unlocked = new Promise<void>((r) => { resolveUnlock = r; });
    const record = { disposed: false, suspended: false, context: new EventTarget(), resolveUnlock, gains: [] as number[], allGains: [] as number[], mutes: [] as boolean[] };
    engines.push(record);
    return {
      context: record.context,
      state: () => (record.disposed ? 'closed' : record.suspended ? 'suspended' : 'running'),
      now: () => engineNow,
      unlock: () => unlocked,
      bus: () => ({ setGain: (v: number) => { record.allGains.push(v); if (record.disposed) record.gains.push(v); }, mute: (m: boolean) => { record.mutes.push(m); } }),
      dispose: () => { record.disposed = true; },
      setListener: () => {},
      activeVoices: () => 0,
      playNote: () => ({ stop: () => {} }),
      playNoise: () => ({ stop: () => {} }),
    };
  },
  createPatternPlayer: (engine: { state: () => string }) => {
    if (engine.state() === 'closed') throw new Error('a pattern player was built on a disposed engine');
    return { start: () => { bedStarts++; }, stop: () => {} };
  },
}));

const { MUSIC_GAIN, usePlatformerAudio } = await import('../platformer/usePlatformerAudio');
const { CLIPS } = await import('../platformer/clips');
const { freshGame } = await import('../platformer/world');
const { nextAnimState } = await import('../platformer/animState');

type Api = ReturnType<typeof usePlatformerAudio>;

function mount(animator?: Animator) {
  let api!: Api;
  function Harness() {
    const real = useAnimator();
    api = usePlatformerAudio(animator ?? real, () => {});
    return null;
  }
  const view = render(<Harness />);
  return { api: () => api, unmount: view.unmount };
}

describe('usePlatformerAudio', () => {
  beforeEach(() => {
    engines.length = 0;
    bedStarts = 0;
    engineNow = 0;
    vi.stubGlobal('AudioContext', class {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('does nothing when the unlock resolves after the demo has unmounted', async () => {
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => { rejections.push(reason); };
    process.on('unhandledRejection', onRejection);
    try {
      const { api, unmount } = mount();
      act(() => api().enableAudio());
      unmount();
      expect(engines[0].disposed).toBe(true);
      engines[0].resolveUnlock();
      await new Promise((r) => setTimeout(r, 0));
      expect(rejections).toEqual([]);
    } finally {
      process.off('unhandledRejection', onRejection);
    }
  });

  it('does not restore the music level on an engine disposed during a duck', async () => {
    vi.useFakeTimers();
    const { api, unmount } = mount();
    act(() => api().enableAudio());
    api().hooks.current.duck();
    unmount();
    vi.advanceTimersByTime(1000);
    expect(engines[0].gains).toEqual([]);
  });

  it('keeps the music off when it is switched off before the unlock resolves', async () => {
    const { api } = mount();
    act(() => api().enableAudio());
    act(() => api().toggleMusic());
    engines[0].resolveUnlock();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(api().musicOn).toBe(false);
    expect(engines[0].mutes.at(-1)).toBe(true);
  });

  it('starts no music when audio is enabled after the flag impact cut it', async () => {
    const { api } = mount();
    api().hooks.current.flagImpact();
    act(() => api().enableAudio());
    engines[0].resolveUnlock();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(bedStarts).toBe(0);
  });

  it('keeps the music down under a second hit inside the first one\'s duck', () => {
    vi.useFakeTimers();
    const { api } = mount();
    act(() => api().enableAudio());
    const gains = engines[0].allGains;
    api().hooks.current.duck();
    vi.advanceTimersByTime(200);
    api().hooks.current.duck();
    vi.advanceTimersByTime(100);
    expect(gains.at(-1)).toBeLessThan(MUSIC_GAIN);
    vi.advanceTimersByTime(200);
    expect(gains.at(-1)).toBe(MUSIC_GAIN);
  });

  describe('footstep readouts', () => {
    /** The hook on an animator whose run cycle the test plays by hand: `book` is the step booking
     *  the hook hands the timeline. */
    const byHand = () => {
      let book!: (when: number) => { stop(): void };
      let paused = true;
      const animator = {
        timeline: (opts: TimelineOptions) => {
          book = (opts.tracks[0] as EventTrack).events[0].book as typeof book;
          return {
            pause: () => { paused = true; },
            resume: () => { paused = false; },
            isPaused: () => paused,
            setTimeScale: () => {},
            seek: () => {},
            cancel: () => {},
          };
        },
      } as unknown as Animator;
      const { api } = mount(animator);
      const g = freshGame();
      g.player = { ...g.player, body: { ...g.player.body, onGround: true, vx: 170 } };
      g.anim = { ...g.anim, current: 'run', switches: 1 };
      return { api, book, g };
    };
    const half = CLIPS.run.duration / 2;

    it('leaves a pause in running out of the jitter readout', () => {
      const { api, book, g } = byHand();
      act(() => api().enableAudio());
      api().endFrame(g, true);
      book(1000);
      book(1000 + half);
      engineNow = 1000 + half;
      expect(api().stats()).toMatchObject({ steps: 2, spread: expect.closeTo(0, 6) });
      api().endFrame(g, false);
      api().endFrame(g, true);
      book(5000);
      engineNow = 5000;
      expect(api().stats()).toMatchObject({ steps: 3, spread: expect.closeTo(0, 6) });
    });

    it('counts nothing of a step retracted before it falls, however late it was booked', () => {
      const { api, book, g } = byHand();
      act(() => api().enableAudio());
      api().endFrame(g, true);
      book(1000);
      engineNow = 1000;
      const late = book(1000 + half + 30);
      expect(api().stats().steps).toBe(1);
      late.stop();
      engineNow = 5000;
      expect(api().stats()).toMatchObject({ steps: 1, spread: 0 });
    });

    it('counts a silent step once its time passes, and not one retracted before', () => {
      const page = vi.spyOn(performance, 'now').mockReturnValue(1000);
      try {
        const { api, book } = byHand();
        book(1050).stop();
        book(1080);
        expect(api().stats().steps).toBe(0);
        page.mockReturnValue(1100);
        expect(api().stats().steps).toBe(1);
        expect(api().stats().steps).toBe(1);
      } finally {
        page.mockRestore();
      }
    });

    it('counts a silent step though a suspended engine has stopped its clock', () => {
      const page = vi.spyOn(performance, 'now').mockReturnValue(9000);
      try {
        const { api, book } = byHand();
        act(() => api().enableAudio());
        engines[0].suspended = true;
        engineNow = 400;
        book(450);
        expect(api().stats().steps).toBe(0);
        page.mockReturnValue(9050);
        expect(api().stats().steps).toBe(1);
      } finally {
        page.mockRestore();
      }
    });
  });

  it('steps in phase with the run clip through a jump, sounding no step for the landing itself', () => {
    const hosted = createHostedAnimator({ now: () => engineNow, requestFrame: () => {} });
    let cycle!: TimelineHandle;
    const animator: Animator = { ...hosted.animator, timeline: (opts) => (cycle = hosted.animator.timeline(opts)) };
    const { api } = mount(animator);
    act(() => api().enableAudio());
    const g = freshGame();
    const DT = 1 / 120;
    const frames = (n: number, on: { onGround: boolean; vx: number; vy: number; hurt?: boolean }) => {
      for (let i = 0; i < n; i++) {
        engineNow += DT * 1000;
        hosted.tick(engineNow);
        g.player = { ...g.player, body: { ...g.player.body, ...on } };
        g.anim = nextAnimState(g.anim, { hurt: false, ...on }, DT);
        api().endFrame(g, true);
      }
    };
    const RUN = { onGround: true, vx: 170, vy: 0 };
    const half = CLIPS.run.duration / 2;
    const toMidStride = Math.floor((half * 0.5) / (DT * 1000));

    frames(toMidStride, RUN);
    expect(cycle.time()).toBeCloseTo(g.anim.phase, 6);
    expect(api().stats().steps).toBe(0);

    frames(5, { onGround: false, vx: 170, vy: -300 });
    expect(cycle.isPaused()).toBe(true);
    frames(1, RUN);
    expect(cycle.time()).toBeCloseTo(g.anim.phase, 6);
    // Slow enough for the rate's floor, which the clip and the cycle share from the frame after it sets in.
    frames(1, { ...RUN, vx: 10 });
    const apart = cycle.time() - g.anim.phase;
    frames(5, { ...RUN, vx: 10 });
    expect(cycle.time() - g.anim.phase).toBeCloseTo(apart, 6);
    expect(api().stats().steps).toBe(0);

    // On to just past the next contact, half a cycle in.
    while (g.anim.phase < half + DT * 1000) frames(1, RUN);
    expect(api().stats().steps).toBe(1);

    frames(1, { ...RUN, hurt: true });
    expect(cycle.isPaused()).toBe(true);
    hosted.dispose();
  });

  it('follows the context when the browser suspends it after the unlock', async () => {
    const { api } = mount();
    act(() => api().enableAudio());
    engines[0].resolveUnlock();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(api().audioState).toBe('running');
    act(() => {
      engines[0].suspended = true;
      engines[0].context.dispatchEvent(new Event('statechange'));
    });
    expect(api().audioState).toBe('suspended');
  });

  it('follows the context after an unlock the flag impact left with no music', async () => {
    const { api } = mount();
    api().hooks.current.flagImpact();
    act(() => api().enableAudio());
    engines[0].resolveUnlock();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(bedStarts).toBe(0);
    act(() => {
      engines[0].suspended = true;
      engines[0].context.dispatchEvent(new Event('statechange'));
    });
    expect(api().audioState).toBe('suspended');
  });
});
