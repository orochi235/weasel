import { describe, expect, it } from 'vitest';
import { plotHandleScratchOf } from './handleLayer';

describe('plotHandleScratchOf', () => {
  it('reads no scratch off a hit whose payload is null or not an object', () => {
    expect(plotHandleScratchOf({ payload: null })).toBeNull();
    expect(plotHandleScratchOf({ payload: 'p' })).toBeNull();
    expect(plotHandleScratchOf({})).toBeNull();
    expect(plotHandleScratchOf(null)).toBeNull();
  });

  it('reads a press\'s scratch', () => {
    const scratch = { rootId: 'p', markId: 'p/bar:0:1', at: { x: 1, y: 2 } };
    expect(plotHandleScratchOf({ payload: scratch })).toBe(scratch);
  });
});
