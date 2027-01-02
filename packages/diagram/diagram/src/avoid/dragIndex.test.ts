import { describe, expect, it } from 'vitest';
import { rectShape } from './avoidFixture';
import { DragIndex } from './dragIndex';
import { AVOID_DEFAULTS, obstacleKey } from './types';

describe('DragIndex.frame', () => {
  it('tracks membership changes, additions, removals, and their reversal', () => {
    const region = { ...rectShape('region', 0, 0), kind: 'region' as const, members: new Set(['a']) };
    const removed = rectShape('removed', 200, 0);
    const added = rectShape('added', 400, 0);
    const input = { obstacles: [region, removed], edges: [] };
    const drag = new DragIndex(input, new Map(), AVOID_DEFAULTS, { x: -200, y: -200, width: 500, height: 460 });
    const changed = { ...region, members: new Set(['b']) };
    const frame = drag.frame([changed, added]);
    expect(frame.index.get(obstacleKey(region))?.obstacle).toBe(changed);
    expect(frame.index.get(obstacleKey(added))?.obstacle).toBe(added);
    expect(frame.index.get(obstacleKey(removed))).toBeUndefined();
    const reverted = drag.frame(input.obstacles);
    expect(reverted.index.get(obstacleKey(region))?.obstacle).toBe(region);
    expect(reverted.index.get(obstacleKey(removed))?.obstacle).toBe(removed);
    expect(reverted.index.get(obstacleKey(added))).toBeUndefined();
  });

  it('replaces the header, its container, and an authored header-like node independently', () => {
    const region = { ...rectShape('a', 0, 0), kind: 'region' as const };
    const header = { ...rectShape('a', 0, 0), part: 'header' as const };
    const node = rectShape('a/header', 400, 0);
    const drag = new DragIndex({ obstacles: [region, header, node], edges: [] }, new Map(), AVOID_DEFAULTS, region.box);
    const movedHeader = { ...header, box: { ...header.box, y: 100 } };
    const movedNode = { ...node, box: { ...node.box, y: 200 } };
    const first = drag.frame([region, movedHeader, node]).index;
    expect(first.get(obstacleKey(region))?.obstacle).toBe(region);
    expect(first.get(obstacleKey(header))?.obstacle).toBe(movedHeader);
    expect(first.get(obstacleKey(node))?.obstacle).toBe(node);
    const second = drag.frame([region, header, movedNode]).index;
    expect(second.get(obstacleKey(header))?.obstacle).toBe(header);
    expect(second.get(obstacleKey(node))?.obstacle).toBe(movedNode);
  });

  it('keeps a moved box that is not finite out of the search limit', () => {
    const a = rectShape('a', 0, 0);
    const limit = { x: -200, y: -200, width: 500, height: 460 };
    const drag = new DragIndex({ obstacles: [a], edges: [] }, new Map(), AVOID_DEFAULTS, limit);
    const frame = drag.frame([{ ...a, box: { x: Number.NaN, y: 0, width: 100, height: Infinity } }]);
    expect(frame.limit).toEqual(limit);
  });

  it('keeps the room past a moved shape that the commit’s limit keeps past every box', () => {
    const a = rectShape('a', 0, 0);
    const drag = new DragIndex({ obstacles: [a], edges: [] }, new Map(), AVOID_DEFAULTS, { x: -200, y: -200, width: 500, height: 460 });
    const frame = drag.frame([{ ...a, box: { ...a.box, x: 1000 } }]);
    expect(frame.limit.x + frame.limit.width).toBe(1000 + a.box.width + AVOID_DEFAULTS.clearance + 2 * AVOID_DEFAULTS.margin);
  });
});
