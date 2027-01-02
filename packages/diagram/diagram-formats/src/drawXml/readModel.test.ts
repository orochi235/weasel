import { describe, expect, it } from 'vitest';
import type { DataEdge } from '@weasel-js/diagram';
import { DIAGRAM_DRAW_XML } from './format';
import { asGraph } from '../testing/asGraph';
import { outlineOf } from './readStyle';
import { parseStyle } from './style';

const read = (cells: string) => Promise.resolve(DIAGRAM_DRAW_XML.read!(
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`,
));
const page = async (cells: string) => {
  const { document, warnings } = await read(cells);
  return { data: asGraph(document.pages[0]!).data, warnings };
};
const box = (id: string, x: number, y: number, style = '', parent = '1') =>
  `<mxCell id="${id}" value="${id}" style="${style}" vertex="1" parent="${parent}"><mxGeometry x="${x}" y="${y}" width="40" height="20" as="geometry"/></mxCell>`;
const edge = (id: string, style: string, inner = '') =>
  `<mxCell id="${id}" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>${inner}`;

describe('reading labels', () => {
  it('keeps the line breaks of a connector, container, pool and lane label, as the writer keeps them', async () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 600, height: 600, data: {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 20 } }, { id: 'b', lines: ['B'], at: { x: 300, y: 20 } }],
      edges: [{ id: 'e', from: 'a', to: 'b', label: 'yes\n(90%)' }],
      containers: [
        { id: 'k', role: 'container' as const, label: 'Billing\nTeam', box: { x: 0, y: 200, width: 200, height: 100 } },
        { id: 'p', role: 'pool' as const, axis: 'y' as const, label: 'Pool\nOne', box: { x: 0, y: 320, width: 400, height: 200 },
          lanes: [{ id: 'l', label: 'Lane\nOne' }] },
      ],
    } }] };
    const back = asGraph((await DIAGRAM_DRAW_XML.read!(DIAGRAM_DRAW_XML.write!(doc).text)).document.pages[0]!).data;
    expect(back.edges[0]!.label).toBe('yes\n(90%)');
    const regions = new Map(back.containers!.map((c) => [c.id, c]));
    expect(regions.get('k')!.label).toBe('Billing\nTeam');
    expect(regions.get('p')!.label).toBe('Pool\nOne');
    expect(regions.get('p')!.lanes![0]!.label).toBe('Lane\nOne');
  });
});

describe('reading connectors', () => {
  it('reads each arrowhead as the marker the writer writes it for', async () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 600, height: 300, data: {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 20, y: 20 } }, { id: 'b', lines: ['B'], at: { x: 300, y: 20 } }],
      edges: [
        { id: 'concave', from: 'a', to: 'b', colors: { markerEnd: 'arrow-concave' as const, markerStart: 'arrow-concave' as const } },
        { id: 'plain', from: 'a', to: 'b', colors: { markerStart: 'arrow' as const } },
      ],
    } }] };
    const back = asGraph((await DIAGRAM_DRAW_XML.read!(DIAGRAM_DRAW_XML.write!(doc).text)).document.pages[0]!).data;
    expect(back.edges.map((e) => [e.colors?.markerStart, e.colors?.markerEnd])).toEqual([['arrow-concave', 'arrow-concave'], ['arrow', undefined]]);
  });

  it('reads an end the style names no arrowhead for as the diagram\'s own', async () => {
    const { data } = await page(box('a', 0, 0) + box('b', 200, 0) + edge('e', 'html=1;'));
    expect(data.edges[0]!.colors).toBeUndefined();
  });

  it('reads every draw-app edge style that routes at right angles as orthogonal', async () => {
    const styles = ['segmentEdgeStyle', 'sideToSideEdgeStyle', 'topToBottomEdgeStyle', 'elbowEdgeStyle'];
    const { data } = await page(box('a', 0, 0) + box('b', 200, 100) + styles.map((s) => edge(s, `edgeStyle=${s};`)).join(''));
    expect(data.edges.map((e: DataEdge) => e.router)).toEqual(styles.map(() => 'orthogonal'));
  });

  it('keeps the first of two labels at one end, with the warning extra mid labels get', async () => {
    const label = (id: string, value: string) =>
      `<mxCell id="${id}" value="${value}" style="edgeLabel;" vertex="1" parent="e"><mxGeometry x="-1" relative="1" as="geometry"/></mxCell>`;
    const { data, warnings } = await page(box('a', 0, 0) + box('b', 200, 100) + edge('e', '', label('l1', 'first') + label('l2', 'second')));
    expect(data.edges[0]!.endLabels).toEqual({ from: 'first' });
    expect(warnings).toContain('Connectors with more than one label at an end kept only the first.');
  });
});

describe('reading groups', () => {
  it('warns of a group holding only containers, and of a connector ending on it', async () => {
    const lane = (id: string, x: number) =>
      `<mxCell id="${id}" value="${id}" style="swimlane;" vertex="1" parent="g"><mxGeometry x="${x}" y="0" width="100" height="80" as="geometry"/></mxCell>`;
    const { data, warnings } = await page(`<mxCell id="g" style="group;" vertex="1" parent="1"><mxGeometry x="0" y="0" width="300" height="80" as="geometry"/></mxCell>`
      + lane('c1', 0) + lane('c2', 150) + box('a', 0, 200)
      + `<mxCell id="e" edge="1" parent="1" source="a" target="g"><mxGeometry relative="1" as="geometry"/></mxCell>`);
    expect(data.clusters).toBeUndefined();
    expect(data.edges).toEqual([]);
    expect(warnings).toContain('Groups holding no shape were dropped.');
    expect(warnings).toContain('Connectors ending on a dropped group were left out.');
    expect(warnings).not.toContain('Connectors with a loose end, or with an end on another connector, were left out.');
  });
});

describe('naming cells across pages', () => {
  it('leaves the ids of cells a page dropped free for a later page', async () => {
    const model = (cells: string) => `<diagram id="p%"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel></diagram>`;
    const first = model(box('a', 0, 0) + `<mxCell id="g" style="group;" vertex="1" parent="1"><mxGeometry width="10" height="10" as="geometry"/></mxCell>`
      + `<mxCell id="e" edge="1" parent="1" source="a"><mxGeometry relative="1" as="geometry"/></mxCell>`).replace('%', '1');
    const second = model(box('g', 0, 0) + box('e', 100, 0)).replace('%', '2');
    const { document } = await DIAGRAM_DRAW_XML.read!(`<mxfile>${first}${second}</mxfile>`);
    expect(asGraph(document.pages[1]!).data.nodes.map((n) => n.id)).toEqual(['g', 'e']);
  });
});

describe('reading cells with no id', () => {
  it('gives a cell with no id one no other cell has', async () => {
    const { data } = await page(`<mxCell value="anon" vertex="1" parent="1"><mxGeometry x="0" y="0" width="40" height="20" as="geometry"/></mxCell>`
      + `<mxCell id="cell-3" value="named" style="swimlane;" vertex="1" parent="1"><mxGeometry x="100" y="100" width="200" height="100" as="geometry"/></mxCell>`
      + box('in', 10, 30, '', 'cell-3'));
    const byText = new Map(data.nodes.map((n) => [n.lines![0], n]));
    expect(byText.get('anon')!.at).toEqual({ x: 0, y: 0 });
    expect(byText.get('in')!.at).toEqual({ x: 110, y: 130 });
    expect(data.containers!.map((c) => [c.id, c.members])).toEqual([['cell-3', ['in']]]);
    expect(byText.get('anon')!.id).not.toBe('cell-3');
  });

  it('gives a cell with no id none that a reference to no cell names', async () => {
    // The vertex is fourth under root, where it would be cell-4; the edge's source names a cell that is not there.
    const { data, warnings } = await page(box('a', 0, 0)
      + `<mxCell value="anon" vertex="1" parent="1"><mxGeometry x="100" y="0" width="40" height="20" as="geometry"/></mxCell>`
      + `<mxCell id="e" edge="1" parent="1" source="cell-4" target="a"><mxGeometry relative="1" as="geometry"/></mxCell>`);
    expect(data.nodes.find((n) => n.lines?.[0] === 'anon')!.id).not.toBe('cell-4');
    expect(data.edges).toEqual([]);
    expect(warnings).toContain('Connectors with a loose end, or with an end on another connector, were left out.');
  });

  it('keeps each of two cells sharing an id at its own place, a connector after both ending on the later', async () => {
    const { data } = await page(`${box('a', 0, 0).replace('value="a"', 'value="first"')}${box('a', 200, 100)}${box('b', 400, 0)}${edge('e', '')}`);
    const byText = new Map(data.nodes.map((n) => [n.lines![0], n]));
    expect(byText.get('first')!.at).toEqual({ x: 0, y: 0 });
    expect(byText.get('a')!.at).toEqual({ x: 200, y: 100 });
    expect(data.edges[0]).toMatchObject({ from: byText.get('a')!.id, to: 'b' });
  });
});

describe('reading pools', () => {
  it('measures a swimlane with no startSize with the draw app\'s default header', async () => {
    const lane = (id: string, x: number) =>
      `<mxCell id="${id}" value="${id}" style="swimlane;" vertex="1" parent="p"><mxGeometry x="${x}" y="40" width="100" height="160" as="geometry"/></mxCell>`;
    const { data } = await page(`<mxCell id="p" value="P" style="swimlane;" vertex="1" parent="1"><mxGeometry x="0" y="0" width="200" height="200" as="geometry"/></mxCell>`
      + lane('l1', 0) + lane('l2', 100));
    expect(data.containers!.map((c) => [c.id, c.role, c.lanes?.map((l) => l.id)])).toEqual([['p', 'pool', ['l1', 'l2']]]);
  });
});

describe('reading outlines', () => {
  const outline = (style: string) => {
    const warnings: string[] = [];
    return { outline: outlineOf(parseStyle(style), (w) => warnings.push(w)), warnings };
  };

  it('reads a triangle or trapezoid turned as the writer turns it with no warning', () => {
    expect(outline('triangle;direction=north;')).toEqual({ outline: 'triangle', warnings: [] });
    expect(outline('shape=trapezoid;direction=north;')).toEqual({ outline: 'trapezoid', warnings: [] });
    expect(outline('ellipse;direction=south;')).toEqual({ outline: 'ellipse', warnings: [] });
  });

  it('warns of a shape the file turns another way than the diagram draws it', () => {
    expect(outline('triangle;')).toEqual({ outline: 'triangle', warnings: ['Shapes of kind "triangle" turned another way were drawn as the diagram turns them.'] });
    expect(outline('triangle;direction=south;').warnings).toHaveLength(1);
    expect(outline('shape=trapezoid;direction=west;').warnings).toHaveLength(1);
    expect(outline('shape=document;direction=south;').warnings).toHaveLength(1);
    expect(outline('shape=document;direction=east;').warnings).toEqual([]);
  });
});

describe('placing cells', () => {
  it('places a vertex with relative geometry under another at a fraction of its parent, plus its offset', async () => {
    const { data } = await page(`<mxCell id="t" value="task" vertex="1" parent="1"><mxGeometry x="100" y="50" width="200" height="100" as="geometry"/></mxCell>`
      + `<mxCell id="b" value="boundary" vertex="1" parent="t"><mxGeometry x="1" y="0.5" width="20" height="20" relative="1" as="geometry">`
      + `<mxPoint x="-10" y="-10" as="offset"/></mxGeometry></mxCell>`);
    const at = new Map(data.nodes.map((n) => [n.id, n.at]));
    expect(at.get('b')).toEqual({ x: at.get('t')!.x + 190, y: at.get('t')!.y + 40 });
  });
});

describe('placing connector labels', () => {
  it('keeps a label dragged off its connector where its offset point puts it', async () => {
    const label = `<mxCell id="l" value="go" style="edgeLabel;" vertex="1" parent="e"><mxGeometry x="0" relative="1" as="geometry">`
      + `<mxPoint x="30" y="-25" as="offset"/></mxGeometry></mxCell>`;
    const { data } = await page(box('a', 0, 0) + box('b', 200, 0) + edge('e', '', label));
    expect(data.edges[0]!.labelPlacement).toEqual({ at: { near: { x: 150, y: 10 } }, offset: 25 });
  });

  it('reads an edge\'s own label offset the same way', async () => {
    const own = `<mxCell id="e" value="go" edge="1" parent="1" source="a" target="b"><mxGeometry x="-0.5" y="5" relative="1" as="geometry">`
      + `<mxPoint x="0" y="10" as="offset"/></mxGeometry></mxCell>`;
    const { data } = await page(box('a', 0, 0) + box('b', 200, 0) + own);
    expect(data.edges[0]!.labelPlacement).toEqual({ at: { near: { x: 70, y: 10 } }, offset: -5 });
  });
});

describe('reading routers', () => {
  it('reads an edge whose noEdgeStyle turns its edgeStyle off as straight', async () => {
    const { data, warnings } = await page(box('a', 0, 0) + box('b', 200, 100)
      + edge('off', 'edgeStyle=orthogonalEdgeStyle;noEdgeStyle=1;') + edge('on', 'edgeStyle=orthogonalEdgeStyle;noEdgeStyle=0;'));
    expect(data.edges.map((e) => [e.id, e.router])).toEqual([['off', 'straight'], ['on', 'orthogonal']]);
    expect(warnings).toEqual([]);
  });
});

describe('reading where a shape\'s text sits', () => {
  it('keeps a verticalAlign the shape is written with when its label position differs from the one written beside it', async () => {
    const { data } = await page(box('moved', 0, 0, 'shape=umlActor;verticalAlign=top;verticalLabelPosition=middle;')
      + box('own', 100, 0, 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;'));
    expect(data.nodes.map((n) => [n.id, n.verticalAlign])).toEqual([['moved', 'top'], ['own', undefined]]);
  });
});

describe('telling a cell\'s kind by the shape it draws', () => {
  it('reads a swimlane whose shape pair overrides it as that shape, and a group under a painted shape as a shape', async () => {
    const { data } = await page(box('lane', 0, 0, 'swimlane;shape=ellipse;') + box('in', 5, 5, '', 'lane')
      + box('painted', 100, 0, 'group;shape=ellipse;fillColor=#ff0000;') + box('kid', 5, 5, '', 'painted')
      + box('plain', 200, 0, 'group;shape=ellipse;') + box('held', 5, 5, '', 'plain'));
    expect(data.containers ?? []).toEqual([]);
    expect(data.nodes.map((n) => n.id).sort()).toEqual(['held', 'in', 'kid', 'lane', 'painted']);
    expect(data.clusters?.map((c) => [c.id, c.members])).toEqual([['plain', ['held']]]);
  });
});

describe('reading a collapsed container', () => {
  it('leaves out what it holds, keeps it at its folded size, and has connectors into it meet it', async () => {
    const link = (id: string, source: string, target: string, parent = '1') =>
      `<mxCell id="${id}" edge="1" parent="${parent}" source="${source}" target="${target}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
    const { data, warnings } = await page(
      `<mxCell id="k" value="Box" style="swimlane;" vertex="1" collapsed="1" parent="1"><mxGeometry x="100" y="0" width="120" height="30" as="geometry"><mxRectangle width="300" height="200" as="alternateBounds"/></mxGeometry></mxCell>`
      + box('in1', 10, 40, '', 'k') + box('in2', 60, 40, '', 'k') + box('out', 400, 0)
      + link('reach', 'out', 'in1') + link('inside', 'in1', 'in2') + link('within', 'in1', 'in2', 'k'));
    expect(data.nodes.map((n) => n.id)).toEqual(['out']);
    expect(data.containers!.map((c) => [c.id, c.box, c.members])).toEqual([['k', { x: 100, y: 0, width: 120, height: 30 }, undefined]]);
    expect(data.edges.map((e) => [e.id, e.from, e.to])).toEqual([['reach', 'out', 'k']]);
    expect(warnings).toContain('What collapsed containers hold was left out, as they show it; connectors reaching into one meet it.');
    expect(warnings).not.toContain('Hidden shapes, connectors, and layers were left out.');
  });
});

describe('reading a pool', () => {
  it('warns that a shape in a pool outside its lanes leaves the pool', async () => {
    const lane = (id: string, x: number) =>
      `<mxCell id="${id}" value="${id}" style="swimlane;" vertex="1" parent="p"><mxGeometry x="${x}" y="40" width="150" height="160" as="geometry"/></mxCell>`;
    const pool = `<mxCell id="p" value="P" style="swimlane;" vertex="1" parent="1"><mxGeometry width="400" height="200" as="geometry"/></mxCell>`;
    const { data, warnings } = await page(pool + lane('l1', 0) + lane('l2', 150) + box('loose', 320, 60, '', 'p') + box('kept', 10, 40, '', 'l1'));
    expect(data.containers!.map((c) => c.role)).toEqual(['pool']);
    expect(data.nodes.find((n) => n.id === 'loose')!.at).toEqual({ x: 320, y: 60 });
    expect(warnings).toEqual(['Shapes in a pool outside its lanes were placed on the page, outside the pool.']);
    const tidy = await page(pool + lane('l1', 0) + lane('l2', 150) + box('kept', 10, 40, '', 'l1'));
    expect(tidy.warnings).toEqual([]);
  });
});

describe('reading a swimlane as the region it became', () => {
  const swim = (id: string, style: string, at: string, parent = '1') =>
    `<mxCell id="${id}" value="${id}" style="swimlane;${style}" vertex="1" parent="${parent}"><mxGeometry ${at} as="geometry"/></mxCell>`;

  it('warns of a header depth or side the region does not draw, and says nothing of one it does', async () => {
    const deep = await page(swim('k', 'startSize=75;', 'width="200" height="100"'));
    expect(deep.warnings).toEqual(['Swimlane headers were drawn as deep as the diagram draws them; the depths their styles give were dropped.']);
    expect((await page(swim('k', 'startSize=28;', 'width="200" height="100"'))).warnings).toEqual([]);
    expect((await page(swim('k', 'horizontal=0;', 'width="200" height="100"'))).warnings)
      .toEqual(['Containers\' headers were drawn on top; the sides their styles give were dropped.']);
    // A pool whose lanes stack as rows has its lanes' headers on the left.
    const rows = `${swim('p', 'horizontal=0;startSize=32;', 'width="400" height="200"')}${swim('l', 'horizontal=1;startSize=28;', 'x="32" width="368" height="200"', 'p')}`;
    expect((await page(rows)).warnings).toEqual(['Lanes\' headers were drawn on the side their pool\'s are; the sides their styles give were dropped.']);
    expect((await page(rows.replace('horizontal=1;', 'horizontal=0;'))).warnings).toEqual([]);
  });

  it('warns of a header filled apart from its body, and keeps the body', async () => {
    const { data, warnings } = await page(swim('k', 'fillColor=#0000ff;swimlaneFillColor=#ffffff;', 'width="200" height="100"'));
    expect(data.containers![0]!.colors?.fill).toBe('#ffffff');
    expect(warnings).toEqual(['Swimlane headers filled apart from their bodies were filled as their bodies.']);
  });

  it('keeps no outline width or fill of a lane\'s own, and warns of one other than the diagram draws', async () => {
    const pool = (lane: string) => page(`${swim('p', 'startSize=32;', 'width="400" height="200"')}${swim('l', lane, 'y="32" width="400" height="168"', 'p')}`);
    const odd = await pool('strokeWidth=4;fillColor=#ff0000;swimlaneFillColor=#ff0000;');
    const lane = (odd.data.containers![0] as { lanes: readonly { colors?: object }[] }).lanes[0]!;
    expect(lane.colors).toBeUndefined();
    expect(odd.warnings).toEqual([
      'Lanes were outlined as wide as the diagram outlines them; the widths their styles give were dropped.', 'Lanes draw no fill; their fills were dropped.',
    ]);
    expect((await pool('strokeWidth=1;fillColor=none;swimlaneFillColor=none;')).warnings).toEqual([]);
  });

  it('reads the regions it writes with no warning', async () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 900, height: 600, data: {
      nodes: [{ id: 'a', lines: ['A'], at: { x: 40, y: 400 } }], edges: [],
      containers: [
        { id: 'k', role: 'container' as const, label: 'Box', box: { x: 0, y: 0, width: 200, height: 100 }, colors: { fill: '#ffeeaa', strokeWidth: 3 } },
        { id: 'r', role: 'pool' as const, axis: 'y' as const, label: 'Rows', box: { x: 300, y: 0, width: 400, height: 200 }, lanes: [{ id: 'r1', label: 'One' }, { id: 'r2' }] },
        { id: 'c', role: 'pool' as const, axis: 'x' as const, label: 'Cols', box: { x: 0, y: 250, width: 400, height: 200 }, lanes: [{ id: 'c1' }, { id: 'c2', colors: { stroke: '#ff0000' } }] },
      ],
    } }] };
    const written = DIAGRAM_DRAW_XML.write!(doc);
    const { warnings } = await DIAGRAM_DRAW_XML.read!(written.text);
    expect(warnings).toEqual([]);
  });
});
