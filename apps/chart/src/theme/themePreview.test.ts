import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { DIAGRAM_THEMES, forkTheme, sequenceSpecs, setThemeValue, withDiagramRegistry, type SequenceData } from '@weasel-js/diagram';
import { plotSpecs, type PlotSpec } from '@weasel-js/plot';
import type { ChartScene } from '../chartDocument';
import { applyChartTheme } from './applyChartTheme';
import { themePreviewFrame } from './themePreview';

const SEQ: SequenceData = {
  participants: [{ id: 'a', label: 'Alice' }, { id: 'b', label: 'Bob' }],
  steps: [{ kind: 'message', id: 'm1', from: 'a', to: 'b', text: 'Hello', line: 'solid', head: 'arrow' }, { kind: 'note', id: 'n1', over: ['a', 'b'], text: 'A note' }],
};
const PLOT = { kind: 'xychart', x: { kind: 'band', categories: ['a', 'b'] }, y: { min: 0, max: 10 }, series: [{ kind: 'bar', values: [4, 6] }] } as const;

function chart(): ChartScene {
  const scene = createScene({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry<RectPose>() }) as unknown as ChartScene;
  for (const spec of sequenceSpecs(SEQ, { id: 'seq', at: { x: 0, y: 0 } })) scene.add(spec as never);
  for (const spec of plotSpecs(PLOT as never, { id: 'p', box: { x: 600, y: 0, width: 400, height: 300 }, layer: 'main' })) scene.add(spec as PlotSpec as never);
  return scene;
}

describe('themePreviewFrame', () => {
  it('shows what applying a larger face would write over a sequence and a plot, and writes nothing', () => {
    const scene = chart();
    const big = setThemeValue(forkTheme(DIAGRAM_THEMES.paper!), ['font', 'size'], 24);
    const version = scene.getVersion();
    const depth = scene.historyIndex();
    const frame = themePreviewFrame(scene, big);
    expect(scene.getVersion()).toBe(version);
    expect(scene.historyIndex()).toBe(depth);
    expect(frame.shown.length).toBeGreaterThan(0);

    // What the preview shows is what the commit writes, node for node.
    applyChartTheme(scene, big);
    for (const [id, entry] of frame.shown) {
      const node = scene.get(id)!;
      if (entry.data !== undefined) expect(entry.data(undefined as never)).toEqual(node.data);
      if (entry.pose !== undefined) expect(entry.pose).toEqual(node.pose);
    }
    for (const p of frame.proposed) expect(scene.get(p.id as never)?.data).toEqual(p.data);
    for (const id of frame.removed) expect(scene.get(id)).toBeUndefined();
    expect(frame.shown.some(([id]) => id.startsWith('seq'))).toBe(true);
  });

  it('shows nothing for the theme the chart is already in', () => {
    const scene = chart();
    applyChartTheme(scene, DIAGRAM_THEMES.paper!);
    const frame = themePreviewFrame(scene, DIAGRAM_THEMES.paper!);
    expect(frame).toEqual({ shown: [], proposed: [], removed: [] });
  });
});
