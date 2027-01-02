import { describe, expect, it } from 'vitest';
import type { DataContainer, DiagramData } from '@weasel-js/diagram';
import type { DiagramDocument } from '../document';
import { DIAGRAM_DRAW_XML } from './format';
import { parseStyle } from './style';
import { asGraph } from '../testing/asGraph';

const docOf = (data: DiagramData): DiagramDocument => ({ pages: [{ kind: 'graph', id: 'p', width: 800, height: 600, data }] });
const written = (data: DiagramData) => DIAGRAM_DRAW_XML.write!(docOf(data));
const cellsOf = (text: string) => new Map([...new DOMParser().parseFromString(text, 'application/xml').getElementsByTagName('mxCell')]
  .map((c) => [c.getAttribute('id')!, c]));
const back = async (data: DiagramData) => asGraph((await DIAGRAM_DRAW_XML.read!(written(data).text)).document.pages[0]!).data;

describe('writing groups', () => {
  it('writes a cluster\'s label as its group cell\'s value, and reads it back', async () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 20 } }, { id: 'b', lines: ['B'], at: { x: 200, y: 20 } }],
      edges: [], clusters: [{ id: 'g', members: ['a', 'b'], label: 'Team' }],
    };
    expect(cellsOf(written(data).text).get('g')!.getAttribute('value')).toBe('Team');
    expect((await back(data)).clusters).toEqual([{ id: 'g', members: ['a', 'b'], label: 'Team' }]);
  });
});

describe('writing regions', () => {
  it('writes the members of a container\'s lanes, which only a pool draws, on the page', async () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 20 } }, { id: 'b', lines: ['B'], at: { x: 200, y: 20 } }],
      edges: [{ id: 'ab', from: 'a', to: 'b' }],
      // Untyped data, as a reader may hand over: the types refuse a container's lanes.
      containers: [{ id: 'k', role: 'container', box: { x: 0, y: 200, width: 200, height: 100 }, lanes: [{ id: 'l', members: ['a'] }] } as unknown as DataContainer],
    };
    const { text, warnings } = written(data);
    const cells = cellsOf(text);
    expect([cells.has('a'), cells.has('ab')]).toEqual([true, true]);
    expect(warnings).toEqual([]);
  });

  it('fills a container\'s and a pool\'s body, which a draw app fills from swimlaneFillColor, and reads the fill back', async () => {
    const data: DiagramData = {
      nodes: [], edges: [],
      containers: [
        { id: 'k', role: 'container', box: { x: 0, y: 0, width: 200, height: 100 }, colors: { fill: '#ffeeaa' } },
        { id: 'p', role: 'pool', axis: 'y', box: { x: 0, y: 200, width: 400, height: 200 }, colors: { fill: '#aaeeff' }, lanes: [{ id: 'l' }] },
      ],
    };
    const cells = cellsOf(written(data).text);
    const style = (id: string) => parseStyle(cells.get(id)!.getAttribute('style'));
    expect(style('k').values.get('swimlaneFillColor')).toBe('#ffeeaa');
    expect(style('p').values.get('swimlaneFillColor')).toBe('#aaeeff');
    expect(style('l').values.get('swimlaneFillColor')).toBe('none');
    const regions = new Map((await back(data)).containers!.map((c) => [c.id, c]));
    expect(regions.get('k')!.colors!.fill).toBe('#ffeeaa');
    expect(regions.get('p')!.colors!.fill).toBe('#aaeeff');
  });
});

describe('writing connector labels', () => {
  it('places a label by its share of the connector between its ports, as a draw app draws the connector', async () => {
    const data: DiagramData = {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 0, y: 0 }, width: 100, height: 40 }, { id: 'b', lines: ['B'], at: { x: 300, y: 0 }, width: 100, height: 40 }],
      edges: [{ id: 'e', from: 'a', to: 'b', fromPort: 'e', toPort: 'w', label: 'x', labelPlacement: { at: { near: { x: 150, y: 20 } } } }],
    };
    const geometry = cellsOf(written(data).text).get('e')!.getElementsByTagName('mxGeometry')[0]!;
    expect(Number(geometry.getAttribute('x'))).toBeCloseTo(-0.5);
  });
});

describe('writing a collapsed node', () => {
  const header = { kind: 'header' as const, text: 'Order' };
  const node = (rows: DiagramData['nodes'][number]['rows'], collapsed: boolean) =>
    ({ id: 'n', rows, at: { x: 20, y: 20 }, width: 120, height: 200, collapsed });

  it('writes a folded node at its header band\'s height, and no font loss for the rows it hides', () => {
    const rows = [header, { kind: 'label' as const, text: 'id', style: { bold: true } }];
    const out = written({ nodes: [node(rows, true)], edges: [] });
    const height = Number(cellsOf(out.text).get('n')!.getElementsByTagName('mxGeometry')[0]!.getAttribute('height'));
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThan(200);
    expect(out.warnings).not.toContain('Text rows styled apart within one shape were written in its first row\'s style.');
  });

  it('writes a node marked collapsed whose first row is no header at its stated height, with all its rows', () => {
    const rows = [{ kind: 'label' as const, text: 'a' }, { kind: 'label' as const, text: 'b' }];
    const cell = cellsOf(written({ nodes: [node(rows, true)], edges: [] }).text).get('n')!;
    expect(cell.getElementsByTagName('mxGeometry')[0]!.getAttribute('height')).toBe('200');
    expect(cell.getAttribute('value')).toBe('a\nb');
  });
});

describe('writing a shape\'s header row', () => {
  const BAND = 'Header bands on shapes were left out; their headers were written as text.';
  const header = { kind: 'header' as const, text: 'Order' };
  const field = { kind: 'field' as const, label: 'id', value: 'int' };

  it('warns once of the header band, for however many headed shapes, and writes the header as text', () => {
    const { text, warnings } = written({
      nodes: [{ id: 'a', rows: [header, field], at: { x: 20, y: 20 } }, { id: 'b', rows: [header], at: { x: 200, y: 20 } }], edges: [],
    });
    expect(cellsOf(text).get('a')!.getAttribute('value')).toContain('Order');
    expect(warnings.filter((w) => w === BAND)).toHaveLength(1);
  });

  it('says nothing of a band for a folded shape, which is its header alone, beyond the rows it hides', () => {
    const { warnings } = written({ nodes: [{ id: 'a', collapsed: true, rows: [header, field], at: { x: 20, y: 20 } }], edges: [] });
    expect(warnings).not.toContain(BAND);
    expect(warnings).toHaveLength(1);
  });

  it('says nothing of a band for a shape of labels alone', () => {
    const { warnings } = written({ nodes: [{ id: 'a', rows: [{ kind: 'label', text: 'Order' }, field], at: { x: 20, y: 20 } }], edges: [] });
    expect(warnings).toEqual([]);
  });
});
