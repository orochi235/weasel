import { describe, it, expect } from 'vitest';
import { resolveFeatures } from './features';
import { mergeByKey } from './presetMerge';

describe('resolveFeatures refinement cycles', () => {
  it('throws naming the presets when two refine each other', () => {
    expect(() => resolveFeatures([
      { id: 'a', refines: ['b'], layers: { grid: { layer: {} } as never } },
      { id: 'b', refines: ['a'], layers: { grid: { layer: {} } as never } },
    ])).toThrow(/"a", "b" refine each other/);
  });
});

describe('mergeByKey', () => {
  it('tells a preset giving one key two different values to give it once, not to refine itself', () => {
    const never = () => false;
    expect(() => mergeByKey([
      { preset: 'p', values: { lasso: 'offered' } },
      { preset: 'p', values: { lasso: 'own' } },
    ], never, 'tool')).toThrow('preset "p" gives tool "lasso" twice, as two different values. Give it once.');
    expect(mergeByKey([{ preset: 'p', values: { lasso: 'same' } }, { preset: 'p', values: { lasso: 'same' } }], never, 'tool'))
      .toEqual({ lasso: 'same' });
  });
});
