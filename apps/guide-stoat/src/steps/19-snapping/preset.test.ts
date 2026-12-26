import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, nodeShapesOf, shapeCoversPoint, type FeaturePreset, type RectPose } from '@weasel-js/core';
import { stoatPreset as preset19 } from './preset';
import { stoatPreset as preset22 } from '../22-editing/preset';
import type { StoatData, StoatLayer } from '../18-picking/model';

describe.each([['19', preset19], ['22', preset22]])("step %s's box painter", (_step, preset: FeaturePreset) => {
  it("picks Start by its rounded outline, not its pose's corner", () => {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
    const shapes = nodeShapesOf(scene);
    for (const shape of preset.shapes ?? []) shapes.register('painter' in shape ? shape.painter : shape);
    const id = scene.add({
      id: asNodeId('start'), kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
    });
    const node = scene.get(id)!;
    const covers = (x: number, y: number, scale: number) => shapeCoversPoint(node, node.pose, x, y, { shapes, scale, tolerance: 4 / scale });
    // One unit inside the pose's corner, where the rounding leaves no ink.
    expect(covers(41, 41, 4)).toBe(false);
    expect(covers(60, 60, 4)).toBe(true);
  });
});
