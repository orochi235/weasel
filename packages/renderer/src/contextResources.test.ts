import { describe, expect, it, vi } from 'vitest';
import { startFrame, type ContextResources } from './contextResources';
import type { CustomPrograms } from './shaders/CustomPrograms';
import { GroupState } from './state/GroupState';

describe('startFrame', () => {
  it('deletes the image textures of sources collected since, as a frame of tile bakes alone needs', () => {
    const drain = vi.fn();
    const res = {
      meshCache: { drainPendingDeletes: () => {}, freeTransient: () => {} },
      textureCache: { sweep: () => {} },
      imageCache: { drainPendingDeletes: drain },
      drawBatch: { reset: () => {}, clip: null },
    } as unknown as ContextResources;
    startFrame(res, { refresh: () => {} } as unknown as CustomPrograms, new GroupState());
    expect(drain).toHaveBeenCalledTimes(1);
  });
});
