import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, diagramScene, withDiagramRegistry, type DataNode } from '@weasel-js/diagram';
import type { ReadNode } from './sceneNodes';
import { readShape } from './sceneReaders';

const NODE: DataNode = {
  id: 'n', at: { x: 0, y: 0 },
  rows: [{ kind: 'header', text: 'Title', aside: 'v2', pad: 2 }, { kind: 'label', text: 'one' }],
};

describe('readShape on a body with a header', () => {
  it('reads the header back as a header, with its aside and its pad, and not as a label row', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: diagramScene({ nodes: [NODE], edges: [] }, { layout: 'none', theme: DIAGRAM_THEMES.blueprint! }) as never,
    });
    const node = readShape(scene as never, scene.get('n' as never) as unknown as ReadNode, { x: 0, y: 0 }, DIAGRAM_THEMES.blueprint!);
    expect(node.rows).toEqual(NODE.rows);
  });

  it('reads its own header band and header text colors, and leaves out those the theme gives', () => {
    const theme = DIAGRAM_THEMES.blueprint!;
    const read = (n: DataNode) => {
      const scene = createScene<unknown, 'main', RectPose>({
        systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: diagramScene({ nodes: [n], edges: [] }, { layout: 'none', theme }) as never,
      });
      return readShape(scene as never, scene.get('n' as never) as unknown as ReadNode, { x: 0, y: 0 }, theme);
    };
    expect(read({ ...NODE, colors: { header: '#ff0000', headerText: '#00ff00' } }).colors).toEqual({ header: '#ff0000', headerText: '#00ff00' });
    expect(read(NODE).colors).toBeUndefined();
    expect(read({ ...NODE, colors: { fill: '#123456' } }).colors).toEqual({ fill: '#123456' });
  });
});
