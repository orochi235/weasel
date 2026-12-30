import { describe, it, expect } from 'vitest';
import { resolveFeatures } from './features';
import { mergeByKey } from './presetMerge';

describe('resolveFeatures refinement cycles', () => {
  it.each([false, true])('rejects a cycle closed by an include (reversed: %s)', (reverse) => {
    const p = { id: 'p' };
    const q = { id: 'q', includes: [p] };
    const r = { id: 'r', includes: [q], refines: ['p'] };
    expect(() => resolveFeatures(reverse ? [r, p] : [p, r])).toThrow(/refinement|refines/);
  });

  it.each([false, true])('places a preset whose includes share one with the bundle it refines (reversed: %s)', (reverse) => {
    const shared = { id: 'shared' };
    const chrome = { id: 'chrome', includes: [shared] };
    const move = { id: 'move', includes: [shared] };
    const resize = { id: 'resize', includes: [chrome], refines: ['move'] };
    const ids = resolveFeatures(reverse ? [resize, move] : [move, resize]).presets.map((x) => x.id);
    expect(ids).toEqual(['chrome', 'resize', 'shared', 'move']);
  });

  it('throws naming the presets when two refine each other', () => {
    expect(() => resolveFeatures([
      { id: 'a', refines: ['b'], layers: { grid: { layer: {} } as never } },
      { id: 'b', refines: ['a'], layers: { grid: { layer: {} } as never } },
    ])).toThrow(/"a", "b" refine each other/);
  });

  it('places a preset that includes and refines another ahead of it, as refines asks', () => {
    const p = { id: 'p' };
    expect(resolveFeatures([{ id: 'r', includes: [p], refines: ['p'] }]).presets.map((x) => x.id)).toEqual(['r', 'p']);
  });

  it('places a refinement ahead of the preset it refines though another preset includes that one', () => {
    const p = { id: 'P' };
    const r = { id: 'R', refines: ['P'] };
    const s = { id: 'S', refines: ['R'], includes: [p] };
    expect(resolveFeatures([r, s, p]).presets.map((x) => x.id)).toEqual(['S', 'R', 'P']);
  });

  it('throws for a refinement placed behind the preset it refines through an include it does not refine', () => {
    const p = { id: 'P' };
    const q = { id: 'Q', includes: [p] };
    const r = { id: 'R', includes: [q], refines: ['X', 'P'] };
    expect(() => resolveFeatures([{ id: 'X' }, r])).toThrow('preset "R" refines "P", but `includes` places "P" ahead of it');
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
