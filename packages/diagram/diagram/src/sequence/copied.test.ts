import { copyOps, createScene, sceneToAdapter, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { commitSequence, foldSequenceText } from './commit';
import { SEQ_FIXTURE as data } from './fixture';
import { partNodesOf } from './parts';
import { sequenceDeletes, sequencePartNodeOf } from './select';
import { sequenceSpecs } from './specs';
import { sequenceRootOf } from './trait';

/** A scene holding a sequence `seq` and a copy of it, with the copy's root id. */
function copied() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: sequenceSpecs(data, { id: 'seq' }) as never, registry: withDiagramRegistry(),
  });
  const { ops, copies } = copyOps(scene as never, ['seq'], (_id, node) => ({ pose: node.pose }), 'Duplicate');
  scene.applyBatch(ops, 'Duplicate', sceneToAdapter(scene as never));
  return { scene, copy: copies[0] as string };
}

describe('a copied sequence', () => {
  it('finds the node drawing each part, the line and the cross of a lost message apart', () => {
    const { scene, copy } = copied();
    expect([...partNodesOf(scene as never, copy).keys()].sort()).toEqual([...partNodesOf(scene as never, 'seq').keys()].sort());
    const line = sequencePartNodeOf(scene as never, { root: copy, part: 'step', id: 'm5' })!;
    expect(scene.get(line as never)!.parent).toBe(copy);
    expect(scene.get(line as never)!.pose).toEqual(scene.get('seq/msg:m5' as never)!.pose);
  });

  it('takes a delete and a text edit on its parts itself, not the sequence it was copied from', () => {
    const { scene, copy } = copied();
    const nodes = partNodesOf(scene as never, copy);
    expect(sequenceDeletes(scene as never, [nodes.get('msg:m1')!]).edits.map((e) => e.id)).toEqual([copy]);
    const text = nodes.get('head:b/text')!;
    scene.update(text as never, { data: { ...(scene.get(text as never)!.data as object), text: 'Robert' } });
    foldSequenceText(scene, text, true, (edit) => commitSequence(scene, edit.id, edit.data, edit.label));
    const label = (id: string) => sequenceRootOf(scene.get(id as never)!)!.sequence.participants[1]!.label;
    expect([label('seq'), label(copy)]).toEqual(['Bob', 'Robert']);
  });
});

it('keeps the roles of a copied message line and cross after reordering', () => {
  const { scene, copy } = copied();
  const nodes = partNodesOf(scene, copy);
  const line = nodes.get('msg:m5')!;
  const cross = nodes.get('msg:m5/cross')!;
  scene.reorder(cross as never, 0);
  expect(partNodesOf(scene, copy).get('msg:m5')).toBe(line);
  expect(partNodesOf(scene, copy).get('msg:m5/cross')).toBe(cross);
  scene.setHidden(line as never, true);
  commitSequence(scene, copy, { ...data, autonumber: 1 }, 'Show numbers');
  expect(scene.isHidden(line as never)).toBe(true);
  expect(scene.isHidden(cross as never)).toBe(false);
});
