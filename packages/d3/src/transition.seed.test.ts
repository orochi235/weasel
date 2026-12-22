import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import * as liveTransitions from './liveTransitions';
import type { D3Selection } from './types';
import { createTransitionRig, settled, type Datum, type Pose } from './transitionRig.fixture';

const rect = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });

describe('d3Bind transition — seeding prior poses', () => {
  it('writes none to a node a scene subscriber replaced on hearing another', () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }, { id: 'b', x: 0 }]));
    let sel!: D3Selection<Datum, Pose>;
    act(() => {
      sel = s.bind([{ id: 'a', x: 100 }, { id: 'b', x: 100 }]);
    });
    const b = asNodeId('b');
    let replaced = false;
    const off = s.scene.current.subscribe(() => {
      if (replaced || s.x('a') !== 0) return;
      replaced = true;
      s.scene.current.remove(b);
      s.scene.current.add({ id: b, kind: 'mark', layer: 'graph', pose: rect(7), data: {} });
    });
    act(() => void sel.transition().duration(100).end());
    off();
    expect(replaced).toBe(true);
    expect(s.x('b')).toBe(7);
  });
});

describe('d3Bind transition — started while its layer is locked', () => {
  it('is refused having changed nothing, and runs whole once unlocked', async () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    let sel!: D3Selection<Datum, Pose>;
    act(() => {
      sel = s.bind([{ id: 'a', x: 100 }]);
    });
    const t = sel.transition().duration(100);
    act(() => s.scene.current.setLayerLocked('graph', true));
    expect(() => t.end()).toThrow(/locked/);
    expect(s.x('a')).toBe(100);
    act(() => s.scene.current.setLayerLocked('graph', false));
    let end!: Promise<void>;
    act(() => {
      end = t.end();
    });
    expect(s.x('a')).toBe(0);
    s.play(200);
    expect(await settled(end)).toBe(true);
    expect(s.x('a')).toBe(100);
  });
});

describe('d3Bind transition — a hold whose node leaves the scene', () => {
  it('ends at the next frame rather than at its duration', async () => {
    const s = createTransitionRig();
    let end!: Promise<void>;
    act(() => {
      end = s.bind([{ id: 'a', x: 0 }]).transition().duration(100_000).end();
    });
    s.play(100);
    act(() => s.scene.current.remove(asNodeId('a')));
    s.play(100);
    expect(await settled(end)).toBe(true);
  });
});

describe('d3Bind transition — a removal its locked layer refuses', () => {
  it('leaves the node, reports it, and still ends', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    let end!: Promise<void>;
    act(() => {
      s.binding([]).exit((exit) => {
        end = exit.transition().duration(100).remove().end();
      }).join();
    });
    s.play(50);
    act(() => s.scene.current.setLayerLocked('graph', true));
    s.play(100);
    expect(await settled(end)).toBe(true);
    expect(s.x('a')).toBe(0);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe('d3Bind transition — a delay callback interrupting its own transition', () => {
  it('leaves no animation waiting out the delay', () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    act(() => {
      const t = s.bind([{ id: 'a', x: 50 }]).transition().delay(() => {
        t.interrupt();
        return 60_000;
      });
      void t.end();
    });
    expect(s.animator().isActive()).toBe(false);
  });
});

it('does not seed or track a reclaimed lazy removal', async () => {
  const s = createTransitionRig();
  act(() => void s.bind([{ id: 'a', x: 0 }]));
  const removal = s.bind([{ id: 'a', x: 100 }]).transition().remove();
  const latest = s.bind([{ id: 'a', x: 200 }]);
  const track = vi.spyOn(liveTransitions, 'trackItem');
  await removal.end();
  const tracked = track.mock.calls.length;
  track.mockRestore();
  expect(tracked).toBe(0);
  expect(s.x('a')).toBe(200);
  expect(s.animator().isActive()).toBe(false);
  latest.interrupt();
});

it('allows a scene subscriber to interrupt while the seed is published', async () => {
  const s = createTransitionRig();
  act(() => void s.bind([{ id: 'a', x: 0 }]));
  const selection = s.bind([{ id: 'a', x: 100 }]);
  const off = s.scene.current.subscribe(() => selection.interrupt());
  const start = vi.fn();
  const track = vi.spyOn(liveTransitions, 'trackItem');
  const untrack = vi.spyOn(liveTransitions, 'untrackItem');
  const end = selection.transition().on('start', start).end();
  const registrations = track.mock.calls.map(([animator, key, stop]) => [animator, key, stop]);
  const releases = [...untrack.mock.calls];
  track.mockRestore();
  untrack.mockRestore();
  off();
  expect(await settled(end)).toBe(true);
  expect(registrations).toHaveLength(1);
  expect(releases).toEqual(registrations);
  expect(start).not.toHaveBeenCalled();
  expect(s.animator().isActive()).toBe(false);
});

it('uses the joined pose even when an intervening edit places the mark somewhere else', async () => {
  const s = createTransitionRig();
  s.bind([{ id: 'a', x: 0 }]);
  const joined = s.bind([{ id: 'a', x: 100 }]);
  const transition = joined.transition().duration(100);
  s.scene.current.setPose(joined.ids[0], rect(150));
  const end = transition.end();
  s.play(100);
  await end;
  expect(s.x('a')).toBe(100);
});

it('retires a prior seed when the same mark is joined again', async () => {
  const s = createTransitionRig();
  s.bind([{ id: 'a', x: 0 }]);
  const prior = s.bind([{ id: 'a', x: 100 }]).filter(() => true);
  s.bind([{ id: 'a', x: 200 }]);
  const end = prior.transition().duration(100).end();
  expect(s.x('a')).toBe(200);
  s.play(100);
  await end;
  expect(s.x('a')).toBe(200);
});
