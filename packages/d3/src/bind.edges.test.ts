import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { D3Selection } from './types';
import { createTransitionRig, settled, type Datum, type Pose } from './transitionRig.fixture';

describe('d3Bind.join — sparse data', () => {
  it('skips a hole: the selection holds the data present, and a transition over it ends', async () => {
    const s = createTransitionRig();
    const data: Datum[] = [];
    data[0] = { id: 'a', x: 0 };
    data[2] = { id: 'c', x: 20 };
    let sel!: D3Selection<Datum, Pose>;
    act(() => {
      sel = s.bind(data);
    });
    expect(sel.ids).toEqual(['a', 'c']);
    const seen: Array<[NodeId, number]> = [];
    sel.each((_d, id, i) => void seen.push([id, i]));
    expect(seen).toEqual([['a', 0], ['c', 1]]);
    let end!: Promise<void>;
    act(() => {
      end = sel.transition().duration(100).end();
    });
    s.play(200);
    expect(await settled(end)).toBe(true);
  });
});

const rect = (x: number): Pose => ({ x, y: 0, width: 10, height: 10 });

describe('d3Bind.join — refused by a locked layer', () => {
  it('leaves a running exit to remove its node', async () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    let exitEnd!: Promise<void>;
    act(() => {
      s.binding([]).exit((exit) => {
        exitEnd = exit.transition().duration(100).remove().end();
      }).join();
    });
    act(() => s.scene.current.setLayerLocked('graph', true));
    expect(() => s.bind([{ id: 'a', x: 50 }])).toThrow(/locked/);
    act(() => s.scene.current.setLayerLocked('graph', false));
    s.play(200);
    expect(await settled(exitEnd)).toBe(true);
    expect(s.pose('a')).toBeUndefined();
  });
});

describe('d3Bind.join — an exit callback replacing a bound node', () => {
  it('leaves the replacement out of the merged selection', () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }, { id: 'b', x: 0 }]));
    const a = asNodeId('a');
    let sel!: D3Selection<Datum, Pose>;
    act(() => {
      sel = s.binding([{ id: 'a', x: 100 }]).exit(() => {
        s.scene.current.remove(a);
        s.scene.current.add({ id: a, kind: 'mark', layer: 'graph', pose: rect(7), data: {} });
      }).join();
    });
    act(() => void sel.transition().duration(100).end());
    expect(s.x('a')).toBe(7);
    s.play(200);
    expect(s.x('a')).toBe(7);
  });
});

it('binds the mark written by the join even if a subscriber replaces it', async () => {
  const s = createTransitionRig();
  const id = s.bind([{ id: 'a', x: 0 }]).ids[0];
  const off = s.scene.current.subscribe(() => {
    if (s.x('a') !== 100) return;
    s.scene.current.remove(id);
    s.scene.current.add({ id, kind: 'mark', layer: 'graph', pose: { x: 50, y: 0, width: 10, height: 10 }, data: {} });
  });
  const joined = s.bind([{ id: 'a', x: 100 }]);
  off();
  const end = joined.transition().duration(100).end();
  expect(s.x('a')).toBe(50);
  s.play(100);
  await end;
  expect(s.x('a')).toBe(50);
});

it('passes only surviving exits to the exit callback', () => {
  const s = createTransitionRig();
  const b = s.bind([{ id: 'a', x: 0 }, { id: 'b', x: 0 }]).ids[1];
  const off = s.scene.current.subscribe(() => {
    if (s.scene.current.get(b)) s.scene.current.remove(b);
  });
  let exits: readonly NodeId[] | undefined;
  s.binding([{ id: 'a', x: 100 }]).exit((selection) => { exits = selection.ids; }).join();
  off();
  expect(exits).toEqual([]);
});

it('leaves a removal armed by a join subscriber pending', async () => {
  const s = createTransitionRig();
  const previous = s.bind([{ id: 'a', x: 0 }]);
  const removal = previous.transition().duration(0);
  const off = s.scene.current.subscribe(() => { removal.remove(); });
  s.bind([{ id: 'a', x: 100 }]);
  off();
  const end = removal.end();
  s.play(50);
  await end;
  expect(s.x('a')).toBeUndefined();
});
