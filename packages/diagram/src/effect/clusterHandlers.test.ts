import { describe, expect, it } from 'vitest';
import { dragEdit } from './clusterHandlers';
import type { EditorScene } from './editorMapping';
import type { EffectDoc } from './types';

const built = { clusterOf: (id: string) => id, stageOf: () => undefined } as never as EditorScene;

describe('dragEdit', () => {
  it('ends on clusters that hold each other in a loop', () => {
    const doc: EffectDoc = {
      pipeline: { stages: [], wires: [], clusters: [{ id: 'A', members: ['B'] }, { id: 'B', members: ['A'] }] },
      places: {},
    };
    const box = { x: 0, y: 0, width: 10, height: 10 };
    const moved = { x: 5, y: 0, width: 10, height: 10 };
    const edit = dragEdit(doc, built, { moves: [], boxes: [{ kind: 'box', id: 'A', box: moved }, { kind: 'box', id: 'B', box: moved }] as never }, () => box);
    expect(edit?.label).toBe('Move');
  });
});

it.each([true, false])('carries a wire only when both clusters move together (%s)', (together) => {
  const doc: EffectDoc = {
    pipeline: {
      stages: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
      wires: [{ id: 'w', from: { stage: 'a', port: 'out' }, to: { stage: 'b', port: 'in' } }],
      clusters: [{ id: 'left', members: ['a'] }, { id: 'right', members: ['b'] }],
    },
    places: { a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
    routes: { w: [{ x: 50, y: 10 }] },
    labels: { w: { at: 0.5, draggedFrom: { at: { near: { x: 50, y: 10 } } } } },
  };
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const next = dragEdit(doc, built, { moves: [], boxes: [
    { kind: 'box', id: 'left', box: { ...box, x: 20 } },
    { kind: 'box', id: 'right', box: { ...box, x: together ? 20 : 30 } },
  ] as never }, () => box)!.doc;
  const point = { x: together ? 70 : 50, y: 10 };
  expect(next.routes).toEqual({ w: [point] });
  expect(next.labels?.w?.draggedFrom?.at).toEqual({ near: point });
});
