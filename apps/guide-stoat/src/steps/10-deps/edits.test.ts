import { asNodeId, createOperandList, createScene } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { StoatLayer } from './Stoat';
import type { StoatData } from './drawBox';
import { addBox, recolor, setBoxColor } from './edits';
import { paintAction } from './paint';

function fixture() {
  const scene = createScene<StoatData, StoatLayer>({ systemLayers: [{ id: 'boxes' }] });
  const start = asNodeId('start');
  scene.add({
    id: start, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  addBox(scene);
  return { scene, start };
}

describe('Chapter 10 edits', () => {
  it('refuses to add to a locked layer', () => {
    const { scene } = fixture();
    scene.setLayerLocked('boxes', true);
    const before = scene.historyIndex();
    addBox(scene);
    expect(scene.historyIndex()).toBe(before);
  });

  it('leaves locked boxes alone when rotating fills', () => {
    const { scene, start } = fixture();
    addBox(scene);
    scene.setLocked(start, true);
    const before = scene.get(start)?.data;
    const first = scene.get(asNodeId('row-0'))?.data;
    recolor(scene);
    expect(scene.get(start)?.data).toEqual(before);
    expect(scene.get(asNodeId('row-1'))?.data).toMatchObject({ fill: first?.role === 'box' ? first.fill : undefined });
  });

  it('leaves Start alone when its layer is locked', () => {
    const { scene, start } = fixture();
    scene.setLayerLocked('boxes', true);
    const before = scene.get(start)?.data;
    setBoxColor(scene, start, '#c7e9c0');
    expect(scene.get(start)?.data).toEqual(before);
  });

  it('ignores locked boxes in an explicit Paint operand list', () => {
    const { scene, start } = fixture();
    scene.setLocked(start, true);
    const deps = { scene, operands: createOperandList([start]), 'stoat.color': '#c7e9c0' };
    const before = scene.historyIndex();
    expect(paintAction.enabled?.(deps)).not.toBe(true);
    const invoker = paintAction.invoker;
    if (invoker?.timing !== 'immediate') throw new Error('Paint must run immediately');
    invoker.run(deps, undefined);
    expect(scene.historyIndex()).toBe(before);
  });

  it('restores the original fill when a color edit is canceled', () => {
    const { scene, start } = fixture();
    const before = scene.get(start)?.data;
    const cursor = scene.historyIndex();
    const edit = scene.history.beginJournal({ label: 'Color' });
    setBoxColor(scene, start, '#c7e9c0');
    setBoxColor(scene, start, '#fdd0a2');
    expect(scene.get(start)?.data).not.toEqual(before);
    edit.cancel();
    expect(scene.get(start)?.data).toEqual(before);
    expect(scene.historyIndex()).toBe(cursor);
  });
});
