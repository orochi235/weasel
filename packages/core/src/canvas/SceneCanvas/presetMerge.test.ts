import { describe, it, expect } from 'vitest';
import { resolveFeatures } from './features';

describe('resolveFeatures refinement cycles', () => {
  it('throws naming the presets when two refine each other', () => {
    expect(() => resolveFeatures([
      { id: 'a', refines: ['b'], layers: { grid: { layer: {} } as never } },
      { id: 'b', refines: ['a'], layers: { grid: { layer: {} } as never } },
    ])).toThrow(/"a", "b" refine each other/);
  });
});
