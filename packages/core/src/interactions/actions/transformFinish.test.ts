import { describe, expect, it } from 'vitest';
import type { NodeId } from 'core/scene/types';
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

  it('keeps the frame\'s pose where a follower answers the node\'s own', () => {
    const stored = { kid: { x: 1 } };
    const held = { x: 2 };
    const follower: TransformFollower = { preview: () => [{ id: 'kid', pose: stored.kid, data: { shown: true } }], finish: (ops) => [...ops] };
    const frame = new Map<NodeId, unknown>([['kid' as NodeId, held]]);
    const preview = createTransformPreview({ transformFollowers: [follower] } as never, scene(stored), () => frame);
    expect(preview.poses().get('kid' as NodeId)).toBe(held);
    expect(preview.previewData('kid')).toEqual({ shown: true });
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
});

