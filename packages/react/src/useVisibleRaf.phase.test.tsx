/** `phase: 'update'`: a loop producing state runs ahead of the loops painting it, in the same animation frame. */
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useVisibleRaf, type VisibleRaf, type VisibleRafOptions } from './useVisibleRaf';

afterEach(() => { cleanup(); });

/** Frames requested while one runs wait for the next, as `requestAnimationFrame`'s do. */
function makeClock() {
  let next = 1;
  let time = 0;
  const queued = new Map<number, FrameRequestCallback>();
  return {
    requestFrame: (cb: FrameRequestCallback) => {
      const id = next++;
      queued.set(id, cb);
      return id;
    },
    cancelFrame: (id: number) => { queued.delete(id); },
    flush() {
      time += 16;
      const due = [...queued.values()];
      queued.clear();
      for (const cb of due) cb(time);
    },
  };
}

function Loop({ handle, frame, options }: {
  handle: { current: VisibleRaf | null };
  frame: (t: number, loop: VisibleRaf) => void;
  options: VisibleRafOptions;
}) {
  handle.current = useVisibleRaf(frame, options);
  return null;
}

/** A producer counting frames and asking the painter for one each time, and the painter recording what it saw. */
function mount(paintClock: ReturnType<typeof makeClock>, updateClock: ReturnType<typeof makeClock>) {
  let value = 0;
  const seen: number[] = [];
  const paint = { current: null as VisibleRaf | null };
  const update = { current: null as VisibleRaf | null };
  render(
    <>
      <Loop handle={paint} frame={() => { seen.push(value); }} options={paintClock} />
      <Loop
        handle={update}
        frame={(_t, loop) => { value++; paint.current!.request(); loop.request(); }}
        options={{ ...updateClock, phase: 'update' }}
      />
    </>,
  );
  return { seen, paint, update, value: () => value };
}

describe("useVisibleRaf phase: 'update'", () => {
  it('lands before the paint it asks for, in the same frame, whichever was scheduled first', () => {
    const clock = makeClock();
    const { seen, paint, update, value } = mount(clock, clock);
    act(() => { paint.current!.request(); update.current!.request(); });
    for (let i = 0; i < 4; i++) {
      seen.length = 0;
      act(() => { clock.flush(); });
      expect(seen).toEqual([value()]);
    }
    expect(value()).toBe(4);
  });

  it('runs an update before a paint on a new clock with the same timestamp', () => {
    const first = makeClock();
    const second = makeClock();
    const seen: number[] = [];
    let value = 0;
    const paint = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    const loops = (clock: ReturnType<typeof makeClock>) => (
      <>
        <Loop handle={paint} frame={() => seen.push(value)} options={second} />
        <Loop handle={update} frame={() => { value++; }} options={{ ...clock, phase: 'update' }} />
      </>
    );
    const { rerender } = render(loops(first));
    act(() => { update.current!.request(); first.flush(); });
    rerender(loops(second));
    act(() => { paint.current!.request(); update.current!.request(); second.flush(); });
    expect(seen).toEqual([2]);
  });

  it('defers a synchronous paint until the update that requested it finishes', () => {
    const clock = { requestFrame: (cb: FrameRequestCallback) => { cb(16); return 1; } };
    const paint = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    const seen: number[] = [];
    let value = 0;
    render(
      <>
        <Loop handle={paint} frame={() => seen.push(value)} options={clock} />
        <Loop handle={update} frame={() => {
          value = 1;
          paint.current!.request();
          value = 2;
        }} options={{ ...clock, phase: 'update' }} />
      </>,
    );
    act(() => { update.current!.request(); });
    expect(seen).toEqual([2]);
  });

  it('runs a paint it asked for with none scheduled in the same frame', () => {
    const clock = makeClock();
    const { seen, update } = mount(clock, clock);
    act(() => { update.current!.request(); });
    act(() => { clock.flush(); });
    expect(seen).toEqual([1]);
  });

  it('runs a paint it asked for in the same frame when it throws after asking', () => {
    const clock = makeClock();
    const seen: number[] = [];
    const paint = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    let value = 0;
    render(
      <>
        <Loop handle={paint} frame={() => { seen.push(value); }} options={clock} />
        <Loop
          handle={update}
          frame={() => { value++; paint.current!.request(); throw new Error('after asking'); }}
          options={{ ...clock, phase: 'update' }}
        />
      </>,
    );
    act(() => { update.current!.request(); });
    act(() => { expect(() => clock.flush()).toThrow('after asking'); });
    expect(seen).toEqual([1]);
  });

  it('leaves an update another update asks for during its frame to the next frame, paint or no paint', () => {
    const clock = makeClock();
    const paint = { current: null as VisibleRaf | null };
    const first = { current: null as VisibleRaf | null };
    const second = { current: null as VisibleRaf | null };
    const seen: string[] = [];
    let asked = false;
    render(
      <>
        <Loop
          handle={first}
          frame={() => {
            seen.push('first');
            if (!asked) { asked = true; second.current!.request(); }
            paint.current!.request();
          }}
          options={{ ...clock, phase: 'update' }}
        />
        <Loop handle={paint} frame={() => { seen.push('paint'); }} options={clock} />
        <Loop handle={second} frame={() => { seen.push('second'); }} options={{ ...clock, phase: 'update' }} />
      </>,
    );
    act(() => { first.current!.request(); paint.current!.request(); });
    act(() => { clock.flush(); });
    expect(seen).toEqual(['first', 'paint']);
    seen.length = 0;
    act(() => { clock.flush(); });
    expect(seen).toEqual(['second']);
  });

  it('leaves an update a paint asks for to the next frame, ahead of every paint there', () => {
    const clock = makeClock();
    const a = { current: null as VisibleRaf | null };
    const b = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    const seen: string[] = [];
    let frames = 0;
    render(
      <>
        <Loop
          handle={a}
          frame={(_t, loop) => {
            seen.push('a');
            if (frames++ === 0) { loop.request(); update.current!.request(); }
          }}
          options={clock}
        />
        <Loop handle={update} frame={() => { seen.push('update'); }} options={{ ...clock, phase: 'update' }} />
        <Loop handle={b} frame={(_t, loop) => { seen.push('b'); if (frames === 1) loop.request(); }} options={clock} />
      </>,
    );
    act(() => { a.current!.request(); b.current!.request(); });
    act(() => { clock.flush(); });
    expect(seen).toEqual(['a', 'b']);
    seen.length = 0;
    act(() => { clock.flush(); });
    expect(seen).toEqual(['update', 'a', 'b']);
  });

  // The replacement is a paint asked for from inside an update's frame, so it runs once the updates are done, in the frame
  // the update wrote; the paint whose frame ran the update leaves it alone rather than consuming it.
  it('runs a paint an update canceled and asked for again from inside the paint\'s own frame once, as the replacement', () => {
    const clock = makeClock();
    const paint = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    const painted: number[] = [];
    render(
      <>
        <Loop handle={paint} frame={(t) => { painted.push(t); }} options={clock} />
        <Loop
          handle={update}
          frame={() => { paint.current!.cancel(); paint.current!.request(); }}
          options={{ ...clock, phase: 'update' }}
        />
      </>,
    );
    act(() => { paint.current!.request(); update.current!.request(); });
    act(() => { clock.flush(); });
    expect(painted).toEqual([16]);
    act(() => { clock.flush(); });
    act(() => { clock.flush(); });
    expect(painted).toEqual([16]);
  });

  describe.each([2, 3])('with %i updates due, each asking for a paint of its own', (count) => {
    it.each(['first', 'last', 'never'] as const)('runs them all before any paint, one scheduled %s', (scheduled) => {
      const clock = makeClock();
      const other = makeClock();
      const seen: string[] = [];
      const loops = new Map<string, { current: VisibleRaf | null }>();
      const loop = (name: string, options: VisibleRafOptions, frame: () => void = () => {}) => {
        const handle = { current: null as VisibleRaf | null };
        loops.set(name, handle);
        return <Loop key={name} handle={handle} frame={() => { seen.push(name); frame(); }} options={options} />;
      };
      const ask = (name: string) => loops.get(name)!.current!.request();
      const ids = Array.from({ length: count }, (_, i) => i);
      render(
        <>
          {loop('paint', clock)}
          {loop('elsewhere', { ...other, phase: 'update' })}
          {ids.map((i) => loop(`paint${i}`, clock))}
          {ids.map((i) => loop(`update${i}`, { ...clock, phase: 'update' }, () => ask(`paint${i}`)))}
        </>,
      );
      act(() => {
        ask('elsewhere');
        if (scheduled === 'first') ask('paint');
        for (const i of ids) ask(`update${i}`);
        if (scheduled === 'last') ask('paint');
      });
      act(() => { clock.flush(); });
      expect(seen).toEqual([
        ...ids.map((i) => `update${i}`), ...ids.map((i) => `paint${i}`), ...(scheduled === 'never' ? [] : ['paint']),
      ]);
      act(() => { clock.flush(); });
      expect(seen).toHaveLength(2 * count + (scheduled === 'never' ? 0 : 1));
      act(() => { other.flush(); });
      expect(seen.at(-1)).toBe('elsewhere');
    });
  });

  it('runs the paint an update asked for on its own clock when it runs inside another clock\'s update', () => {
    const outer = makeClock();
    const inner = makeClock();
    const paint = { current: null as VisibleRaf | null };
    const nested = { current: null as VisibleRaf | null };
    const update = { current: null as VisibleRaf | null };
    const seen: string[] = [];
    render(
      <>
        <Loop handle={paint} frame={() => { seen.push('paint'); }} options={inner} />
        <Loop
          handle={nested}
          frame={() => { seen.push('nested'); paint.current!.request(); }}
          options={{ ...inner, phase: 'update' }}
        />
        <Loop
          handle={update}
          frame={() => { inner.flush(); seen.push('outer'); }}
          options={{ ...outer, phase: 'update' }}
        />
      </>,
    );
    act(() => { nested.current!.request(); update.current!.request(); });
    act(() => { outer.flush(); });
    expect(seen).toEqual(['nested', 'paint', 'outer']);
  });

  it('leaves loops on another clock alone', () => {
    const paintClock = makeClock();
    const updateClock = makeClock();
    const { seen, update } = mount(paintClock, updateClock);
    act(() => { update.current!.request(); });
    act(() => { updateClock.flush(); });
    expect(seen).toEqual([]);
    act(() => { paintClock.flush(); });
    expect(seen).toEqual([1]);
  });

  it('leaves an update canceled and asked for again from another update\'s frame to its own next frame', () => {
    const clock = makeClock();
    const first = { current: null as VisibleRaf | null };
    const second = { current: null as VisibleRaf | null };
    const paint = { current: null as VisibleRaf | null };
    let ran = 0;
    render(
      <>
        <Loop handle={paint} frame={() => {}} options={clock} />
        <Loop
          handle={first}
          frame={() => { second.current!.cancel(); second.current!.request(); }}
          options={{ ...clock, phase: 'update' }}
        />
        <Loop handle={second} frame={() => { ran++; }} options={{ ...clock, phase: 'update' }} />
      </>,
    );
    act(() => { paint.current!.request(); first.current!.request(); second.current!.request(); });
    act(() => { clock.flush(); });
    expect(ran).toBe(0);
    act(() => { clock.flush(); });
    expect(ran).toBe(1);
  });
});

it('moves an outstanding frame to the update phase before an earlier paint runs', () => {
  const clock = makeClock();
  const paint = { current: null as VisibleRaf | null };
  const changing = { current: null as VisibleRaf | null };
  const seen: string[] = [];
  function Host({ phase }: { phase: 'paint' | 'update' }) {
    return <>
      <Loop handle={paint} frame={() => { seen.push('paint'); }} options={clock} />
      <Loop handle={changing} frame={() => { seen.push('changing'); }} options={{ ...clock, phase }} />
    </>;
  }
  const view = render(<Host phase="paint" />);
  act(() => { paint.current!.request(); changing.current!.request(); });
  view.rerender(<Host phase="update" />);
  act(() => clock.flush());
  expect(seen).toEqual(['changing', 'paint']);
});
