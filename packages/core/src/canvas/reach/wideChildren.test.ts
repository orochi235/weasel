import { describe, expect, it } from 'vitest';
import { ReachRec, ReachSlab } from './reachRec';
import { BOX_SOME, type ReachQuery } from './reachTypes';
import { WideChildren } from './wideChildren';

describe('WideChildren.meeting', () => {
  it('finds a child moved in from another container on the next ask', () => {
    const slab = new ReachSlab(2);
    const kid = (id: string): ReachRec => {
      const rec = new ReachRec(id, slab.alloc());
      rec.reach = BOX_SOME;
      rec.reachTags = 1;
      slab.reachOf(rec).set([0, 0, 10, 10]);
      return rec;
    };
    const q: ReachQuery = { wanted: 1, regions: [{ box: [0, 0, 5, 5] }] };
    const a = new WideChildren(slab);
    const b = new WideChildren(slab);
    const moved = kid('moved');
    a.load([moved]);
    b.load([kid('other')]);
    for (let i = 0; i < 5; i++) a.meeting(q, []);
    for (let i = 0; i < 4; i++) b.meeting(q, []);
    a.drop(moved);
    b.put(moved);
    const out: ReachRec[] = [];
    b.meeting(q, out);
    expect(out).toContain(moved);
  });
});
