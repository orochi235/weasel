import { describe, expect, it } from 'vitest';
import type { DiagramData } from '@weasel-js/diagram';
import type { DiagramDocument } from '../document';
import { asGraph } from '../testing/asGraph';
import { DIAGRAM_DRAW_XML } from './format';

const PLACED = [{ id: 'a', at: { x: 0, y: 0 } }, { id: 'b', at: { x: 300, y: 0 } }];
const write = (data: DiagramData) => DIAGRAM_DRAW_XML.write!({ pages: [{ kind: 'graph', id: 'p', width: 600, height: 300, data }] });
const read = async (text: string) => {
  const { document, warnings } = await DIAGRAM_DRAW_XML.read!(text);
  return { data: asGraph((document as DiagramDocument).pages[0]!).data, warnings };
};

describe('what draw-style XML lost without a word', () => {
  it('names what each kind of cell loses of a style they share, in every page', async () => {
    const style = 'startSize=20;rounded=1;';
    const cells = `<mxCell id="0"/><mxCell id="1" parent="0"/>${['a', 'b'].map((id, i) => `<mxCell id="${id}" style="${style}" vertex="1" parent="1"><mxGeometry x="${i * 90}" width="40" height="20" as="geometry"/></mxCell>
      <mxCell id="e${id}" style="${style}" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>`).join('')}`;
    const page = `<mxGraphModel><root>${cells}</root></mxGraphModel>`;
    const lost = ['Arrowheads were drawn at the diagram\'s own size.', 'Rounded bends in connectors were drawn square.'];
    expect((await read(page)).warnings).toEqual(lost);
    expect((await read(`<mxfile><diagram id="p"><mxGraphModel><root/></mxGraphModel></diagram><diagram id="q">${page}</diagram></mxfile>`)).warnings).toEqual(lost);
  });

  it('says nothing of text settings on a cell with no text, or of what only editing uses', async () => {
    const cell = (id: string, style: string, value = '') => `<mxCell id="${id}" value="${value}" style="${style}" vertex="1" parent="1"><mxGeometry width="40" height="20" as="geometry"/></mxCell>`;
    const page = (cells: string) => `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;
    const below = 'outlineConnect=0;verticalLabelPosition=bottom;verticalAlign=top;align=left;spacingTop=4;fontStyle=12;labelBackgroundColor=#ff0000;';
    expect((await read(page(cell('a', below)))).warnings).toEqual([]);
    // Cells of one style, one with no text: each is read for itself, in either order.
    const said = ['Text set beside its cell was drawn on it.', 'Text set to one side was centered.', 'Room set around cells\' text was dropped.', 'Boxes drawn behind text were left out.'];
    for (const cells of [cell('a', below) + cell('b', below, 'B'), cell('b', below, 'B') + cell('a', below)]) {
      expect((await read(page(cells))).warnings).toEqual(expect.arrayContaining(said));
    }
    const line = '<mxCell id="e" style="fontSize=20;align=left;verticalAlign=bottom;" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>';
    expect((await read(page(cell('a', '') + cell('b', '') + line))).warnings).toEqual([]);
    expect((await read(page(cell('g', 'group;fontColor=#ff0000;') + cell('a', '').replace('parent="1"', 'parent="g"')))).warnings).toEqual([]);
  });

  it('says nothing of text settings on an HTML cell whose markup shows no text', async () => {
    const empty = '&lt;div&gt;&lt;br&gt;&lt;/div&gt;';
    const page = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="${empty}" style="html=1;align=left;fontStyle=4;" vertex="1" parent="1"><mxGeometry width="40" height="20" as="geometry"/></mxCell></root></mxGraphModel>`;
    const { data, warnings } = await read(page);
    expect(warnings).toEqual([]);
    expect(data.nodes[0]!.lines ?? []).toEqual([]);
  });

  it('says nothing of a box behind text in the color of the shape it is on', async () => {
    const warningsOf = async (style: string) => (await read(`<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="A" style="${style}" vertex="1" parent="1"><mxGeometry width="40" height="20" as="geometry"/></mxCell></root></mxGraphModel>`)).warnings;
    expect(await warningsOf('labelBackgroundColor=white;')).toEqual([]);
    expect(await warningsOf('labelBackgroundColor=#FF0000;fillColor=#ff0000;')).toEqual([]);
    for (const style of ['labelBackgroundColor=white;fillColor=#ff0000;', 'labelBackgroundColor=white;fillColor=none;', 'labelBackgroundColor=white;labelPosition=left;']) {
      expect(await warningsOf(style)).toContain('Boxes drawn behind text were left out.');
    }
  });

  it('names a double outline, and only where there is one', async () => {
    const warningsOf = async (double: string) => (await read(`<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="A" style="double=${double};" vertex="1" parent="1"><mxGeometry width="40" height="20" as="geometry"/></mxCell></root></mxGraphModel>`)).warnings;
    expect(await warningsOf('0')).toEqual([]);
    expect(await warningsOf('1')).toEqual(['Double outlines were drawn single.']);
  });

  it('writes a connector that names no router as the curve the diagram draws', async () => {
    expect((await read(write({ nodes: PLACED, edges: [{ from: 'a', to: 'b' }] }).text)).data.edges[0]!.router).toBe('bezier');
  });

  it('keeps a group\'s heading rows under its title', async () => {
    const { text } = write({ nodes: PLACED, edges: [], clusters: [{ id: 'g', label: 'Group', members: ['a'], rows: [{ kind: 'label', text: 'under' }] }] });
    expect((await read(text)).data.clusters![0]!.label).toBe('Group\nunder');
  });

  it('keeps the color of a label in a cell of its own, and names a gradient and a key it does not know', async () => {
    const box = (id: string, x: number, style = '') => `<mxCell id="${id}" style="${style}" vertex="1" parent="1"><mxGeometry x="${x}" width="40" height="20" as="geometry"/></mxCell>`;
    const { data, warnings } = await read(`<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${box('a', 0, 'gradientColor=#ff0000;madeUp=1;')}${box('b', 200)}`
      + '<mxCell id="e" edge="1" parent="1" source="a" target="b"><mxGeometry relative="1" as="geometry"/></mxCell>'
      + '<mxCell id="l" value="go" style="edgeLabel;fontColor=#ff0000;" vertex="1" parent="e"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>');
    expect(data.edges[0]!.colors).toEqual({ label: '#ff0000' });
    expect(warnings).toEqual(['Gradients were drawn as one color.', 'Draw-style XML style keys a diagram does not hold were dropped: madeUp.']);
  });
});
