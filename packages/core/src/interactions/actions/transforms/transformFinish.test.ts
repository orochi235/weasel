import { previewDataIn } from '../../../canvas/previews/previewLookup';
import { describe, expect, it } from 'vitest';
import { snapToPitch } from '@weasel-js/geom';
import { createSetPoseOp } from 'core/ops/setPose';
import { OUTPUT_GRID_KEY, quantizedPreview, quantizeSize } from 'core/scene/poseWrites/outputGrid';
import { createScene } from 'core/scene/scene';
import { asNodeId, type NodeId, type RectPose } from 'core/scene/types';
import { createTransformPreview, type TransformFollower } from './transformFinish';

const scene = (poses: Record<string, unknown>) => ({ get: (id: NodeId) => (id in poses ? { pose: poses[id] } : undefined) });

describe('createTransformPreview', () => {
  it('shows a follower\'s pose over the frame\'s for a node both pose, as the commit leaves it', () => {
    const stored = { a: { x: 0 }, kid: { x: 1 } };
    const held = { x: 2 };
    const laidOut = { x: 3 };
    const follower: TransformFollower = { preview: () => [{ id: 'kid', pose: laidOut }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }], ['kid' as NodeId, held]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene(stored), () => frame);
    expect(preview.poses().get('kid' as NodeId)).toBe(laidOut);
    expect(preview.poses().get('a' as NodeId)).toEqual({ x: 9 });
  });

  it('keeps the frame\'s pose where a follower changes only the node\'s data', () => {
    const stored = { kid: { x: 1 } };
    const held = { x: 2 };
    const follower: TransformFollower = { preview: () => [{ id: 'kid', data: { shown: true } }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['kid' as NodeId, held]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene(stored), () => frame);
    expect(preview.poses().get('kid' as NodeId)).toBe(held);
    expect(preview.previewData('kid')?.value).toEqual({ shown: true });
  });

  it('pins a dragged node a follower restores to its stored pose there, as the commit leaves it', () => {
    const stored = { a: { x: 0 } };
    const follower: TransformFollower = { preview: () => [{ id: 'a', pose: stored.a }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene(stored), () => frame);
    expect(preview.poses().get('a' as NodeId)).toBe(stored.a);
  });

  it('keeps an earlier follower\'s pose where a later one changes only data, and pins nothing for a stored pose nobody else gives', () => {
    const stored = { a: { x: 0 }, kid: { x: 1 }, free: { x: 5 } };
    const laidOut = { x: 3 };
    const first: TransformFollower = { preview: () => [{ id: 'kid', pose: laidOut }, { id: 'free', pose: stored.free }], finish: (ops) => [...ops] };
    const second: TransformFollower = {
      preview: (poses) => {
        expect(poses.has('free')).toBe(false);
        return [{ id: 'kid', data: { later: true } }];
      },
      finish: (ops) => [...ops],
    };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [first, second] } as never, scene(stored), () => frame);
    expect(preview.poses().get('kid' as NodeId)).toBe(laidOut);
    expect(preview.poses().has('free' as NodeId)).toBe(false);
    expect(preview.previewData('kid')?.value).toEqual({ later: true });
  });

  it('hands a node a follower adds to previewAdds alone, until the frame empties', () => {
    const added = { id: 'new', kind: 'mark', layer: 'main', parent: 'a', pose: { x: 4 }, data: null } as const;
    const seen: string[][] = [];
    const follower = (out: readonly (typeof added)[]): TransformFollower => ({
      preview: (frame) => { seen.push([...frame.keys()]); return out; },
      finish: (ops) => [...ops],
    });
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower([added]), follower([])] } as never, scene({ a: { x: 0 } }), () => frame);
    expect(preview.previewAdds()).toEqual([added]);
    expect([...preview.previewIds()]).toEqual(['a']);
    expect([...preview.poses().keys()]).toEqual(['a']);
    expect(seen).toEqual([['a'], ['a']]);
    frame.clear();
    expect(preview.previewAdds()).toEqual([]);
  });

  it('answers nothing from any accessor once the frame empties in place', () => {
    const moved = { x: 5 };
    const follower: TransformFollower = { preview: () => [{ id: 'kid', pose: moved, data: { shown: true } }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene({ a: { x: 0 }, kid: { x: 1 } }), () => frame);
    expect(preview.poses().get('kid' as NodeId)).toBe(moved);
    expect(preview.previewData('kid')?.value).toEqual({ shown: true });
    frame.clear();
    expect([...preview.poses().keys()]).toEqual([]);
    expect([...preview.previewIds()]).toEqual([]);
    expect(preview.previewData('kid')?.value).toBeUndefined();
    expect(preview.previewAdds()).toEqual([]);
  });

  it('previews data a follower clears to null as null, which a resolver shows rather than the stored data', () => {
    const follower: TransformFollower = { preview: () => [{ id: 'kid', data: null }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene({ a: { x: 0 }, kid: { x: 1 } }), () => frame);
    expect(preview.previewData('kid')?.value).toBeNull();
    expect(previewDataIn([preview], 'kid')).toBeNull();
  });

  it('reads a follower\'s whole node as a change to it where the scene holds it', () => {
    const kid = { id: 'kid', kind: 'mark', layer: 'main', pose: { x: 4 }, data: null } as const;
    const follower: TransformFollower = { preview: () => [kid], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene({ a: { x: 0 }, kid: { x: 1 } }), () => frame);
    expect(preview.previewAdds()).toEqual([]);
    expect(preview.poses().get('kid' as NodeId)).toEqual({ x: 4 });
  });

  it('shows a node a follower removes gone, whatever a later follower says of it', () => {
    const stored = { a: { x: 0 }, link: { x: 1 } };
    const removes: TransformFollower = { preview: () => [{ id: 'link', remove: true }], finish: (ops) => [...ops] };
    const poses: TransformFollower = { preview: () => [{ id: 'link', pose: { x: 5 } }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [removes, poses] } as never, scene(stored), () => frame);
    expect([...preview.previewRemoves()]).toEqual(['link']);
    expect([...preview.previewIds()]).toEqual(['a']);
    expect(preview.poses().has('link' as NodeId)).toBe(false);
  });

  describe('a removal reaches every output', () => {
    const badge = { id: 'badge', kind: 'mark', layer: 'main', pose: { x: 4 }, data: null } as const;
    const follow = (out: readonly unknown[]): TransformFollower =>
      ({ preview: () => out as never, finish: (ops) => [...ops] });
    const run = (...followers: TransformFollower[]) => {
      const frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }], ['kid' as NodeId, { x: 2 }]]);
      const preview = createTransformPreview({ transformFollowers: followers } as never, scene({ a: { x: 0 }, kid: { x: 1 } }), () => frame);
      const adds = preview.previewAdds().map((n) => n.id);
      const removes = [...preview.previewRemoves()];
      expect(adds.filter((id) => removes.includes(id))).toEqual([]);
      return { preview, adds, removes };
    };

    it('drops an addition a later follower removes', () => {
      const { adds, removes } = run(follow([badge]), follow([{ id: 'badge', remove: true }]));
      expect(adds).toEqual([]);
      expect(removes).toEqual(['badge']);
    });

    it('refuses an addition of an id an earlier follower removed', () => {
      const { adds } = run(follow([{ id: 'badge', remove: true }]), follow([badge]));
      expect(adds).toEqual([]);
    });

    it('keeps an id removed through add, remove, and add again', () => {
      const { adds, removes } = run(follow([badge]), follow([{ id: 'badge', remove: true }]), follow([badge]));
      expect(adds).toEqual([]);
      expect(removes).toEqual(['badge']);
    });

    it('hides a removed node from the frame later followers read', () => {
      const frames: string[][] = [];
      const third: TransformFollower = { preview: (f) => { frames.push([...f.keys()]); return []; }, finish: (ops) => [...ops] };
      const { preview } = run(follow([{ id: 'kid', pose: { x: 3 } }]), follow([{ id: 'kid', remove: true }]), third);
      expect([...preview.poses().keys()]).toEqual(['a']);
      expect([...preview.previewIds()]).toEqual(['a']);
      expect(frames).toEqual([['a']]);
    });
  });

  it('shows a frame a follower throws on with nothing following, not the last frame\'s answer, and throws once', () => {
    let fail = false;
    let calls = 0;
    const follower: TransformFollower = {
      preview: () => {
        calls++;
        if (fail) throw new Error('follower');
        return [{ id: 'kid', pose: { x: 3 }, data: { shown: true } }];
      },
      finish: (ops) => [...ops],
    };
    let frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 9 }]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene({ a: { x: 0 }, kid: { x: 1 } }), () => frame);
    expect(preview.previewData('kid')?.value).toEqual({ shown: true });
    fail = true;
    frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 10 }]]);
    let published: ReadonlyMap<NodeId, unknown> | undefined;
    expect(() => preview.publish((poses) => { published = poses; })).toThrow('follower');
    expect(published).toEqual(frame);
    expect([...preview.poses()]).toEqual([['a', { x: 10 }]]);
    expect(preview.previewData('kid')?.value).toBeUndefined();
    expect([...preview.previewIds()]).toEqual(['a']);
    expect(calls).toBe(2);
    fail = false;
    frame = new Map<NodeId, unknown>([['a' as NodeId, { x: 11 }]]);
    expect(preview.previewData('kid')?.value).toEqual({ shown: true });
  });
});

it('previews the data a resize will commit with its anchored snapped pose', () => {
  const BOX = asNodeId('box');
  const ODD = { x: 1.13, y: 2.07, width: 10.1, height: 0.1 };
  const GRID = { pitch: 0.4, origin: { x: 0, y: 0 } };
  const scene = createScene<{ kind: 'box'; strokeWidth?: number }, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: GRID },
    quantize: {
      stored: ({ data, pose }, grid, anchor) => {
        const snapped = quantizeSize(pose, snapToPitch(pose.width, grid.pitch), pose.height, anchor);
        return { data: { ...data, strokeWidth: snapped.x }, pose: snapped };
      },
    },
  });
  scene.add({ id: BOX, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: ODD });
  const anchor = { x: 'max', y: 'free' } as const;
  const pose = { ...ODD, width: 3.3 };
  const frame = new Map([[BOX, quantizedPreview(scene, BOX, pose, anchor)]]);
  const preview = createTransformPreview(undefined, scene, () => frame, anchor);
  const data = preview.previewData(BOX)?.value;
  scene.applyBatch([createSetPoseOp({ id: BOX, from: scene.get(BOX)!.pose, to: frame.get(BOX)!, anchor })], 'Size', {
    setPose: (id: string, next: RectPose) => scene.setPose(asNodeId(id), next, { anchor }),
  });
  expect(preview.poses().get(BOX)).toEqual(scene.get(BOX)?.pose);
  expect(data).toEqual(scene.get(BOX)?.data);
});
