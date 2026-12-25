import { describe, expect, it, vi } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, diagramThemeOf, withDiagramRegistry, type MeasureRowText } from '@weasel-js/diagram';
import { plotSpecs, type PlotSpec } from '@weasel-js/plot';
import type { ChartScene } from '../chartDocument';
import { applyChartTheme } from './applyChartTheme';

const data = { kind: 'xychart', x: { kind: 'band', categories: ['a', 'b'] }, y: { min: 0, max: 10 }, series: [{ kind: 'bar', values: [4, 6] }] } as const;

function plotScene(): ChartScene {
  const scene = createScene({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry<RectPose>() }) as unknown as ChartScene;
  for (const spec of plotSpecs(data as never, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, layer: 'main' })) scene.add(spec as PlotSpec as never);
  return scene;
}

/** Every node of plot `p`, as data, by id. */
const plotNodes = (scene: ChartScene) => new Map(['p', ...scene.childrenOf('p' as never)].map((id) => [id, scene.get(id as never)!.data]));

describe('applyChartTheme', () => {
  it("lays a chart's plots out again with the measure it is given", () => {
    const scene = plotScene();
    const measure = vi.fn<MeasureRowText>((text) => ({ width: text.length * 7, height: 14 }));
    applyChartTheme(scene, DIAGRAM_THEMES.blueprint!, undefined, { measure });
    expect(measure).toHaveBeenCalled();
  });

  it.each([
    ['its root', (_scene: ChartScene) => 'p'],
    ['one mark', (scene: ChartScene) => scene.childrenOf('p' as never)[0]!],
  ])('leaves a plot whole while %s is locked, and themes the rest', (_what, lockedOf) => {
    const scene = plotScene();
    scene.setLocked(lockedOf(scene) as never, true);
    const before = plotNodes(scene);
    expect(() => applyChartTheme(scene, DIAGRAM_THEMES.blueprint!)).not.toThrow();
    expect(plotNodes(scene)).toEqual(before);
    expect(diagramThemeOf(scene).id).toBe('blueprint');
  });
});
