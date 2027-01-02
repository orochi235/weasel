import { describe, expect, it } from 'vitest';
import { createScene, type RectPose, type SceneEditSummary } from '@weasel-js/core';
import { withDiagramRegistry } from '../edge';
import { edgeLabelSpec } from '../edgeLabel';
import { labelFitOps } from './fit';

function load() {
  const scene = createScene<unknown, string, RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'notes' }],
    registry: withDiagramRegistry(),
    initial: [edgeLabelSpec('ab', 'note', { layer: 'notes' }), edgeLabelSpec('cd', 'note', { layer: 'main' })] as never,
  });
  // Both labels now hold far longer text than the box they were added with.
  for (const id of ['ab/label', 'cd/label']) {
    const node = scene.get(id as never)!;
    scene.update(id as never, { data: { ...(node.data as object), text: 'a much longer note than before' } });
  }
  return scene;
}

const summary = { dataChanged: ['ab/label', 'cd/label'] } as unknown as SceneEditSummary;

describe('labelFitOps', () => {
  it('sizes a free label and leaves a locked one, and its size, out', () => {
    const scene = load();
    scene.setLocked('ab/label' as never, true);
    const { ops, sizes } = labelFitOps(scene, summary);
    expect([...sizes.keys()]).toEqual(['cd/label']);
    expect(ops).toHaveLength(1);
  });

  it('leaves out a label whose layer is locked', () => {
    const scene = load();
    scene.setLayerLocked('notes', true);
    const { ops, sizes } = labelFitOps(scene, summary);
    expect([...sizes.keys()]).toEqual(['cd/label']);
    expect(ops).toHaveLength(1);
  });
});
