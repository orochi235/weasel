import { circlePath } from '@weasel-js/geom';
import type { PlotData } from '@weasel-js/plot';
import { describe, expect, it } from 'vitest';
import type { DiagramDocument, DocumentPage, ImportResult } from './document';
import { DIAGRAM_JSON } from './jsonFormat';
import { JSON_PLOTS, JSON_SEQUENCE } from './jsonPlotFields';
import { sampledPages, sweepPlots, sweepSequence } from './testing/sweepData';

const sheet = { id: 'p', width: 800, height: 500 };
const back = (page: DocumentPage) => DIAGRAM_JSON.read!(DIAGRAM_JSON.write!({ pages: [page] } satisfies DiagramDocument).text) as ImportResult;
const plot = (data: object): DocumentPage => ({ kind: 'plot', ...sheet, data: data as PlotData });

describe('Diagram JSON charts and sequences', () => {
  it('writes every field, and reads it without a word', () => {
    const write = (doc: DiagramDocument) => ({ text: DIAGRAM_JSON.write!(doc).text, warnings: (DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text) as ImportResult).warnings });
    expect(sweepPlots(JSON_PLOTS, write)).toEqual([]);
    expect(sweepSequence(JSON_SEQUENCE, write)).toEqual([]);
  });

  it('reads back every value as it was', () => {
    for (const { name, page } of sampledPages()) expect(back(page).document.pages[0], name).toEqual(page);
  });

  it('names a field no chart or sequence has, on a page of its own and among shapes', () => {
    const pie = { kind: 'pie', slices: [{ label: 'a', value: 1, hue: 2 }], donut: true };
    const said = (...fields: string[]) => [`Diagram JSON fields a diagram does not have were ignored: ${fields.join(', ')}.`];
    expect(back(plot(pie)).warnings).toEqual(said('donut', 'hue'));
    const steps = [{ kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', guard: 'x', steps: [{ kind: 'activate', participant: 'A', depth: 2 }] }] }];
    const sequence = { participants: [{ id: 'A', role: 'db' }], steps } as never;
    expect(back({ kind: 'sequence', ...sheet, data: sequence }).warnings).toEqual(said('role', 'guard', 'depth'));
    const box = { x: 0, y: 0, width: 10, height: 10 };
    expect(back({
      kind: 'graph', ...sheet, data: { nodes: [], edges: [] }, embeds: [{ id: 'e', kind: 'plot', box, data: pie as never, ...{ spin: 1 } }, { id: 's', kind: 'sequence', box, data: sequence }],
    }).warnings).toEqual(said('role', 'guard', 'depth', 'spin', 'donut', 'hue'));
  });

  it('reads a participant\'s outline path back as a path, on a page of its own and among shapes', () => {
    const data = { participants: [{ id: 'A', outline: circlePath(0.5, 0.5, 0.5) }], steps: [] };
    const page: DocumentPage = { kind: 'sequence', ...sheet, data };
    expect(back(page).document.pages).toEqual([page]);
    const among: DocumentPage = { kind: 'graph', ...sheet, data: { nodes: [], edges: [] }, embeds: [{ id: 'e', kind: 'sequence', box: { x: 0, y: 0, width: 9, height: 9 }, data }] };
    expect(back(among).document.pages).toEqual([among]);
  });

  it('reads back a value a chart is missing', () => {
    for (const data of [
      { kind: 'xychart', series: [{ kind: 'bar', values: [1, Number.NaN, 3] }] },
      { kind: 'radar', axes: [{ id: 'a' }, { id: 'b' }], curves: [{ id: 'c', values: [Number.NaN, 2] }] },
      { kind: 'journey', sections: [{ tasks: [{ name: 'Go', score: Number.NaN, actors: [] }] }] },
    ] satisfies PlotData[]) {
      expect((back(plot(data)).document.pages[0] as { data: PlotData }).data).toEqual(data);
    }
  });
});
