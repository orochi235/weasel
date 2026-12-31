import { describe, expect, it } from 'vitest';
import { assertSnapshotShape, SnapshotShapeError } from './snapshotShape';

const withLayer = (layer: unknown) => ({ version: 3, systemLayers: [layer], nodes: [] });

describe('assertSnapshotShape on layers', () => {
  it('refuses a layer field of the wrong type', () => {
    const refused: [unknown, RegExp][] = [
      [{ id: 'a', kind: 'user', name: 5 }, /layer "a" has a `name` that is not a string/],
      [{ id: 'a', visible: 'no' }, /layer "a" has a `visible` that is not a boolean/],
      [{ id: 'a', locked: 1 }, /`locked` that is not a boolean/],
      [{ id: 'a', annotation: 'yes' }, /`annotation` that is not a boolean/],
      [{ id: 'a', kind: 'custom' }, /layer "a" has kind "custom"/],
      [{ id: 'a', parallax: 0.5 }, /`parallax` that is not an object/],
      [{ id: 'a', parallax: { pan: '1' } }, /`parallax` that has a `pan`/],
      [{ id: 'a', parallax: { pan: 1, anchor: { x: 0 } } }, /`parallax` that has an `anchor`/],
      [{ name: 'a' }, /layer 0 has no string `id`/],
    ];
    for (const [layer, message] of refused) {
      expect(() => assertSnapshotShape(withLayer(layer))).toThrow(SnapshotShapeError);
      expect(() => assertSnapshotShape(withLayer(layer))).toThrow(message);
    }
  });

  it('accepts every layer toJSON writes', () => {
    const accepted = [
      { id: 'a' },
      { id: 'a', kind: 'system', visible: false, locked: true, annotation: true },
      { id: 'a', kind: 'user', name: 'Sketch' },
      { id: 'a', parallax: { pan: 0.5, zoom: { x: 1, y: 0.5 }, anchor: { x: 0, y: 0 } } },
    ];
    for (const layer of accepted) expect(() => assertSnapshotShape(withLayer(layer))).not.toThrow();
  });
});

describe('assertSnapshotShape on nodes', () => {
  const node = { id: 'n', kind: 'mark', layer: 'a', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} };
  const withNode = (n: Record<string, unknown>) => ({ version: 3, systemLayers: [{ id: 'a' }], nodes: [n] });

  it('refuses a hole in the layer or node list, naming its place', () => {
    const layers: unknown[] = [{ id: 'a' }, { id: 'b' }];
    delete layers[0];
    expect(() => assertSnapshotShape({ version: 3, systemLayers: layers, nodes: [] })).toThrow(/layer 0 has no string `id`/);
    const nodes: unknown[] = [node, { ...node, id: 'm' }];
    delete nodes[1];
    expect(() => assertSnapshotShape({ version: 3, systemLayers: [{ id: 'a' }], nodes })).toThrow(/node 1 is not an object/);
  });

  it('refuses a page run whose pasteboard is not a boolean', () => {
    expect(() => assertSnapshotShape(withNode({ ...node, kind: 'group', pageRun: { pasteboard: 'true' } })))
      .toThrow(/node "n" has a `pageRun` that has a `pasteboard` that is not a boolean/);
    expect(() => assertSnapshotShape(withNode({ ...node, kind: 'group', pageRun: { pasteboard: true } }))).not.toThrow();
  });

  it('accepts a level of detail whose rung starts at an infinite size', () => {
    const lod = (fromPx: number) => withNode({ ...node, lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx }] });
    expect(() => assertSnapshotShape(lod(Infinity))).not.toThrow();
  });
});
