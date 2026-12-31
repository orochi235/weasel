import { describe, expect, it } from 'vitest';
import { INHERIT } from '@weasel-js/paint';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import { paintLodBox } from './lodBox';

const solid = (color: string): InheritedPaint => ({ fill: { paint: { kind: 'solid', color } }, stroke: null });

describe('paintLodBox', () => {
  it('repaints an inherited fill when the inherited paint changes', () => {
    const node = { kind: 'shape', data: { fill: INHERIT } };
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const red = paintLodBox(node, pose, solid('red'));
    const blue = paintLodBox(node, pose, solid('blue'));
    expect(red[0]).not.toEqual(blue[0]);
    expect(JSON.stringify(blue[0])).toContain('blue');
  });
});
