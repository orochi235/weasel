import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { plotHandles } from './editing/handleLayer';
import { compilePlot } from './plotData';
import {
  plotMarkKeyOf, plotMarkOf, plotMeasureOf, plotRootContaining, plotRootOf, plotRootsIn, plotSizeOf, plotSpecs, redrawSpecs, replacePlotData,
  type PlotSceneData, type PlotSpec,
} from './plotScene';
import { redrawnMarks } from './editing/redrawn';
import { PLOT_THEME } from './theme';
import { setXyValue } from './xychart/edit';
import type { XyChartData } from './xychart/types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const DATA: XyChartData = {
  kind: 'xychart',
  x: { kind: 'band', categories: ['a', 'b'] },
  y: { min: 0, max: 10 },
  series: [{ kind: 'bar', values: [4, 6] }, { kind: 'line', values: [2, 8] }],
};
const BOX = { x: 100, y: 50, width: 400, height: 300 };

function sceneOf(data: XyChartData = DATA) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const spec of plotSpecs(data, { id: 'p', box: BOX, measure })) scene.add(spec as PlotSpec);
  return scene;
}

describe('plotSpecs', () => {
  it('is one group root holding the spec, then every mark under it, keyed by mark', () => {
    const [root, ...marks] = plotSpecs(DATA, { id: 'p', box: BOX, measure, layer: 'shapes' });
    expect(root).toMatchObject({ kind: 'group', id: 'p', layer: 'shapes', pose: BOX, data: { plot: { data: DATA, theme: PLOT_THEME } } });
    expect(marks.map((m) => m.id)).toEqual(compilePlot(DATA, BOX, PLOT_THEME, measure).map((m) => `p/${m.key}`));
    expect(marks.every((m) => m.parent === 'p' && m.kind === 'mark')).toBe(true);
    expect(plotRootOf(root)!.data).toBe(DATA);
    expect(plotMarkOf(marks.find((m) => m.id === 'p/bar:0:1'))).toMatchObject({ kind: 'bar', datum: { value: 6 } });
    expect(plotRootOf(marks[0])).toBeNull();
  });

  it('puts the root under `parent` when one is given, and the marks under the root', () => {
    const [root, ...marks] = plotSpecs(DATA, { id: 'p', box: BOX, measure, parent: 'page' });
    expect(root.parent).toBe('page');
    expect(marks.every((m) => m.parent === 'p')).toBe(true);
    expect(plotSpecs(DATA, { id: 'p', box: BOX, measure })[0]).not.toHaveProperty('parent');
  });
});

describe('a plot in a scene', () => {
  it('draws its marks in the root\'s frame, so moving the root moves the chart', () => {
    const scene = sceneOf();
    expect(plotRootsIn(scene as never)).toEqual(['p']);
    expect([plotRootContaining(scene as never, 'p'), plotRootContaining(scene as never, 'p/bar:0:1'), plotRootContaining(scene as never, 'nope')]).toEqual(['p', 'p', null]);
    const handles = [...plotHandles(scene as never)];
    const bar = handles.find((h) => h.markId === 'p/bar:0:0')!;
    const local = scene.get('p/bar:0:0' as NodeId)!.pose;
    expect(bar.at).toEqual({ x: BOX.x + local.x + local.width / 2, y: BOX.y + local.y });
    expect(handles.filter((h) => h.markId.includes('/point:'))).toHaveLength(2);
    expect(handles.some((h) => h.markId.includes('/line:'))).toBe(false);
  });

  it('replaces its spec and rebuilds its marks as one undo entry', () => {
    const scene = sceneOf();
    const before = scene.get('p/bar:0:1' as NodeId)!.pose;
    replacePlotData(scene, 'p', setXyValue(DATA, 0, 1, 9), { label: 'Edit value', measure });
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 9]);
    const after = scene.get('p/bar:0:1' as NodeId)!;
    expect(after.pose.height).toBeGreaterThan(before.height);
    expect(plotMarkOf(after)!.datum).toMatchObject({ value: 9 });
    expect(scene.historyEntries().at(-1)!.label).toBe('Edit value');

    scene.history.undo();
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toEqual(DATA);
    expect(scene.get('p/bar:0:1' as NodeId)!.pose).toEqual(before);
    scene.history.redo();
    expect(plotMarkOf(scene.get('p/bar:0:1' as NodeId))!.datum).toMatchObject({ value: 9 });
  });

  it('rebuilds a mark set that changes shape, and throws on a node that is no plot', () => {
    const scene = sceneOf();
    replacePlotData(scene, 'p', { ...DATA, series: [DATA.series[0]!] }, { measure });
    expect(scene.get('p/line:1' as NodeId)).toBeUndefined();
    expect(scene.childrenOf('p' as NodeId).every((id) => id.startsWith('p/'))).toBe(true);
    expect(() => replacePlotData(scene, 'p/bar:0:0', DATA)).toThrow(/not a plot root/);
  });

  it('keeps a child of the root that is no mark, above the rebuilt marks as it was', () => {
    const scene = sceneOf();
    const note = scene.add({ kind: 'mark', layer: 'main', parent: 'p' as NodeId, data: {} as PlotSceneData, pose: { x: 0, y: 0, width: 5, height: 5 } });
    replacePlotData(scene, 'p', setXyValue(DATA, 0, 1, 9), { measure });
    expect(scene.get(note)).toBeDefined();
    expect(scene.childrenOf('p' as NodeId).at(-1)).toBe(note);
  });

  it('keeps a mark hidden, locked, or passed over by picking through a redraw and its undo', () => {
    const scene = sceneOf({ ...DATA, title: 'Sales' });
    const [title, bar] = ['p/title' as NodeId, 'p/bar:0:0' as NodeId];
    scene.setHidden(title, true);
    scene.setLocked(title, true);
    scene.setLocked(bar, true);
    const flags = (id: NodeId) => [scene.get(id)!.hidden === true, scene.get(id)!.locked === true];
    replacePlotData(scene, 'p', setXyValue({ ...DATA, title: 'Sales' }, 0, 0, 9), { measure });
    expect(plotMarkOf(scene.get(bar))!.datum).toMatchObject({ value: 9 });
    expect([flags(title), flags(bar), flags('p/bar:0:1' as NodeId)]).toEqual([[true, true], [false, true], [false, false]]);
    scene.undo();
    expect(plotMarkOf(scene.get(bar))!.datum).toMatchObject({ value: 4 });
    expect([flags(title), flags(bar)]).toEqual([[true, true], [false, true]]);
    scene.setHidden(title, false);
    replacePlotData(scene, 'p', setXyValue({ ...DATA, title: 'Sales' }, 0, 0, 2), { measure });
    expect(flags(title)).toEqual([false, true]);
  });

  it('gives a mark the redraw adds no flags', () => {
    const scene = sceneOf();
    scene.setHidden('p/bar:0:1' as NodeId, true);
    replacePlotData(scene, 'p', { ...DATA, title: 'Sales' }, { measure });
    expect(scene.get('p/title' as NodeId)!.hidden).toBeUndefined();
    expect(scene.get('p/bar:0:1' as NodeId)!.hidden).toBe(true);
  });

  // Each child as its mark's key, or as itself for one that is no mark.
  const order = (scene: ReturnType<typeof sceneOf>) => scene.childrenOf('p' as NodeId).map((id) => plotMarkKeyOf(scene.get(id)) ?? id);
  const noteAt = (scene: ReturnType<typeof sceneOf>, index: number, id?: string) => scene.add({
    kind: 'mark', layer: 'main', parent: 'p' as NodeId, index, data: {} as PlotSceneData, pose: { x: 0, y: 0, width: 5, height: 5 },
    ...(id !== undefined ? { id: id as NodeId } : {}),
  });
  /** The order a preview of `data` shows: the root's children with dropped marks gone and added ones inserted. */
  const previewOrder = (scene: ReturnType<typeof sceneOf>, data: XyChartData) => {
    const root = scene.get('p' as NodeId)!;
    const specs = redrawSpecs(scene as never, 'p', compilePlot(data, plotSizeOf(root), PLOT_THEME, measure));
    const { shown, dropped, added } = redrawnMarks(scene as never, 'p', specs);
    const list: string[] = scene.childrenOf('p' as NodeId).map((id) => {
      const spec = shown.get(id);
      return spec !== undefined ? (spec.data as { plotMark: { key: string } }).plotMark.key : id;
    });
    for (const a of added) list.splice(a.index!, 0, `+${(a.data as { plotMark: { key: string } }).plotMark.key}`);
    return list.filter((id) => !dropped.has(id as NodeId)).map((k) => (k.startsWith('+') ? k.slice(1) : k));
  };

  it('keeps a child placed between marks above the mark below it, through an edit, a resize, undo and redo', () => {
    const scene = sceneOf();
    const below = order(scene).indexOf('bar:0:1');
    const note = noteAt(scene, below + 1);
    const before = order(scene);
    const edited = setXyValue(DATA, 0, 1, 9);
    expect(previewOrder(scene, edited)).toEqual(before);
    replacePlotData(scene, 'p', edited, { measure });
    expect(order(scene)).toEqual(before);
    expect(order(scene)[order(scene).indexOf(note) - 1]).toBe('bar:0:1');
    scene.history.undo();
    expect(order(scene)).toEqual(before);
    scene.history.redo();
    expect(order(scene)).toEqual(before);
    // A resize redraws through the same ops.
    scene.setPose('p' as NodeId, { ...BOX, width: 600 });
    replacePlotData(scene, 'p', edited, { measure });
    expect(order(scene)[order(scene).indexOf(note) - 1]).toBe('bar:0:1');
  });

  it('keeps a child above the nearest surviving mark when the one below it goes, and new marks in compile order', () => {
    const scene = sceneOf();
    const note = noteAt(scene, order(scene).indexOf('bar:0:1') + 1);
    const survivor = order(scene)[order(scene).indexOf('bar:0:0') - 1]!;
    // Bars gone: the note rides on the mark below the first bar.
    const lines: XyChartData = { ...DATA, series: [DATA.series[1]!] };
    const preview = previewOrder(scene, lines);
    replacePlotData(scene, 'p', lines, { measure });
    expect(order(scene)).toEqual(preview);
    expect(order(scene)[order(scene).indexOf(note) - 1]).toBe(survivor);
    // A series added back: its marks come in compile order, the note still on its mark.
    const preview2 = previewOrder(scene, DATA);
    replacePlotData(scene, 'p', DATA, { measure });
    expect(order(scene)).toEqual(preview2);
    const marks = order(scene).filter((k) => k !== note);
    expect(marks).toEqual(compilePlot(DATA, BOX, PLOT_THEME, measure).map((m) => m.key));
    expect(order(scene)[order(scene).indexOf(note) - 1]).toBe(survivor);
  });

  it('gives a mark a free id when a child the redraw keeps holds its own, and keeps both through undo and redo', () => {
    const scene = sceneOf();
    const note = noteAt(scene, 0, 'p/title');
    replacePlotData(scene, 'p', { ...DATA, title: 'Sales' }, { measure });
    expect(plotMarkOf(scene.get(note))).toBeNull();
    const title = scene.childrenOf('p' as NodeId).find((id) => plotMarkKeyOf(scene.get(id)) === 'title')!;
    expect(title).toBe('p/title~2');
    expect(scene.get(title)!.data).toMatchObject({ text: 'Sales' });
    scene.history.undo();
    expect(scene.get(note)).toBeDefined();
    expect(scene.get(title)).toBeUndefined();
    scene.history.redo();
    expect(scene.get(title)).toBeDefined();
    expect(scene.get(note)).toBeDefined();
    // A further edit finds the title by its key, and keeps its id.
    replacePlotData(scene, 'p', { ...DATA, title: 'Revenue' }, { measure });
    expect(scene.get(title)!.data).toMatchObject({ text: 'Revenue' });
  });

  it('lays out again with the measure the root was built with when a redraw names none, through a resize and undo', () => {
    const wide = (text: string) => ({ width: text.length * 11, height: 20 });
    const titled: XyChartData = { ...DATA, title: 'Sales' };
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const spec of plotSpecs(titled, { id: 'p', box: BOX, measure: wide })) scene.add(spec as PlotSpec);
    const titleWith = (m: typeof wide, data: XyChartData, size = BOX) => compilePlot(data, size, PLOT_THEME, m).find((k) => k.key === 'title')!.pose;
    const edited = setXyValue(titled, 0, 1, 9);
    replacePlotData(scene, 'p', edited);
    expect(scene.get('p/title' as NodeId)!.pose).toEqual(titleWith(wide, edited));
    expect(scene.get('p/title' as NodeId)!.pose).not.toEqual(titleWith(measure, edited));
    // A resize, redrawn with no measure named.
    const bigger = { ...BOX, width: 600 };
    scene.setPose('p' as NodeId, bigger);
    replacePlotData(scene, 'p', edited);
    expect(scene.get('p/title' as NodeId)!.pose).toEqual(titleWith(wide, edited, bigger));
    // Undo brings back the older trait, and its measure with it.
    scene.history.undo();
    expect(plotMeasureOf(plotRootOf(scene.get('p' as NodeId)))).toBe(wide);
    // A measure named outranks the root's own, and is kept from then on.
    replacePlotData(scene, 'p', titled, { measure });
    expect(plotMeasureOf(plotRootOf(scene.get('p' as NodeId)))).toBe(measure);
  });
});
