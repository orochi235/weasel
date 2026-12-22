import { act, render, renderHook } from '@testing-library/react';
import { type Clock, type ClockHandle, createClock } from '@weasel-js/clock';
import { HeldClock, type Instrument, Lab, useTransportControl, useTrialClockHandle } from '@weasel-js/labkit';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { type ReactNode, useContext, useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { installResizeObserver } from '../shell/labHarness';
import { clockSpecOf } from './clockSpec';
import { ClockContext, type StoryTimeline, usePlayhead, useTimeline } from './context';
import { shownTime } from './shown';
import { useOwnClock, WithStoryClock } from './StoryClock';
import type { LoadedStory } from '../story/types';
import type { TimelineSpec } from './types';

const ran = (spec: TimelineSpec, ms: number) => {
  const { clock } = createClock(clockSpecOf(spec));
  clock.rate = 1;
  clock.sync(0);
  clock.sync(ms);
  return clock;
};

const timeline = (spec: TimelineSpec) => {
  const handle = createClock(clockSpecOf(spec));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ClockContext.Provider value={handle}>{children}</ClockContext.Provider>
  );
  return { handle, hook: renderHook(() => useTimeline(), { wrapper }) };
};

describe('a story clock', () => {
  it('reads a held clock inside the story ahead of the story’s own', () => {
    const story = createClock(clockSpecOf({ duration: 1000 }));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ClockContext.Provider value={story}>
        <HeldClock spec={{ duration: 1000 }} at={400}>
          {children}
        </HeldClock>
      </ClockContext.Provider>
    );
    expect(renderHook(() => usePlayhead(), { wrapper }).result.current).toBe(400);
    expect(renderHook(() => usePlayhead(), { wrapper: ({ children }) => (
      <ClockContext.Provider value={story}>{children}</ClockContext.Provider>
    ) }).result.current).toBe(0);
  });

  it('loops by default, its playhead wrapping back into the span, and stops paused at the end when told not to', () => {
    expect(shownTime(ran({ start: -200, duration: 1000 }, 1500))).toBe(300);
    const once = ran({ duration: 1000, loop: false }, 1500);
    expect(shownTime(once)).toBe(1000);
    expect(once.rate).toBe(0);
  });

  it('collapses a duration that is not positive and finite to 1 ms, and an empty span pauses where it ends', () => {
    for (const duration of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(clockSpecOf({ duration }).duration).toBe(1);
      const once = ran({ duration, loop: false }, 50);
      expect(once.rate).toBe(0);
      expect(shownTime(once)).toBe(1);
    }
  });

  it('loops without end for a loop that is neither a boolean nor a positive pass count', () => {
    for (const loop of ['once', 0, -2, Number.NaN, null]) {
      const spec = clockSpecOf({ duration: 1000, loop } as unknown as TimelineSpec);
      expect(spec.loop).toBe(true);
      expect(shownTime(ran({ duration: 1000, loop } as unknown as TimelineSpec, 2500))).toBe(500);
    }
    expect(clockSpecOf({ duration: 1000, loop: 3 } as unknown as TimelineSpec).loop).toBe(3);
  });

  it('plays at speed 1 for a rate that is not positive and finite, and starts at 0 for a start that is not finite', () => {
    for (const rate of [0, -2, Number.NaN]) expect(clockSpecOf({ duration: 100, rate }).speed).toBe(1);
    expect(clockSpecOf({ duration: 100, start: Number.NaN }).origin).toBe(0);
  });

  it('plays from the end over from the start, clamps a seek, and ignores a rate that is not positive', () => {
    const { hook } = timeline({ start: -300, duration: 1000, loop: false });
    act(() => hook.result.current.seek(5000));
    expect(hook.result.current.time).toBe(700);
    act(() => hook.result.current.seek(-5000));
    expect(hook.result.current.time).toBe(-300);
    act(() => hook.result.current.seek(700));
    act(() => hook.result.current.play());
    expect(hook.result.current).toMatchObject({ playing: true, time: -300 });
    for (const rate of [0, -1, Number.NaN]) act(() => hook.result.current.setRate(rate));
    expect(hook.result.current.rate).toBe(1);
    act(() => hook.result.current.setRate(2));
    expect(hook.result.current.rate).toBe(2);
  });

  it('seeks within the pass the clock stands in, as the transport does', () => {
    const { handle, hook } = timeline({ start: -200, duration: 1000 });
    act(() => handle.clock.seek(4500));
    act(() => hook.result.current.seek(100));
    expect(handle.clock).toMatchObject({ pass: 4, elapsed: 4300 });
    act(() => hook.result.current.seek(5000));
    expect(handle.clock).toMatchObject({ pass: 4, elapsed: 5000 });
    expect(hook.result.current.time).toBe(800);
  });

  it('reads a pass count as the loop, and keeps it when the loop read is written back', () => {
    const { handle, hook } = timeline({ duration: 1000, loop: 3 });
    expect(hook.result.current.loop).toBe(3);
    act(() => hook.result.current.setLoop(hook.result.current.loop));
    expect(handle.clock.loop).toBe(3);
    act(() => hook.result.current.setLoop(2));
    expect(hook.result.current.loop).toBe(2);
  });

  it.each([Number.NaN, 0, -2])('loops a %s set at runtime without end, as a declared one does', (loop) => {
    const { handle, hook } = timeline({ duration: 1000, loop: false });
    act(() => hook.result.current.setLoop(loop));
    expect(handle.clock.loop).toBe(true);
  });

  it('shows a rate set while paused, and plays at it', () => {
    const { handle, hook } = timeline({ duration: 1000 });
    act(() => hook.result.current.setRate(3));
    expect(hook.result.current).toMatchObject({ playing: false, rate: 3 });
    act(() => hook.result.current.play());
    expect(handle.clock.rate).toBe(3);
  });

  it('keeps the shown time across a span set at runtime, and goes back to the declared span when it is lifted', () => {
    const { hook } = timeline({ duration: 1000 });
    act(() => hook.result.current.seek(600));
    act(() => hook.result.current.setSpan({ start: -500, duration: 4000 }));
    expect(hook.result.current).toMatchObject({ time: 600, span: { start: -500, end: 3500 } });
    act(() => hook.result.current.setSpan(null));
    expect(hook.result.current).toMatchObject({ time: 600, span: { start: 0, end: 1000 } });
  });

  it('keeps the declared start through a span set at runtime with no start', () => {
    const { hook } = timeline({ start: -1000, duration: 3000 });
    act(() => hook.result.current.setSpan({ duration: 5000 }));
    expect(hook.result.current.span).toEqual({ start: -1000, end: 4000 });
  });

  it('keeps a span set at runtime across a redeclare, and takes the redeclared one once the override is lifted', () => {
    const { handle, hook } = timeline({ duration: 1000 });
    act(() => hook.result.current.setSpan({ start: -500, duration: 4000 }));
    act(() => handle.declare(clockSpecOf({ duration: 2000 })));
    expect(hook.result.current.span).toEqual({ start: -500, end: 3500 });
    act(() => hook.result.current.setSpan(null));
    expect(hook.result.current.span).toEqual({ start: 0, end: 2000 });
  });
});

describe('a story clock inside a lab', () => {
  installResizeObserver();

  it("does not re-render on the focused trial's frames when the clock is the story's own", async () => {
    let trialClock: Clock | null = null;
    const timed: Instrument = {
      name: 'Timed',
      initialState: () => ({}),
      clock: { duration: 60_000 },
      render: (ctx) => {
        trialClock = ctx.trial.clock ?? null;
        return null;
      },
    };
    let renders = 0;
    function IndexEntry() {
      useTimeline();
      renders++;
      return null;
    }
    const own = createClock(clockSpecOf({ duration: 1000 }));
    const index = () => (
      <ClockContext.Provider value={own}>
        <IndexEntry />
      </ClockContext.Provider>
    );
    await renderSettled(
      <Lab
        instruments={[timed]}
        labChrome={[{ id: 'index', region: 'header', render: index }]}
      />,
      { wrapper: withIcons },
    );
    const clock = trialClock as Clock | null;
    if (!clock) throw new Error('the trial made no clock');
    act(() => {
      clock.rate = 1;
    });
    const before = renders;
    for (let t = 0; t <= 160; t += 16) act(() => clock.sync(t));
    expect(clock.elapsed).toBeGreaterThan(0);
    expect(renders).toBe(before);
  });
});

describe("a story's moves inside a lab", () => {
  installResizeObserver();

  it('marks the trial clock as worked by hand on a seek or a loop change that changes it, as the transport does', async () => {
    let story: StoryTimeline | null = null;
    let touched = (): boolean => false;
    function Story() {
      story = useTimeline();
      const control = useTransportControl();
      touched = () => control?.touched ?? false;
      return null;
    }
    const timed: Instrument = {
      name: 'Timed',
      initialState: () => ({}),
      clock: { duration: 1000 },
      render: () => <Trial />,
    };
    function Trial() {
      return (
        <ClockContext.Provider value={useTrialClockHandle()}>
          <Story />
        </ClockContext.Provider>
      );
    }
    for (const move of [(t: StoryTimeline) => t.seek(400), (t: StoryTimeline) => t.setLoop(true)]) {
      const view = await renderSettled(<Lab instruments={[timed]} />, { wrapper: withIcons });
      expect(touched()).toBe(false);
      act(() => move(story!));
      expect(touched()).toBe(true);
      view.unmount();
    }
    for (const move of [(t: StoryTimeline) => t.seek(t.time), (t: StoryTimeline) => t.setLoop(t.loop)]) {
      const view = await renderSettled(<Lab instruments={[timed]} />, { wrapper: withIcons });
      act(() => move(story!));
      expect(touched()).toBe(false);
      view.unmount();
    }
  });
});

describe("a story's own clock", () => {
  it('does not redeclare a clock made afresh when the timeline comes back after going', () => {
    const declares: unknown[] = [];
    const patched = new WeakSet<object>();
    const hook = renderHook(
      ({ spec }: { spec: TimelineSpec | null }) => {
        const handle = useOwnClock(spec);
        if (handle && !patched.has(handle)) {
          patched.add(handle);
          const declare = handle.declare.bind(handle);
          handle.declare = (next) => {
            declares.push(next);
            declare(next);
          };
        }
        return handle;
      },
      { initialProps: { spec: { duration: 1000 } as TimelineSpec | null } },
    );
    hook.rerender({ spec: { duration: 2000 } });
    expect(declares).toHaveLength(1);
    hook.rerender({ spec: null });
    hook.rerender({ spec: { duration: 1000 } });
    expect(hook.result.current?.clock.duration).toBe(1000);
    expect(declares).toHaveLength(1);
  });

  it('ticks a clock made after a first render that declared none', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    try {
      const story = { timeline: (config: unknown) => ((config as { on?: boolean }).on ? { duration: 1000 } : undefined) };
      let handle: ClockHandle | null = null;
      function Probe() {
        handle = useContext(ClockContext);
        return null;
      }
      const at = (config: unknown) => (
        <WithStoryClock story={story as unknown as LoadedStory} config={config}>
          <Probe />
        </WithStoryClock>
      );
      const view = render(at({}));
      view.rerender(at({ on: true }));
      const made = handle as ClockHandle | null;
      if (!made) throw new Error('no clock was made');
      act(() => {
        made.clock.rate = 1;
      });
      for (const t of [0, 100, 200]) act(() => frames.splice(0).forEach((cb) => cb(t)));
      expect(made.clock.elapsed).toBeGreaterThan(0);
      view.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the story mounted, and what it holds, as its timeline and the clock around it come and go', () => {
    const story = { timeline: (config: unknown) => ((config as { on?: boolean }).on ? { duration: 1000 } : null) };
    const unmounted = vi.fn();
    function Probe() {
      useEffect(() => unmounted, []);
      return null;
    }
    const around = createClock(clockSpecOf({ duration: 1000 }));
    const at = (config: unknown, outer: ClockHandle | null) => (
      <ClockContext.Provider value={outer}>
        <WithStoryClock story={story as unknown as LoadedStory} config={config}>
          <Probe />
        </WithStoryClock>
      </ClockContext.Provider>
    );
    const view = render(at({}, null));
    view.rerender(at({ on: true }, null));
    view.rerender(at({ on: true }, around));
    view.rerender(at({}, null));
    expect(unmounted).not.toHaveBeenCalled();
  });
});
