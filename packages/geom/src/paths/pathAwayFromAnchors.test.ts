import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_Z } from '../commands';
import { pathFromD } from './pathFromD';
import { pathAwayFromAnchors } from './pathAwayFromAnchors';

const coords = (p: PolygonPath) => Array.from(p.coords);
const cmds = (p: PolygonPath) => Array.from(p.commands);

describe('pathAwayFromAnchors', () => {
  it('drops a moving anchor and the segments at it', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 H20 H30'), [1]);
    expect(coords(r.path)).toEqual([20, 0, 30, 0]);
    expect(r.anchors).toEqual([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }]);
  });

  it('opens a closed subpath at the moving anchor', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 V10 H0 Z'), [0]);
    expect(coords(r.path)).toEqual([10, 0, 10, 10, 0, 10]);
    expect(cmds(r.path)).not.toContain(PATH_Z);
  });

  it('leaves a subpath with no moving anchor whole', () => {
    const r = pathAwayFromAnchors(pathFromD('M0 0 H10 M0 20 H10'), [0]);
    expect(coords(r.path)).toEqual([0, 20, 10, 20]);
  });

  it('ends a kept run where the corner at its end cut the edge, not at the raw corner', () => {
    const round = { shape: 'round', radius: 10 } as const;
    const square = { ...pathFromD('M0 0 H100 V100 H0 Z'), corners: [round, round, round, round] };
    const r = pathAwayFromAnchors(square, [0]);
    expect(coords(r.path)).toEqual([100, 10, 100, 100, 10, 100]);
    expect(r.path.corners).toEqual([null, round]);
  });

  describe('where a corner\'s cut takes a whole edge', () => {
    const square = pathFromD('M0 0 H100 V100 H0 Z');
    const big = { shape: 'round', radius: 100 } as const;
    it('drops that edge at the head of a run', () => {
      const r = pathAwayFromAnchors({ ...square, corners: [null, big, null, null] }, [0]);
      expect(coords(r.path)).toEqual([100, 100, 0, 100]);
    });

    it('drops that edge at the tail of a run', () => {
      const r = pathAwayFromAnchors({ ...square, corners: [null, null, null, big] }, [0]);
      expect(coords(r.path)).toEqual([100, 0, 100, 100]);
    });

    it('drops a one-edge run the cut takes whole', () => {
      const r = pathAwayFromAnchors({ ...square, corners: [null, big, null, null] }, [0, 3]);
      expect(coords(r.path)).toEqual([]);
      expect(r.anchors).toEqual([{ x: 100, y: 0 }, { x: 100, y: 100 }]);
    });
  });
});
