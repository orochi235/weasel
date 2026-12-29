import { describe, expect, it } from 'vitest';
import { diagramScene } from '../fromData';
import { checkPipeline } from './check';
import { drawableWires } from './draw';
import { editorScene, type EditorLook } from './editorMapping';
import { io, w } from './skipFixture';
import type { EffectPipeline } from './types';

const reserved = (p: EffectPipeline) => checkPipeline(p).filter((x) => x.kind === 'reserved-id')
  .map((x) => [x.stage ?? x.cluster ?? x.wire, x.message]);
const joined = { ...w(['a', 'out'], ['b', 'in']), id: 'w', label: 'Image' };

describe('an id under another, where the looks draw its parts', () => {
  it('reports a stage, cluster, or wire under any other, in either order of declaration, naming both', () => {
    expect(reserved({ stages: [io('g/label')], wires: [], clusters: [{ id: 'g', label: 'G', members: ['g/label'] }] }))
      .toEqual([['g/label', 'Stage "g/label" is under group "g": ids starting with "g/" are kept for the parts drawn for it.']]);
    expect(reserved({ stages: [io('a'), io('b'), io('w/label')], wires: [joined] }))
      .toEqual([['w/label', 'Stage "w/label" is under wire "w": ids starting with "w/" are kept for the parts drawn for it.']]);
    expect(reserved({ stages: [io('a/x/y'), io('a')], wires: [] }).map(([id]) => id)).toEqual(['a/x/y']);
    expect(reserved({ stages: [io('a')], wires: [], clusters: [{ id: 'a/box', members: ['a'] }] }).map(([id]) => id)).toEqual(['a/box']);
    expect(reserved({ stages: [io('a'), io('b')], wires: [{ ...joined, id: 'a/0' }] }))
      .toEqual([[0, 'Wire 0\'s id "a/0" is under stage "a": ids starting with "a/" are kept for the parts drawn for it.']]);
  });

  it('leaves alone a slash with nothing declared above it', () => {
    expect(checkPipeline({ stages: [io('fx/a'), io('fx/b')], wires: [], clusters: [{ id: 'fx-box', members: ['fx/a'] }] })).toEqual([]);
  });

  it('reports a stage and cluster namespace collision', () => {
    const inEditor: EffectPipeline = { stages: [io('g/title')], wires: [], clusters: [{ id: 'g', label: 'G', members: ['g/title'] }] };
    const drawn = editorScene({ pipeline: inEditor, places: {} });
    expect(() => diagramScene(drawn.data, drawn.scene)).toThrow();
    expect(reserved(inEditor)).toHaveLength(1);

  });

  it('draws a wire without an id under a stage\'s, and still maps it to the wire', () => {
    const doc = { pipeline: { stages: [io('a'), io('b')], wires: [{ ...joined, id: 'a/0' }] }, places: {} };
    expect(drawableWires(doc.pipeline)[0]!.wire.id).toBeUndefined();
    for (const look of ['nodeGraph', 'rack', 'lanes'] as EditorLook[]) {
      const drawn = editorScene(doc, look);
      expect(() => diagramScene(drawn.data, drawn.scene)).not.toThrow();
      expect(drawn.data.edges.map((e) => drawn.wireOf(e.id!))).toEqual(['a/0']);
    }
  });
});

it.each(['nodeGraph', 'rack', 'lanes'] as const)('draws wires with conflicting namespaces under %s', (look) => {
  const title = look === 'nodeGraph' ? 'title' : 'label';
  const pipeline: EffectPipeline = {
    stages: [io('a'), io('b'), io('w/label')],
    clusters: [{ id: 'g', label: 'Group', members: ['a'] }],
    wires: [joined, { ...joined, id: `g/${title}` }],
  };
  expect(drawableWires(pipeline).map(({ wire }) => wire.id)).toEqual([undefined, undefined]);
  const drawn = editorScene({ pipeline, places: {} }, look);
  expect(() => diagramScene(drawn.data, drawn.scene)).not.toThrow();
  expect(drawn.data.edges.map((edge) => drawn.wireOf(edge.id!))).toEqual(['w', `g/${title}`]);
});
