import { describe, expect, it } from 'vitest';
import type { NodeId } from '@weasel-js/routing';
import { plotRootOf, replacePlotData, setXyValue, type XyChartData } from '@weasel-js/plot';
import type { DiagramDocument, PlotPage } from './document';
import { documentFromScene } from './fromScene';
import { exportPageSvg } from './pageSvg';
import { plotRootIdOf, plotThemeOf } from './plotPages';
import { MEASURE, THEME, drawnScene } from './testing/docScene';
import { documentSpecs } from './toScene';

const CHART: XyChartData = {
  kind: 'xychart', title: 'Sales', x: { kind: 'band', categories: ['a', 'b'] }, y: { min: 0, max: 10 },
  series: [{ kind: 'bar', values: [3, 7] }],
};
const DOC: DiagramDocument = {
  pages: [
    { kind: 'graph', id: 'one', width: 400, height: 300, data: { nodes: [{ id: 'n', lines: ['N'], at: { x: 20, y: 30 } }], edges: [] } },
    { kind: 'plot', id: 'two', name: 'Chart', width: 500, height: 300, data: CHART },
  ],
  theme: THEME.id,
};

function sceneOf(doc: DiagramDocument = DOC) {
  return drawnScene(documentSpecs(doc, { measure: MEASURE, theme: THEME }));
}

describe('plot pages', () => {
  it('draw as one plot root filling the page where it is placed, in the theme\'s roles', () => {
    const { specs } = documentSpecs(DOC, { measure: MEASURE, theme: THEME });
    const root = specs.find((s) => s.id === plotRootIdOf('two'))!;
    // Page two starts past page one and the 40 gap.
    expect(root.pose).toEqual({ x: 440, y: 0, width: 500, height: 300 });
    expect(plotRootOf(root)).toEqual({ data: CHART, theme: plotThemeOf(THEME) });
    expect(specs.filter((s) => s.parent === plotRootIdOf('two')).length).toBeGreaterThan(5);
    expect(specs.find((s) => s.id === 'n')!.pose).toMatchObject({ x: 20, y: 30 });
  });

  it('read back from the scene as the spec the root holds, edits included, beside the graph pages', () => {
    const scene = sceneOf();
    replacePlotData(scene, plotRootIdOf('two'), setXyValue(CHART, 0, 1, 9));
    const doc = documentFromScene(scene, { theme: THEME });
    expect(doc.pages.map((p) => p.kind)).toEqual(['graph', 'plot']);
    const plot = doc.pages[1] as PlotPage;
    expect(plot).toMatchObject({ id: 'two', name: 'Chart', width: 500, height: 300 });
    expect((plot.data as XyChartData).series[0]!.values).toEqual([3, 9]);
    const graph = doc.pages[0]!;
    expect(graph.kind === 'graph' && graph.data.nodes.map((n) => n.id)).toEqual(['n']);
  });

  it('export to SVG as their marks', async () => {
    const scene = sceneOf();
    const svg = await exportPageSvg(scene as never, { x: 440, y: 0, width: 500, height: 300 }, { background: null });
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const bar = scene.get(`${plotRootIdOf('two')}/bar:0:1` as NodeId)!;
    const color = (bar.data as { fill: { paint: { color: string } } }).fill.paint.color;
    expect(parsed.querySelector(`[fill="${color}"]`)).not.toBeNull();
    expect(parsed.querySelector('text')?.textContent).toBe('Sales');
  });

  it('leave out a connector to a shape drawn over a plot page, with the shape', () => {
    const one = DOC.pages[0]!;
    const doc: DiagramDocument = {
      ...DOC,
      pages: [
        { ...one, data: { nodes: [{ id: 'n', lines: ['N'], at: { x: 20, y: 30 } }, { id: 'm', lines: ['M'], at: { x: 600, y: 100 } }], edges: [{ id: 'nm', from: 'n', to: 'm' }] } } as DiagramDocument['pages'][number],
        DOC.pages[1]!,
      ],
    };
    const read = documentFromScene(sceneOf(doc), { theme: THEME });
    expect(read.pages[1]!.kind).toBe('plot');
    expect(read.pages.flatMap((p) => (p.kind === 'graph' ? p.data.nodes.map((n) => n.id) : []))).toEqual(['n']);
    expect(read.crossPageEdges ?? []).toEqual([]);
  });
});
