/** Counterexamples `dragActions.pbt.test.ts` and `dragLaws.pbt.test.ts` shrank to, kept as plain examples. */
import { describe, it, expect } from 'vitest';
import { resizeAction } from '../../../actions/resize/action';
import { depsOfForTests as depsOf, makeSceneForTests as makeScene, driveForTests as drive } from '@weasel-js/core/test-seams';

const unit = { x: 0, y: 0, width: 1, height: 1 };

describe('ongoing actions, shrunk counterexamples', () => {
  it('a resize of a group holding a locked node does not start', () => {
    const scene = makeScene();
    const g = scene.add({ kind: 'group', layer: 'main', pose: unit, data: {} });
    const c = scene.add({ kind: 'mark', layer: 'main', pose: unit, data: {}, parent: g });
    scene.add({ kind: 'mark', layer: 'main', pose: unit, data: {}, parent: g });
    scene.setLocked(c, true);
    scene.setSelection([g]);
    const at = scene.historyIndex();
    expect(drive(resizeAction, depsOf(scene), { start: { x: 0, y: 0 }, path: [{ x: 5, y: 7 }], reason: 'commit', handle: 0 })).toBeNull();
    expect(scene.get(c)!.pose).toEqual(unit);
    expect(scene.historyIndex()).toBe(at);
  });
});
