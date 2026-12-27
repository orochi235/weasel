import { kit, mix, type Transport } from '@msb235/blits';
import { act, render, screen } from '@testing-library/react';
import {
  type ReactElement,
  Suspense,
  startTransition,
  use,
  useLayoutEffect,
  useState,
} from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ClockFrames, HeldClock } from './HeldClock';
import { useClockFrame, useTrialClock, useTrialClockHandle } from './hooks';
import type { ClockCapability, TrialClockHandle } from './trialClock';

/** A blits mix on the clock's own transport, with nothing cued. */
const emptyMix = (transport: Transport) => mix(kit({}), { transport });

function Readout() {
  const clock = useTrialClock();
  return <output aria-label="elapsed">{clock ? String(clock.elapsed) : 'none'}</output>;
}

function Drawn() {
  const [drawn, setDrawn] = useState('not drawn');
  useClockFrame((elapsed) => setDrawn(String(elapsed)));
  return <output aria-label="drawn">{drawn}</output>;
}

describe('HeldClock', () => {
  it('stands a clock of its own at `at`, paused, for what reads the trial clock', () => {
    render(
      <HeldClock spec={{ duration: 1000, rate: 1 }} at={300}>
        <Readout />
      </HeldClock>,
    );
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('300');
  });

  it('keeps the speed a declared `rate` gives, and takes a new one', () => {
    let speed = 0;
    function Speed() {
      speed = useTrialClock()?.speed ?? 0;
      return null;
    }
    const { rerender } = render(
      <HeldClock spec={{ duration: 1000, rate: 2 }} at={300}>
        <Speed />
      </HeldClock>,
    );
    expect(speed).toBe(2);
    rerender(
      <HeldClock spec={{ duration: 1000, rate: 4 }} at={300}>
        <Speed />
      </HeldClock>,
    );
    expect(speed).toBe(4);
  });

  it('syncs once, so a frame listener draws the held moment with no frame loop', () => {
    render(
      <HeldClock spec={{ duration: 1000 }} at={250}>
        <Drawn />
      </HeldClock>,
    );
    expect(screen.getByLabelText('drawn')).toHaveTextContent('250');
  });

  it('draws a frame held at the time its clock opens', () => {
    render(
      <HeldClock spec={{ duration: 1000, start: 200 }} at={200}>
        <Drawn />
      </HeldClock>,
    );
    expect(screen.getByLabelText('drawn')).toHaveTextContent('200');
  });

  it('moves the clock it holds to a new `at` rather than opening another', () => {
    const handles = new Set<TrialClockHandle | null>();
    function Handle() {
      handles.add(useTrialClockHandle());
      return null;
    }
    const held = (at: number) => (
      <HeldClock spec={{ duration: 1000 }} at={at}>
        <Handle />
        <Readout />
        <Drawn />
      </HeldClock>
    );
    const { rerender } = render(held(100));
    rerender(held(600));
    expect(handles.size).toBe(1);
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('600');
    expect(screen.getByLabelText('drawn')).toHaveTextContent('600');
  });

  it('runs a clock that is not seekable on to a later `at`, and opens it again for an earlier one', () => {
    const spec = { duration: 1000, seekable: false, step: 100 };
    const held = (at: number) => (
      <HeldClock spec={spec} at={at}>
        <Readout />
        <Drawn />
      </HeldClock>
    );
    const { rerender } = render(held(300));
    rerender(held(700));
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('700');
    expect(screen.getByLabelText('drawn')).toHaveTextContent('700');
    rerender(held(200));
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('200');
    expect(screen.getByLabelText('drawn')).toHaveTextContent('200');
  });

  it.each([
    ['no mix', {}],
    ['a mix', { mix: emptyMix }],
  ])('warns once for a clock with %s, not seekable, held before the time it opens', (_, made) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spec = { duration: 1000, seekable: false, step: 50, start: 500, ...made };
    const held = (at: number) => (
      <HeldClock spec={spec} at={at}>
        <Readout />
      </HeldClock>
    );
    const { rerender } = render(held(100));
    rerender(held(200));
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('500');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('opens at 500ms'));
    warn.mockRestore();
  });

  it.each([
    ['held late', {}, 9000],
    ['that starts late', { start: 9000 }, 9500],
  ])('reaches an `at` before the history of a mix clock %s', (_name, late, from) => {
    const spec = { duration: 10_000, keep: 1000, mix: emptyMix, ...late };
    const held = (at: number) => (
      <HeldClock spec={spec} at={at}>
        <Readout />
      </HeldClock>
    );
    const { rerender } = render(held(from));
    for (const at of [0, from, 300]) {
      rerender(held(at));
      expect(screen.getByLabelText('elapsed')).toHaveTextContent(new RegExp(`^${at}$`));
    }
  });

  it('runs a clock that is not seekable there from its start, `step` ms a frame', () => {
    render(
      <HeldClock spec={{ duration: 1000, seekable: false, step: 100 }} at={300}>
        <Readout />
      </HeldClock>,
    );
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('300');
  });

  it('warns, and stays at the start, for a clock it can neither seek nor run', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <HeldClock spec={{ duration: 1000, seekable: false }} at={300}>
        <Readout />
      </HeldClock>,
    );
    expect(screen.getByLabelText('elapsed')).toHaveTextContent('0');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not seekable'));
    warn.mockRestore();
  });

  it('warns once per declaration, however many frames hold it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const frames = () => (
      <ClockFrames aria-label="Run" spec={{ duration: 1000, seekable: false }} every={100}>
        <Readout />
      </ClockFrames>
    );
    const { rerender } = render(frames());
    rerender(frames());
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('HeldClock moving a clock it keeps', () => {
  it('runs a clock that is not seekable on once the new `at` commits, not while it renders', () => {
    let phase = 'idle';
    const heard: string[] = [];
    function Mark() {
      useLayoutEffect(() => {
        phase = 'committed';
      });
      return null;
    }
    function Listen() {
      useClockFrame(() => heard.push(phase));
      return null;
    }
    const spec = { duration: 1000, seekable: false, step: 100 };
    const held = (at: number) => (
      <HeldClock spec={spec} at={at}>
        <Mark />
        <Listen />
      </HeldClock>
    );
    const { rerender } = render(held(300));
    heard.length = 0;
    phase = 'rendering';
    rerender(held(700));
    expect(heard.length).toBeGreaterThan(0);
    expect(heard).not.toContain('rendering');
  });

  it('leaves the clock the screen shows where it stands while a new `at` waits to commit', async () => {
    const never = new Promise<never>(() => {});
    function Suspends() {
      use(never);
      return null;
    }
    let shown: TrialClockHandle | null = null;
    function Grab() {
      const handle = useTrialClockHandle();
      useLayoutEffect(() => {
        shown = handle;
      });
      return null;
    }
    let go = (): void => {};
    function Host() {
      const [at, setAt] = useState(100);
      const [wait, setWait] = useState(false);
      go = () =>
        startTransition(() => {
          setAt(600);
          setWait(true);
        });
      return (
        <Suspense fallback={null}>
          <HeldClock spec={{ duration: 1000 }} at={at}>
            <Grab />
            {wait ? <Suspends /> : null}
          </HeldClock>
        </Suspense>
      );
    }
    render(<Host />);
    await act(async () => go());
    expect((shown as TrialClockHandle | null)?.clock.elapsed).toBe(100);
  });

  it('draws the end of the run for a frame listener mounted as the clock runs there', () => {
    const spec = { duration: 1000, seekable: false, step: 100 };
    const { rerender } = render(
      <HeldClock spec={spec} at={500}>
        <Readout />
      </HeldClock>,
    );
    rerender(
      <HeldClock spec={spec} at={1000}>
        <Readout />
        <Drawn />
      </HeldClock>,
    );
    expect(screen.getByLabelText('drawn')).toHaveTextContent('1000');
  });
});

describe('HeldClock’s frame listeners', () => {
  const heard = vi.fn<(elapsed: number) => void>();
  function Hears() {
    useClockFrame(heard);
    return null;
  }
  const held = (spec: ClockCapability, at: number, children: ReactElement | null) => (
    <HeldClock spec={spec} at={at}>
      {children}
    </HeldClock>
  );
  const times = () => heard.mock.calls.map(([elapsed]) => elapsed);

  it.each<[string, ClockCapability]>([
    ['seekable', { duration: 1000 }],
    ['not seekable', { duration: 1000, seekable: false, step: 100 }],
  ])('hear each held moment once, on a clock that is %s, whenever they mount', (_name, spec) => {
    heard.mockClear();
    const { rerender } = render(held(spec, 300, <Hears key="a" />));
    expect(times()).toEqual([300]);
    rerender(held(spec, 700, <Hears key="a" />));
    expect(times()).toEqual([300, 700]);
    rerender(held(spec, 700, <Hears key="late" />));
    expect(times()).toEqual([300, 700, 700]);
    // Mounted in the commit that moves the clock.
    rerender(held(spec, 900, <Hears key="moved" />));
    expect(times()).toEqual([300, 700, 700, 900]);
  });
});

describe('HeldClock at a pass boundary', () => {
  it('shows the end of the pass it closes, not the start of the next', () => {
    let seen: { pass: number; phase: number } | null = null;
    function Phase() {
      const clock = useTrialClock();
      seen = clock ? { pass: clock.pass, phase: clock.phase } : null;
      return null;
    }
    render(
      <HeldClock spec={{ duration: 400, loop: true }} at={400}>
        <Phase />
      </HeldClock>,
    );
    expect(seen).toEqual({ pass: 0, phase: 1 });
  });

  it('finds the line where the pass length is not a whole number of ms', () => {
    let seen: { pass: number; phase: number } | null = null;
    function Phase() {
      const clock = useTrialClock();
      seen = clock ? { pass: clock.pass, phase: clock.phase } : null;
      return null;
    }
    const duration = 1000 / 60;
    render(
      <HeldClock spec={{ duration, loop: true }} at={3 * duration}>
        <Phase />
      </HeldClock>,
    );
    expect(seen).toEqual({ pass: 2, phase: 1 });
  });
});

describe('a clock that is not seekable, against a seekable one', () => {
  const PASSES = { duration: 1000 / 3, loop: 3 };
  const FORWARD = { ...PASSES, seekable: false, step: 70 };
  function Place() {
    const clock = useTrialClock();
    return <output aria-label="place">{clock && `${clock.pass}:${clock.phase}`}</output>;
  }
  const places = () => screen.getAllByLabelText('place').map((o) => o.textContent);
  /** What `element` shows for each clock. */
  const shown = (element: (spec: typeof PASSES) => ReactElement) =>
    [PASSES, FORWARD, { ...FORWARD, mix: emptyMix }].map((spec) => {
      const { unmount } = render(element(spec));
      const read = places();
      unmount();
      return read;
    });

  it('shows the same frame at each pass boundary', () => {
    const [seeks, runs, mixes] = shown((spec) => (
      <ClockFrames aria-label="Run" spec={spec} every={PASSES.duration / 2} passes="all">
        <Place />
      </ClockFrames>
    ));
    expect([0, 2, 4, 6].map((i) => seeks?.[i])).toEqual(['0:0', '1:0', '2:0', '2:1']);
    expect(runs).toEqual(seeks);
    expect(mixes).toEqual(seeks);
  });

  it('is held on the end of the pass it closes, moved there too', () => {
    const [seeks, runs, mixes] = shown((spec) => (
      <HeldClock spec={spec} at={2 * PASSES.duration}>
        <Place />
      </HeldClock>
    ));
    expect(seeks).toEqual(['1:1']);
    expect(runs).toEqual(seeks);
    expect(mixes).toEqual(seeks);

    let phase = 0;
    function Frame() {
      const clock = useTrialClock();
      useClockFrame(() => {
        phase = clock?.phase ?? -1;
      });
      return null;
    }
    const held = (at: number) => (
      <HeldClock spec={FORWARD} at={at}>
        <Frame />
      </HeldClock>
    );
    const { rerender } = render(held(100));
    rerender(held(PASSES.duration));
    expect(phase).toBe(1);
  });
});

describe('ClockFrames of a clock that is not seekable', () => {
  const frames = (spec: ClockCapability, every = 250) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <ClockFrames aria-label="Run" spec={{ seekable: false, ...spec }} every={every}>
        {(at) => (
          <>
            {at}@<Readout />
          </>
        )}
      </ClockFrames>,
    );
    const cells = [...container.querySelectorAll('figure')].map((f) => f.textContent);
    const warned = warn.mock.calls.length;
    warn.mockRestore();
    return { cells, warned };
  };

  it.each<[string, ClockCapability, number[]]>([
    ['partway', { duration: 1000, start: 600, step: 100 }, [600, 750, 1000]],
    ['on a frame', { duration: 1000, start: 500, step: 100 }, [500, 750, 1000]],
    ['at its end', { duration: 1000, start: 'end', step: 100 }, [1000]],
    ['past its first pass', { duration: 1000, loop: 3, start: 2100, step: 100 }, [2100]],
  ])('walks from where one that opens %s opens', (_, spec, times) => {
    const { cells, warned } = frames(spec);
    expect(cells).toEqual(times.map((t) => `${t}@${t}${t} ms`));
    expect(warned).toBe(0);
  });

  it('shows its opening alone, with a warning, for one with no step', () => {
    expect(frames({ duration: 1000, start: 300 })).toEqual({
      cells: ['300@300300 ms'],
      warned: 1,
    });
  });
});

describe('ClockFrames', () => {
  it('caps an endless loop walked through every pass', () => {
    render(
      <ClockFrames aria-label="Spin" spec={{ duration: 400, loop: true }} every={100} passes="all">
        <Readout />
      </ClockFrames>,
    );
    expect(screen.getAllByLabelText('elapsed')).toHaveLength(256);
    expect(screen.getByText(/Showing the first 256 steps/)).toBeInTheDocument();
  });

  it('shows each frame of a looping pass under a clock held at its time', () => {
    render(
      <ClockFrames aria-label="Spin" spec={{ duration: 400, loop: true }} every={100}>
        <Readout />
      </ClockFrames>,
    );
    expect(screen.getAllByLabelText('elapsed').map((o) => o.textContent)).toEqual([
      '0',
      '100',
      '200',
      '300',
    ]);
    expect(screen.getAllByRole('figure').at(2)?.querySelector('figcaption')).toHaveTextContent(
      '200 ms',
    );
  });

  function Phase() {
    const clock = useTrialClock();
    return <output aria-label="phase">{clock ? `${clock.pass}:${clock.phase}` : 'none'}</output>;
  }

  it('shows each pass from its start where the line is no short decimal', () => {
    render(
      <ClockFrames aria-label="Spin" spec={{ duration: 0.1, loop: 4 }} every={0.1} passes="all">
        <Phase />
      </ClockFrames>,
    );
    expect(screen.getAllByLabelText('phase').map((o) => o.textContent)).toEqual([
      '0:0',
      '1:0',
      '2:0',
      '3:0',
      '3:1',
    ]);
  });

  it("shows a frame on a pass's line as the next pass's start", () => {
    render(
      <ClockFrames aria-label="Spin" spec={{ duration: 1000, loop: 2 }} every={250} passes="all">
        <Phase />
      </ClockFrames>,
    );
    expect(screen.getAllByLabelText('phase').map((o) => o.textContent)).toEqual([
      '0:0',
      '0:0.25',
      '0:0.5',
      '0:0.75',
      '1:0',
      '1:0.25',
      '1:0.5',
      '1:0.75',
      '1:1',
    ]);
  });

  it('draws its first frame through a frame listener', () => {
    render(
      <ClockFrames aria-label="Spin" spec={{ duration: 400 }} every={200}>
        <Drawn />
      </ClockFrames>,
    );
    expect(screen.getAllByLabelText('drawn').map((o) => o.textContent)).toEqual([
      '0',
      '200',
      '400',
    ]);
  });
});
