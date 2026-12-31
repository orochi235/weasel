import { describe, expect, it } from 'vitest';
import * as kit from '../../index';

describe('rig public surface', () => {
  it('exports the scene-bound rig helpers from the package entry', () => {
    expect(typeof kit.bindRig).toBe('function');
    expect(typeof kit.useRig).toBe('function');
    expect(typeof kit.rigidRigApply).toBe('function');
    for (const name of ['dataRestPath', 'placeSkeleton', 'remapSkin', 'rigFromNode', 'rigMembersOf', 'unplaceSkeleton', 'useRigNode'] as const) {
      expect(typeof kit[name]).toBe('function');
    }
  });
});
