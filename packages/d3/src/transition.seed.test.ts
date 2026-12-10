import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import type { D3Selection } from './types';
import { createTransitionRig, type Datum, type Pose } from './transitionRig.fixture';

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
