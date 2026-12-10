import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import type { NodeId } from '@weasel-js/core';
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
