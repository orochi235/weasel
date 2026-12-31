import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { plotRootOf, plotSpecs, replacePlotData, type PlotSceneData, type PlotSpec } from '../plotScene';
import type { XyChartData } from '../xychart/types';
import { foldPlotText, isPlotText, plotTextDatumOf } from './textEdit';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const DATA: XyChartData = { kind: 'xychart', title: 'Sales', series: [{ kind: 'bar', values: [4, 6] }] };

function setup() {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.untracked(() => { for (const spec of plotSpecs(DATA, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec); });
  const type = (text: string) => scene.batch('Type', () => {
    scene.update('p/title' as NodeId, { data: { ...scene.get('p/title' as NodeId)!.data, text } as PlotSceneData });
  });
  const edits: { rootId: string; data: unknown; label: string }[] = [];
  const fold = (wrote = true) => foldPlotText(scene as never, 'p/title', wrote, (edit) => {
    edits.push(edit);
    replacePlotData(scene, edit.rootId, edit.data, { label: edit.label, measure });
  });
  return { scene, type, edits, fold };
}

describe('editing a chart\'s text in place', () => {
  it('knows a text mark naming an edit from any other', () => {
    const { scene } = setup();
    expect(plotTextDatumOf(scene.get('p/title' as NodeId))).toEqual({ edit: 'title' });
    expect(isPlotText(scene.get('p/title' as NodeId)!.data)).toBe(true);
    expect(isPlotText(scene.get('p/axis:value:label:0' as NodeId)!.data)).toBe(false);
  });

  it('folds the typed text into one edit of the spec, the typing itself undone', () => {
    const { scene, type, edits, fold } = setup();
    type('Revenue');
    fold();
    expect(edits).toEqual([{ rootId: 'p', label: 'Edit text', data: { ...DATA, title: 'Revenue' } }]);
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toEqual({ ...DATA, title: 'Revenue' });
    expect(scene.historyEntries().map((e) => e.label)).toEqual(['Edit text']);
    scene.history.undo();
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(DATA);
  });

  it('leaves nothing to redo when the typed text changes nothing in the spec', () => {
    const { scene, type, edits, fold } = setup();
    type('  Sales  ');
    fold();
    expect(edits).toEqual([]);
    expect(scene.get('p/title' as NodeId)!.data).toMatchObject({ text: 'Sales' });
    expect(scene.history.canRedo()).toBe(false);
  });

  it('commits nothing for an edit that wrote nothing', () => {
    const { scene, edits, fold } = setup();
    fold(false);
    expect(edits).toEqual([]);
    expect(scene.historyEntries()).toEqual([]);
  });

  it('leaves the edit before it alone when the editor wrote nothing, whatever the mark shows', () => {
    const { scene, type, edits, fold } = setup();
    // Not what a compile gives the mark, and not the text editor's doing.
    type('Stale');
    const before = scene.historyEntries();
    fold(false);
    expect(edits).toEqual([]);
    expect(scene.get('p/title' as NodeId)!.data).toMatchObject({ text: 'Stale' });
    expect(scene.historyEntries()).toEqual(before);
    expect(scene.history.canRedo()).toBe(false);
  });

  it('leaves history alone when the text was left as shown, though the spec would normalize it', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const spaced: XyChartData = { ...DATA, title: '  Sales  ' };
    scene.untracked(() => { for (const spec of plotSpecs(spaced, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec); });
    const other = scene.add({ kind: 'mark', layer: 'main', data: {} as PlotSceneData, pose: { x: 0, y: 0, width: 5, height: 5 } });
    scene.batch('Move', () => scene.setPose(other, { x: 50, y: 0, width: 5, height: 5 }));
    const before = scene.historyEntries();
    const edits: unknown[] = [];
    foldPlotText(scene as never, 'p/title', false, (edit) => edits.push(edit));
    expect(edits).toEqual([]);
    expect(scene.get(other)!.pose.x).toBe(50);
    expect(scene.historyEntries()).toEqual(before);
  });
});

it('keeps a copied title and its history when the editor closes unchanged', () => {
  const { scene } = setup();
  const root = scene.get('p' as NodeId)!;
  const title = scene.get('p/title' as NodeId)!;
  scene.batch('Duplicate', () => {
    scene.add({ ...root, id: 'copy' as NodeId });
    scene.add({ ...title, id: 'copied-title' as NodeId, parent: 'copy' as NodeId });
  });
  foldPlotText(scene as never, 'copied-title', false, () => { throw new Error('Unexpected edit'); });
  expect(scene.get('copied-title' as NodeId)).toBeDefined();
  expect(scene.history.canUndo()).toBe(true);
  scene.update('copied-title' as NodeId, { data: { ...title.data, text: 'Revenue' } as PlotSceneData });
  foldPlotText(scene as never, 'copied-title', true, (edit) => {
    replacePlotData(scene, edit.rootId, edit.data, { measure });
  });
  expect(plotRootOf(scene.get('copy' as NodeId))?.data).toMatchObject({ title: 'Revenue' });
});
