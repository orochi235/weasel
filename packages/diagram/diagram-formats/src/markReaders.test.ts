import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, diagramScene, withDiagramRegistry, type DataMark, type DataNode } from '@weasel-js/diagram';
import { readMarks } from './markReaders';
import type { ReadNode } from './sceneNodes';

const MEASURE = (text: string) => ({ width: text.length * 7, height: 16 });

/** `node`'s marks read back from a scene drawn from it with the mark nodes in `drop` left out. */
function marksWithout(node: DataNode, drop: readonly number[]): DataMark[] {
  const specs = diagramScene({ nodes: [node], edges: [] }, { layout: 'none', measure: MEASURE }) as unknown as { id: string }[];
  const gone = new Set(drop.map((i) => `${node.id}/mark:${i}`));
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
    initial: specs.filter((s) => !gone.has(s.id)) as never,
  });
  const theme = DIAGRAM_THEMES.night!;
  const { stroke, text } = theme.roles.default!;
  return readMarks(scene as never, scene.get(node.id as never) as unknown as ReadNode, { stroke, text }, theme);
}

describe('readMarks', () => {
  const marks: DataMark[] = [
    { d: 'M0 0 L1 1', fill: '#ff0000' },
    { text: 'x', at: { u: 0, v: 0 } },
    { d: 'M1 0 L0 1', fill: '#00ff00' },
    { text: 'y', at: { u: 1, v: 1 } },
  ];
  const node: DataNode = { id: 'n', at: { x: 0, y: 0 }, width: 100, height: 60, marks };

  it('reads every mark past a missing path mark', () => {
    expect(marksWithout(node, [0]).map((m) => ('d' in m ? m.d : m.text))).toEqual(['x', 'M1 0 L0 1', 'y']);
  });

  it('reads every mark past a missing text mark', () => {
    expect(marksWithout(node, [1]).map((m) => ('d' in m ? m.d : m.text))).toEqual(['M0 0 L1 1', 'M1 0 L0 1', 'y']);
  });
});

it('reads explicit mark colors even when they match the owner', () => {
  const { stroke, text } = DIAGRAM_THEMES.night!.roles.default!;
  const d = 'M0 0 L1 1';
  const at = { u: 0, v: 0 };
  const marks = [{ d }, { d, stroke }, { text: 'inherited', at }, { text: 'own', at, color: text }];
  expect(marksWithout({ id: 'n', at: { x: 0, y: 0 }, width: 100, height: 60, marks }, [])).toEqual(marks);
});
