import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { nodeShapesOf, type NodeShapeEntry } from '../shapeTrait/NodeShape';
import { resolveFeatures } from './features';
import { presetShapes, usePresetShapes } from './presetTraits';

const painter = { kind: 'text' } as unknown as NodeShapeEntry<never, never>;

describe('presetShapes', () => {
  it('installs a painter two presets give once', () => {
    const out = presetShapes([{ id: 'a', shapes: [painter] }, { id: 'b', shapes: [{ painter, priority: 'normal' }] }]);
    expect(out).toHaveLength(1);
  });

  it('throws when two presets install one painter at different priorities', () => {
    expect(() => presetShapes([{ id: 'a', shapes: [painter] }, { id: 'b', shapes: [{ painter, priority: 'high' }] }]))
      .toThrow(/"a" and "b"/);
  });
});

it('rolls back earlier painters when mounting a later painter conflicts', () => {
  const scene = {};
  const registry = nodeShapesOf(scene);
  const first = { id: 'first', matches: () => false, paint: () => [] };
  const held = { ...first, id: 'held' };
  const release = registry.register(held);
  try {
    const enabled = resolveFeatures([{ id: 'test', shapes: [first, { ...held }] }]);
    expect(() => renderHook(() => usePresetShapes(enabled, scene))).toThrow(/held/);
    expect(() => registry.register({ ...first })()).not.toThrow();
  } finally {
    release();
  }
});
