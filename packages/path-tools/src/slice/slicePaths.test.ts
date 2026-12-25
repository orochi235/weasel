import { describe, expect, it } from 'vitest';
import { rectPath, type Path } from '@weasel-js/geom';
import { asNodeId, type RectPose } from '@weasel-js/core';
import { createScene } from '@weasel-js/core/engine';
import { slicePaths } from './slicePaths';

describe('slicePaths with a host operands dep', () => {
  it('puts the new operands in the undo entry, so undo and redo restore them', () => {
    const scene = createScene<{ path?: Path }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({
      id: asNodeId('sq'), kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 100, height: 100 },
      data: { path: rectPath(0, 0, 100, 100) },
    });
    let held: readonly string[] = ['sq'];
    const operands = { get: () => held as never, set: (ids: readonly string[]) => { held = [...ids]; } };
    slicePaths([{ x: -10, y: 50 }, { x: 110, y: 50 }], { scene, operands } as never);
    const pieces = [...held];
    expect(pieces).toHaveLength(2);
    expect(pieces).not.toContain('sq');
    scene.undo();
    expect(held).toEqual(['sq']);
    scene.redo();
    expect(held).toEqual(pieces);
  });

  it('leaves the operands alone when the cut crosses nothing', () => {
    const scene = createScene<{ path?: Path }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let sets = 0;
    const operands = { get: () => ['x'] as never, set: () => { sets++; } };
    slicePaths([{ x: 0, y: 0 }, { x: 10, y: 0 }], { scene, operands } as never);
    expect(sets).toBe(0);
  });
});
