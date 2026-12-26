import { describe, expect, it } from 'vitest';
import { forgetTransform, lastTransform, readTransformMemory, recordTransform, writeTransformMemory } from './memory';

describe('transform memory, read whole and written back', () => {
  it('survives JSON and puts back the subject, so a move of the copies still folds into the duplicate', () => {
    const scene = {};
    recordTransform(scene, { kind: 'duplicate', dx: 10, dy: 0 }, ['copy']);
    const saved = JSON.parse(JSON.stringify(readTransformMemory(scene)));

    recordTransform(scene, { kind: 'translate', dx: 0, dy: -5 }, ['other']);
    expect(lastTransform(scene)).toEqual({ kind: 'translate', dx: 0, dy: -5 });

    writeTransformMemory(scene, saved);
    expect(lastTransform(scene)).toEqual({ kind: 'duplicate', dx: 10, dy: 0 });
    // The copies' ids came back with it: a move of exactly them folds, as it would have before the save.
    recordTransform(scene, { kind: 'translate', dx: 5, dy: 0 }, ['copy']);
    expect(lastTransform(scene)).toEqual({ kind: 'duplicate', dx: 15, dy: 0 });
  });

  it('reads nothing for a scene that remembers nothing', () => {
    const scene = {};
    expect(readTransformMemory(scene)).toBeUndefined();
    recordTransform(scene, { kind: 'rotate', angle: 1, pivot: 'union' }, ['a']);
    forgetTransform(scene);
    expect(readTransformMemory(scene)).toBeUndefined();
  });

  it('hands out a copy, which a later record does not change', () => {
    const scene = {};
    recordTransform(scene, { kind: 'translate', dx: 1, dy: 2 }, ['a']);
    const read = readTransformMemory(scene);
    recordTransform(scene, { kind: 'translate', dx: 3, dy: 4 }, ['b']);
    expect(read).toEqual({ transform: { kind: 'translate', dx: 1, dy: 2 }, subject: ['a'] });
  });
});
