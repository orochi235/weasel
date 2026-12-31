import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import type { RectPose } from '../types';

const box = { x: 0, y: 0, width: 10, height: 10 };
const scene = () => createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' as const }] });

describe('a held childrenOf view of a node with no child yet', () => {
  it('shows the first child added, through undo and redo', () => {
    const s = scene();
    const group = s.add({ kind: 'group', layer: 'main', pose: box, data: {} });
    const view = s.childrenOf(group);
    expect(view).toEqual([]);
    expect(s.get(group)?.children).toBeUndefined();
    const child = s.add({ kind: 'mark', layer: 'main', pose: box, data: {}, parent: group });
    expect(view).toEqual([child]);
    s.undo();
    expect(view).toEqual([]);
    s.redo();
    expect(view).toEqual([child]);
    expect(s.childrenOf(group)).toBe(view);
  });

  it('shows a node moved in, through undo and redo', () => {
    const s = scene();
    const group = s.add({ kind: 'group', layer: 'main', pose: box, data: {} });
    const loose = s.add({ kind: 'mark', layer: 'main', pose: box, data: {} });
    const view = s.childrenOf(group);
    s.move(loose, group);
    expect(view).toEqual([loose]);
    s.undo();
    expect(view).toEqual([]);
    s.redo();
    expect(view).toEqual([loose]);
  });
});
