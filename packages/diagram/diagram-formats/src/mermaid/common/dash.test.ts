import { describe, expect, it } from 'vitest';
import type { DiagramDocument } from '../../document';
import { writeBlockDiagram } from '../block/write';
import { writeClassDiagram } from '../class/write';
import { writeErDiagram } from '../er/write';
import { writeFlowchart } from '../flowchart/write';

const solid: DiagramDocument = {
  pages: [{ kind: 'graph', id: 'p', width: 400, height: 300, data: {
    nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { dash: [] } }],
  } }],
};

describe('a connector whose dash is empty', () => {
  it.each([
    ['flowchart', writeFlowchart, '-.-'], ['block diagram', writeBlockDiagram, '-.-'],
    ['class diagram', writeClassDiagram, '..'], ['ER diagram', writeErDiagram, '..'],
  ] as const)('is written as a solid %s line, with no warning of its dash', (_, write, dotted) => {
    const { text, warnings } = write(solid);
    expect(text).not.toContain(dotted);
    expect(warnings.filter((w) => w.includes('dash'))).toEqual([]);
  });
});
