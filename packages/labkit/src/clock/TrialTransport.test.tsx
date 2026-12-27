import { kit, mix as makeMix, type Transport } from '@msb235/blits';
import { act, fireEvent, screen } from '@testing-library/react';
import { actSettled, renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { LabContext, type LabContextValue } from '../lab/LabContext';
import { it as liveTest } from '../testing/liveTest';
import { requireValue } from '../testing/require';
import { TrialTransport, type TrialTransportProps } from './TrialTransport';
import { transportHoldOf } from './transportHold';
import type { ClockCapability, TrialClock } from './trialClock';

let clock: TrialClock | null = null;

function timed(spec: ClockCapability | undefined, props: TrialTransportProps = {}): Instrument {
  return {
    name: 'Timed',
    initialState: () => ({}),
    ...(spec ? { clock: spec } : {}),
    render: (ctx) => {
      clock = ctx.trial.clock ?? null;
      return (
        <>
          <TrialTransport {...props} />
          <input aria-label="field" />
          <canvas aria-label="stage" tabIndex={0} />
          <div role="tablist">
            <div role="tab" aria-label="tab" tabIndex={0} />
          </div>
        </>
      );
    },
  };
}

const mountLab = (instrument: Instrument) =>
  renderSettled(<Lab instruments={[instrument]} />, {
    wrapper: withIcons,
  });

const mountTimed = (spec: ClockCapability | undefined, props?: TrialTransportProps) =>
  mountLab(timed(spec, props));

const it = liveTest.extend<{ mount: typeof mountTimed }>({
  mount: async ({ live }, provide) => provide(live(mountTimed)),
});

const c = () => clock as TrialClock;
const press = (name: string) => act(() => fireEvent.click(screen.getByRole('button', { name })));
// A key lands where focus is, so the target takes the focus first.
const key = (k: string, target: Element = document.body) =>
  act(() => {
    (target as HTMLElement).focus();
    fireEvent.keyDown(target, { key: k });
  });

afterEach(() => {
  clock = null;
  vi.useRealTimers();
});

describe('<TrialTransport>', () => {
  it('renders nothing for a trial without a clock', async ({ mount }) => {
    await mount(undefined);
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  });

  it('plays at the chosen speed and pauses', async ({ mount }) => {
    await mount({ duration: 3_600_000 });
    fireEvent.keyDown(screen.getByRole('slider', { name: /rate/i }), {
      key: 'ArrowRight',
    });
    expect(c().rate).toBe(0);
    press('Play');
    expect(c().rate).toBe(2);
    press('Pause');
    expect(c().rate).toBe(0);
  });

  it("shows the clock's origin and opens at its speed", async ({ mount }) => {
    await mount({ duration: 3000, origin: -500, speed: 0.5 });
    expect(screen.getByTestId('timeline-time')).toHaveTextContent('\u22120.50s / 2.50s');
    press('Play');
    expect(c().rate).toBe(0.5);
  });

  it('shares the chosen speed between two transports over one clock', async ({ live }) => {
    const twice: Instrument = {
      ...timed({ duration: 3_600_000 }),
      render: (ctx) => {
        clock = ctx.trial.clock ?? null;
        return (
          <>
            <TrialTransport />
            <TrialTransport />
          </>
        );
      },
    };
    await live(mountLab)(twice);
    const [first] = screen.getAllByRole('slider', { name: /rate/i });
    fireEvent.keyDown(first as HTMLElement, { key: 'ArrowRight' });
    await live(actSettled)(async () =>
      fireEvent.click(screen.getAllByRole('button', { name: 'Play' })[1] as HTMLElement),
    );
    expect(c().rate).toBe(2);
  });

  it('reverses and scrubs a seekable clock', async ({ mount }) => {
    // Reversed from mid-span: a clock running backward stops at 0, which a stalled worker reaches from near it.
    await mount({ duration: 3_600_000, rate: 1 });
    act(() => c().seek(1_800_000));
    act(() => {
      fireEvent.click(screen.getByRole('switch', { name: 'Reverse' }));
    });
    expect(c().rate).toBe(-1);
    act(() => {
      fireEvent.keyDown(screen.getByRole('slider', { name: 'Position' }), {
        key: 'End',
      });
    });
    expect(c().elapsed).toBe(3_600_000);
  });

  it('offers neither on a clock that only runs forward', async ({ mount }) => {
    await mount({ duration: 1000, seekable: false });
    expect(screen.queryByRole('switch', { name: 'Reverse' })).toBeNull();
    expect(screen.queryByRole('slider', { name: 'Position' })).toBeNull();
  });

  it('shows the playhead within the current pass of a looping clock', async ({ mount }) => {
    await mount({ duration: 1000, loop: true });
    act(() => c().seek(2300));
    expect(screen.getByRole('slider', { name: 'Position' })).toHaveAttribute(
      'aria-valuenow',
      '300',
    );
    act(() => {
      fireEvent.keyDown(screen.getByRole('slider', { name: 'Position' }), {
        key: 'Home',
      });
    });
    expect(c().elapsed).toBe(2000);
  });

  it('holds End, and a scrub to the far right, at the end of the current pass of a loop', async ({
    mount,
  }) => {
    await mount({ duration: 1000, loop: 3 });
    const slider = () => screen.getByRole('slider', { name: 'Position' });
    act(() => c().seek(1300));
    for (let i = 0; i < 3; i++) {
      act(() => {
        fireEvent.keyDown(slider(), { key: 'End' });
      });
      expect(c().elapsed).toBe(2000);
      expect(c().pass).toBe(1);
      expect(slider()).toHaveAttribute('aria-valuenow', '1000');
    }
    act(() => {
      fireEvent.keyDown(slider(), { key: 'Home' });
    });
    expect(c().elapsed).toBe(1000);
  });

  it('plays a finished run again from the start', async ({ mount }) => {
    await mount({ duration: 1000 });
    act(() => c().seek(1000));
    press('Play');
    expect(c().elapsed).toBe(0);
    expect(c().rate).toBe(1);
  });

  it('plays a run played backward to its start again from its end', async ({ mount }) => {
    await mount({ duration: 1000, loop: 2 });
    act(() => {
      fireEvent.click(screen.getByRole('switch', { name: 'Reverse' }));
    });
    expect(c().elapsed).toBe(0);
    press('Play');
    expect(c().elapsed).toBe(2000);
    expect(c().rate).toBe(-1);
  });

  it('replays a run played backward to its start, backward', async ({ mount }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000, rate: -1, start: 'end' }, { replay: 3000 });
    act(() => c().seek(0));
    act(() => vi.advanceTimersByTime(3000));
    expect(c().elapsed).toBe(1000);
    expect(c().rate).toBe(-1);
  });

  it('replays a mix run played backward to the end of its history, from its end', async ({
    mount,
  }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const mix = (transport: Transport) => makeMix(kit({}), { transport });
    await mount({ duration: 10_000, keep: 1000, rate: -1, start: 'end', mix }, { replay: 3000 });
    act(() => c().seek(0));
    expect(c().elapsed).toBe(9000);
    act(() => vi.advanceTimersByTime(3000));
    expect([c().elapsed, c().rate]).toEqual([10_000, -1]);
  });

  it('replays a finished run that is not seekable from its start', async ({ mount }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000, seekable: false, rate: 1 }, { replay: 3000 });
    act(() => {
      const now = performance.now();
      c().sync(now);
      c().sync(now + 5000);
    });
    expect(c().ended).toBe(true);
    act(() => vi.advanceTimersByTime(3000));
    expect(c().elapsed).toBe(0);
    expect(c().rate).toBe(1);
  });

  it('replays a finished run after its hold, until the transport is touched', async ({ mount }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000 }, { replay: 3000 });
    act(() => c().seek(1000));
    act(() => vi.advanceTimersByTime(2999));
    expect(c().elapsed).toBe(1000);
    act(() => vi.advanceTimersByTime(1));
    expect(c().elapsed).toBe(0);
    expect(c().rate).toBe(1);

    press('Pause');
    act(() => c().seek(1000));
    act(() => vi.advanceTimersByTime(5000));
    expect(c().elapsed).toBe(1000);
  });

  it('holds a run that finishes again before a render for the whole of its replay', async ({
    mount,
  }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000 }, { replay: 3000 });
    act(() => c().seek(1000));
    act(() => vi.advanceTimersByTime(2500));
    act(() => {
      c().seek(400);
      c().seek(1000);
    });
    act(() => vi.advanceTimersByTime(2999));
    expect([c().elapsed, c().rate]).toEqual([1000, 0]);
    act(() => vi.advanceTimersByTime(1));
    expect([c().elapsed, c().rate]).toEqual([0, 1]);
  });

  it('replays nothing once the clock is worked by hand before the transport renders again', async ({
    mount,
  }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000 }, { replay: 3000 });
    act(() => c().seek(1000));
    // Outside act, so the timer fires before React renders the change and cleans up the old effect.
    transportHoldOf(c()).touch();
    c().seek(400);
    vi.advanceTimersByTime(3000);
    expect(c().elapsed).toBe(400);
    expect(c().rate).toBe(0);
    await act(async () => {});
  });

  it.for([
    ['before the transport renders again', (start: () => void) => start()] as const,
    ['and rendered', (start: () => void) => act(start)] as const,
  ])(
    'leaves alone a ramp started just before the replay is due, %s',
    async ([, started], { mount }) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      await mount({ duration: 1000 }, { replay: 3000 });
      act(() => c().seek(1000));
      act(() => vi.advanceTimersByTime(2999));
      started(() => c().ramp(-1, 500));
      vi.advanceTimersByTime(1);
      expect(c().elapsed).toBe(1000);
      expect(c().heading?.to).toBe(-1);
      await act(async () => {});
    },
  );

  it('keeps replaying after a key that changes nothing', async ({ mount }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000, speeds: [0.5, 1] }, { replay: 3000, keys: true });
    key('>');
    act(() => c().seek(1000));
    act(() => vi.advanceTimersByTime(3000));
    expect(c().elapsed).toBe(0);
    expect(c().rate).toBe(1);
  });

  it('holds a finished run for the whole of a replay longer than one timer holds', async ({
    mount,
  }) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount({ duration: 1000 }, { replay: 2 ** 31 });
    act(() => c().seek(1000));
    act(() => vi.advanceTimersByTime(1));
    expect(c().elapsed).toBe(1000);
  });

  it("offers the clock's speeds, and steps through them", async ({ mount }) => {
    await mount({ duration: 64_000, speeds: [1 / 16, 0.25, 1] }, { keys: true });
    key(' ');
    key('<');
    expect(c().rate).toBe(0.25);
    key('<');
    expect(c().rate).toBe(1 / 16);
    key('<');
    expect(c().rate).toBe(1 / 16);
    expect(screen.getByRole('slider', { name: /rate/i })).toHaveAttribute('aria-valuemax', '2');
  });

  it('reads a speed the way it is told to', async ({ mount }) => {
    await mount({ duration: 1000, speeds: [0.5, 1] }, { formatRate: (r) => `${1 / r} s/turn` });
    expect(screen.getByRole('slider', { name: /rate/i })).toHaveAttribute(
      'aria-valuetext',
      '1 s/turn',
    );
  });

  describe('with keys', () => {
    it('answers Space, the arrows, Home and End, R, and < and >', async ({ mount }) => {
      await mount({ duration: 1000 }, { keys: true });
      key(' ');
      expect(c().rate).toBe(1);
      key('>');
      expect(c().rate).toBe(2);
      key('<');
      key('<');
      expect(c().rate).toBe(0.5);
      key('r');
      expect(c().rate).toBe(-0.5);
      key(' ');
      expect(c().rate).toBe(0);
      key('End');
      expect(c().elapsed).toBe(1000);
      key('ArrowLeft');
      expect(c().elapsed).toBe(950);
      key('Home');
      key('ArrowRight');
      expect(c().elapsed).toBe(50);
    });

    it('leaves a key typed into a field, or pressed on a control, alone', async ({ mount }) => {
      await mount({ duration: 1000 }, { keys: true });
      key(' ', screen.getByRole('textbox', { name: 'field' }));
      key(' ', screen.getByRole('button', { name: 'Play' }));
      expect(c().rate).toBe(0);
    });

    it('answers every key but Space on a focused button', async ({ mount }) => {
      await mount({ duration: 1000 }, { keys: true });
      const play = screen.getByRole('button', { name: 'Play' });
      key('ArrowRight', play);
      expect(c().elapsed).toBe(50);
      key('End', play);
      expect(c().elapsed).toBe(1000);
    });

    it('leaves the arrows, Home and End to a focused tab', async ({ mount }) => {
      await mount({ duration: 1000 }, { keys: true });
      const tab = screen.getByRole('tab', { name: 'tab' });
      key('ArrowRight', tab);
      key('End', tab);
      expect(c().elapsed).toBe(0);
    });

    it("leaves a key pressed on the trial's canvas to the canvas", async ({ mount }) => {
      await mount({ duration: 1000 }, { keys: true });
      const stage = requireValue(document.querySelector('canvas[aria-label="stage"]'));
      key(' ', stage);
      key('ArrowRight', stage);
      key('r', stage);
      expect(c().rate).toBe(0);
      expect(c().elapsed).toBe(0);
    });

    it('plays the clock of the trial the key comes from, with two trials each keyed', async ({
      live,
    }) => {
      const clocks = new Map<string, TrialClock>();
      const keyed: Instrument = {
        ...timed({ duration: 1000 }),
        render: (ctx) => {
          if (ctx.trial.clock) clocks.set(ctx.trial.id, ctx.trial.clock);
          return (
            <>
              <TrialTransport keys />
              <div data-testid={`body-${ctx.trial.id}`} tabIndex={-1} />
            </>
          );
        },
      };
      let lab: LabContextValue | null = null;
      await live(renderSettled)(
        <Lab instruments={[keyed]}>
          <LabContext.Consumer>
            {(value) => {
              lab = value;
              return null;
            }}
          </LabContext.Consumer>
        </Lab>,
        { wrapper: withIcons },
      );
      await live(actSettled)(async () => (lab as LabContextValue | null)?.addTrial('Timed'));
      const [first, second] = [...clocks.keys()];
      key(' ', screen.getByTestId(`body-${second}`));
      expect(clocks.get(second as string)?.rate).toBe(1);
      expect(clocks.get(first as string)?.rate).toBe(0);
    });

    it('answers none without `keys`', async ({ mount }) => {
      await mount({ duration: 1000 });
      key(' ');
      expect(c().rate).toBe(0);
    });
  });
});
