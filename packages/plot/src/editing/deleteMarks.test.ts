import { createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { pieEditor } from '../pie/editor';
import type { PieData } from '../pie/types';
import type { PlotData } from '../plotData';
import { plotMarkOf, plotRootOf, plotSpecs, type PlotSceneData, type PlotSpec } from '../plotScene';
import { commitPlotDelete, plotDeletes } from './deleteMarks';
import { plotSchemaOf, plotTablesIn } from './schemas';

const PIE: PieData = { kind: 'pie', title: 'Share', slices: [{ label: 'A', value: 4 }, { label: 'B', value: 3 }, { label: 'C', value: 2 }] };

const KINDS: readonly PlotData[] = [
  PIE,
  { kind: 'xychart', title: 'T', series: [{ kind: 'bar', values: [4, 6, 8] }, { kind: 'line', values: [1, 2, 3] }] },
  { kind: 'timeline', sections: [{ name: 'S', periods: [{ label: 'P', events: ['e', 'f'] }, { label: 'Q', events: ['g'] }] }] },
  { kind: 'journey', sections: [{ name: 'S', tasks: [{ name: 'a', score: 3, actors: ['Me'] }, { name: 'b', score: 4, actors: ['Me'] }] }] },
  { kind: 'gitgraph', commands: [{ kind: 'commit' }, { kind: 'commit', tag: 'v1' }, { kind: 'commit' }] },
  { kind: 'sankey', links: [{ source: 'a', target: 'b', value: 2 }, { source: 'b', target: 'c', value: 1 }, { source: 'd', target: 'c', value: 1 }] },
  { kind: 'packet', fields: [{ start: 0, end: 7, label: 'x' }, { start: 8, end: 15, label: 'y' }] },
  { kind: 'radar', axes: [{ id: 'p' }, { id: 'q' }, { id: 'r' }], curves: [{ id: 'k', values: [1, 2, 3] }, { id: 'l', values: [3, 2, 1] }] },
  { kind: 'quadrant', points: [{ name: 'm', x: 0.2, y: 0.4 }, { name: 'n', x: 0.6, y: 0.7 }] },
] as PlotData[];

function sceneOf(data: PlotData, ids: readonly string[] = ['p']) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.untracked(() => {
    for (const id of ids) for (const spec of plotSpecs(data, { id, box: { x: 0, y: 0, width: 600, height: 400 } })) scene.add(spec as PlotSpec);
  });
  const dataOf = (id = 'p') => plotRootOf(scene.get(id as NodeId))!.data;
  const remove = (picked: readonly string[]) => {
    scene.setSelection(picked as NodeId[]);
    const operands = { get: () => scene.getSelection(), set: (next: readonly NodeId[]) => scene.setSelection(next), adapterMethods: {} };
    commitPlotDelete(picked as NodeId[], { scene, operands } as unknown as ActionDeps);
  };
  return { scene, dataOf, remove };
}

describe('commitPlotDelete', () => {
  it('takes the slices the marks stand for out of the pie, each once and by its index before any went', () => {
    const { scene, dataOf, remove } = sceneOf(PIE);
    remove(['p/slice:0', 'p/legend:label:0', 'p/slice:1']);
    expect((dataOf() as PieData).slices.map((s) => s.label)).toEqual(['C']);
    expect(scene.getSelection()).toEqual([]);
    expect(scene.historyEntries().map((e) => e.label)).toEqual(['Delete']);
    scene.undo();
    expect(dataOf()).toEqual(PIE);
    expect(scene.get('p/slice:0' as NodeId)).toBeDefined();
  });

  it('takes marks of two charts and a loose node as one undo entry', () => {
    const { scene, dataOf, remove } = sceneOf(PIE, ['p', 'q']);
    scene.untracked(() => scene.add({ id: 'loose' as NodeId, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} as never }));
    remove(['p/slice:2', 'q/slice:0', 'loose']);
    expect(['p', 'q'].map((id) => (dataOf(id) as PieData).slices.map((s) => s.label))).toEqual([['A', 'B'], ['B', 'C']]);
    expect(scene.get('loose' as NodeId)).toBeUndefined();
    expect(scene.historyEntries()).toHaveLength(1);
  });

  it('deletes the chart, and edits nothing, when its root is among them', () => {
    const { scene } = sceneOf(PIE);
    expect(plotDeletes(scene as never, ['p/slice:0', 'p'])).toEqual({ edits: [], rest: ['p'] });
  });

  it('leaves an axis line in place, and the history alone', () => {
    const { scene, remove } = sceneOf(KINDS[1]!);
    const bare = scene.renderOrderNodes().filter((n) => { const m = plotMarkOf(n); return m !== null && m.datum === undefined; }).map((n) => n.id);
    expect(bare.length).toBeGreaterThan(0);
    remove(bare);
    expect(bare.every((id) => scene.get(id) !== undefined)).toBe(true);
    expect(scene.historyEntries()).toEqual([]);
  });

  it('reads a slice the pie no longer holds as nothing to remove', () => {
    expect(pieEditor.remove!(PIE, { slice: 9 })).toBeNull();
  });

  it.each(KINDS.map((data) => [data.kind, data] as const))('empties a %s of every row its marks stand for, however many go at once', (_kind, data) => {
    const { scene, dataOf, remove } = sceneOf(data);
    const rows = (d: PlotData) => plotTablesIn(plotSchemaOf(d), d).reduce((n, { table, scope }) => n + table.count(d, scope), 0);
    const marks = scene.renderOrderNodes().filter((n) => plotMarkOf(n) !== null).map((n) => n.id);
    for (const id of marks) {
      const { edits } = plotDeletes(scene as never, [id]);
      for (const edit of edits) expect(rows(edit.data), id).toBeLessThanOrEqual(rows(data));
    }
    remove(marks);
    expect(rows(dataOf())).toBeLessThan(rows(data));
    scene.undo();
    expect(dataOf()).toEqual(data);
  });
});
