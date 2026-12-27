import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Path } from '@weasel-js/geom';
import type { LayoutDragged, LayoutDropMember, RectPose } from '@weasel-js/core';
import { laneStackLayout } from './laneStack';

const rows = laneStackLayout({ axis: 'y', headerSize: 30 });
const POOL = { id: 'p', bounds: { x: 0, y: 0, width: 330, height: 200 } };
const lane = (id: string, y: number, height: number): { id: string; pose: RectPose } =>
  ({ id, pose: { x: 30, y, width: 300, height } });
const A = lane('a', 0, 80);
const B = lane('b', 80, 120);

describe('laneStackLayout', () => {
  it('stacks lanes along the axis in the order they sit, stretched across the body', () => {
    const shuffled = [{ ...B, pose: { ...B.pose, x: 7, y: 0, width: 20 } }, { ...A, pose: { ...A.pose, y: 50 } }];
    const poses = rows.childPoses(POOL, shuffled);
    expect(poses.get('b')).toEqual({ x: 30, y: 0, width: 300, height: 120 });
    expect(poses.get('a')).toEqual({ x: 30, y: 120, width: 300, height: 80 });
  });

  it('has the last lane take up a change in the pool\'s size along the stack', () => {
    const poses = rows.childPoses({ ...POOL, bounds: { ...POOL.bounds, height: 260 } }, [A, B]);
    expect(poses.get('b')).toEqual({ x: 30, y: 80, width: 300, height: 180 });
  });

  it('grows a pool shrunk past its least last lane back to hold its lanes', () => {
    const fit = rows.fit!({ ...POOL, bounds: { ...POOL.bounds, height: 100 } }, [A, B]);
    expect(fit.poses.get('b')).toEqual({ x: 30, y: 80, width: 300, height: 40 });
    expect(fit.bounds).toEqual({ ...POOL.bounds, height: 120 });
    expect(rows.fit!(POOL, [A, B]).bounds).toBeUndefined();
  });

  it('reports no new bounds for a pool its lanes already fill, whatever their rounding', () => {
    const pool = { ...POOL, bounds: { ...POOL.bounds, height: 448.7 } };
    const fit = rows.fit!(pool, [lane('a', 0, 179.27), lane('b', 179.27, 53.1)]);
    expect(fit.bounds).toBeUndefined();
  });

  it('raises every lane below the least to it, not only the last', () => {
    const thin = lane('a', 0, 20);
    const poses = rows.childPoses(POOL, [thin, { ...B, pose: { ...B.pose, y: 20, height: 180 } }]);
    expect(poses.get('a')).toEqual({ x: 30, y: 0, width: 300, height: 40 });
    expect(poses.get('b')).toEqual({ x: 30, y: 40, width: 300, height: 160 });
  });

  it('stacks lanes past the header the pool\'s own trait gives', () => {
    const node = { data: { diagram: { container: { role: 'pool', header: { side: 'left', size: 50 } } } } };
    const poses = rows.childPoses({ ...POOL, node } as never, [A, B]);
    expect(poses.get('a')).toEqual({ x: 50, y: 0, width: 280, height: 80 });
  });

  describe.each(['x', 'y'] as const)('with a header on its own stack axis, %s', (axis) => {
    const [start, size, side] = axis === 'x' ? ['x', 'width', 'left'] as const : ['y', 'height', 'top'] as const;
    const across = axis === 'x' ? { y: 0, height: 300 } : { x: 0, width: 300 };
    const layout = laneStackLayout({ axis });
    const node = { data: { diagram: { container: { role: 'pool', header: { side, size: 32 } } } } };
    const pool = (length: number) => ({ id: 'p', node, bounds: { x: 0, y: 0, ...across, [size]: length } }) as never;
    const at = (id: string, from: number, length: number) => ({ id, pose: { ...across, [start]: from, [size]: length } as unknown as RectPose });
    const lanes = [at('a', 32, 80), at('b', 112, 120)];
    const spans = (poses: ReadonlyMap<string, RectPose>) => ['a', 'b', 'c'].flatMap((id) => {
      const p = poses.get(id);
      return p === undefined ? [] : [[id, p[start], p[size]]];
    });

    it('rests lanes past it, the pool holding both', () => {
      expect(spans(layout.childPoses(pool(232), lanes))).toEqual([['a', 32, 80], ['b', 112, 120]]);
      expect(layout.fit!(pool(232), lanes).bounds).toBeUndefined();
      const short = layout.fit!(pool(20), lanes);
      expect(short.bounds).toMatchObject({ [size]: 152 });
      expect(spans(short.poses)).toEqual([['a', 32, 80], ['b', 112, 40]]);
    });

    it('counts it as a lane arrives and leaves', () => {
      const grown = layout.arrive!(pool(232), [...lanes, at('c', 200, 60)], new Set(['c']))!;
      expect(grown.bounds).toMatchObject({ [size]: 292 });
      expect(spans(grown.poses)).toEqual([['a', 32, 80], ['b', 112, 120], ['c', 232, 60]]);
      const shrunk = layout.depart!(pool(232), [lanes[1]!], new Set(['a']))!;
      expect(shrunk.bounds).toMatchObject({ [size]: 152 });
      expect(spans(shrunk.poses)).toEqual([['b', 32, 120]]);
    });

    it('drops a lane into the first gap past it', () => {
      const b = lanes[1]!;
      const drop = { members: [{ id: 'b', originPose: b.pose, pose: b.pose, sourceContainerId: 'p', probe: { x: 0, y: 0 } }] };
      const [first] = layout.getDropTargets(pool(232), [lanes[0]!], drop);
      expect(spans(layout.reflowPoses(pool(232), [lanes[0]!], drop, first!))).toEqual([['a', 152, 80], ['b', 32, 120]]);
    });
  });

  it('leaves a child that is no lane where it is, out of the stack', () => {
    const laneNode = { data: { diagram: { container: { role: 'lane' } } } };
    const shape = { id: 's', pose: { x: 60, y: 20, width: 40, height: 20 }, node: { data: { diagram: { outline: 'rect' } } } };
    const poses = rows.childPoses(POOL, [{ ...A, node: laneNode }, { ...B, node: laneNode }, shape] as never);
    expect(poses.has('s')).toBe(false);
    expect(poses.get('b')).toEqual({ x: 30, y: 80, width: 300, height: 120 });
  });

  it('puts the title up the left header', () => {
    const poses = rows.childPoses(POOL, [A, B, { id: 'p/title', pose: A.pose }]);
    expect(poses.get('p/title')!.rotation).toBeCloseTo(-Math.PI / 2);
  });

  it('takes drops past the header only', () => {
    const region = rows.dropRegion!(POOL) as Path;
    expect(pathContainsPoint(region, 10, 50)).toBe(false);
    expect(pathContainsPoint(region, 100, 50)).toBe(true);
  });

  it('offers a dragged lane each gap, and shifts the others to make room', () => {
    const dragged: LayoutDropMember<RectPose> = { id: 'b', originPose: B.pose, pose: { ...B.pose, y: -40 }, sourceContainerId: 'p', probe: { x: 100, y: 10 } };
    const drop = { members: [dragged] };
    const targets = rows.getDropTargets(POOL, [A], drop);
    expect(targets.map((t) => t.pose.y)).toEqual([0, 80]);
    const first = rows.snap.pickTarget(targets, dragged.probe)!;
    expect(first.pose).toEqual({ x: 30, y: 0, width: 300, height: 120 });
    expect(rows.reflowPoses(POOL, [A], drop, first).get('a')).toEqual({ x: 30, y: 120, width: 300, height: 80 });
    const ops = rows.commitDrop(POOL, [A], drop, first);
    expect(ops.map((op) => (op.args as { id: string }).id).sort()).toEqual(['a', 'b']);
  });

  it('commits every pose a drop previews, a lane that only changes size included', () => {
    const narrow = { ...A, pose: { ...A.pose, width: 200, rotation: 0 } };
    const dragged: LayoutDropMember<RectPose> = { id: 'b', originPose: B.pose, pose: { ...B.pose, y: 90 }, sourceContainerId: 'p', probe: { x: 100, y: 150 } };
    const drop = { members: [dragged] };
    const after = rows.getDropTargets(POOL, [narrow], drop)[1]!;
    const written = (children: typeof narrow[]) =>
      new Map(rows.commitDrop(POOL, children, drop, after).map((op) => { const { id, to } = op.args as { id: string; to: RectPose }; return [id, to]; }));
    expect(written([narrow])).toEqual(rows.reflowPoses(POOL, [narrow], drop, after));
    expect([...written([{ ...narrow, pose: { ...A.pose, rotation: 0 } }]).keys()]).toEqual(['b']);
  });

  it('stacks the lanes of one drop in together, in drag order', () => {
    const c = { x: 500, y: 300, width: 10, height: 60 };
    const drop = {
      members: [
        { id: 'b', originPose: B.pose, pose: { ...B.pose, y: -40 }, sourceContainerId: 'p', probe: { x: 100, y: 10 } },
        { id: 'c', originPose: c, pose: c, sourceContainerId: null, probe: { x: 100, y: 130 } },
      ],
    };
    const targets = rows.getDropTargets(POOL, [A], drop);
    expect(targets).toHaveLength(2);
    const first = rows.snap.pickTarget(targets, drop.members[0]!.probe)!;
    const poses = rows.reflowPoses(POOL, [A], drop, first);
    expect(['b', 'c', 'a'].map((id) => [poses.get(id)!.y, poses.get(id)!.height])).toEqual([[0, 120], [120, 60], [180, 80]]);
  });

  it('grows the pool to hold an arriving lane, and shrinks it when one leaves', () => {
    const C = { id: 'c', pose: { x: 500, y: 190, width: 10, height: 60 } };
    const grown = rows.arrive!(POOL, [A, B, C], new Set(['c']))!;
    expect(grown.bounds).toEqual({ x: 0, y: 0, width: 330, height: 260 });
    expect(grown.poses.get('c')).toEqual({ x: 30, y: 200, width: 300, height: 60 });
    const shrunk = rows.depart!(POOL, [B], new Set(['a']))!;
    expect(shrunk.bounds).toEqual({ x: 0, y: 0, width: 330, height: 120 });
    expect(shrunk.poses.get('b')).toEqual({ x: 30, y: 0, width: 300, height: 120 });
  });

  it('keeps a pool with no lanes its size when a lane arrives, the lane filling its body', () => {
    const C = { id: 'c', pose: { x: 30, y: 40, width: 300, height: 120 } };
    const filled = rows.arrive!(POOL, [C], new Set(['c']))!;
    expect(filled.bounds ?? POOL.bounds).toEqual(POOL.bounds);
    expect(filled.poses.get('c')).toEqual({ x: 30, y: 0, width: 300, height: 200 });
  });

  it('keeps a pool its size when its last lane leaves', () => {
    const left = rows.depart!(POOL, [], new Set(['a']))!;
    expect(left.bounds ?? POOL.bounds).toEqual(POOL.bounds);
  });

  it('keeps a lane released outside every container home', () => {
    const dragged: LayoutDragged<RectPose> = { id: 'a', originPose: A.pose, pose: { ...A.pose, x: 900 }, sourceContainerId: 'p' };
    expect(rows.releaseDrop!(POOL, [B], dragged)).toEqual([]);
  });

  it('stacks columns along x under a top header', () => {
    const columns = laneStackLayout({ axis: 'x', headerSize: 30 });
    const pool = { id: 'q', bounds: { x: 0, y: 0, width: 200, height: 330 } };
    const poses = columns.childPoses(pool, [
      { id: 'a', pose: { x: 0, y: 30, width: 80, height: 300 } },
      { id: 'b', pose: { x: 80, y: 30, width: 120, height: 300 } },
    ]);
    expect(poses.get('b')).toEqual({ x: 80, y: 30, width: 120, height: 300 });
  });
});
