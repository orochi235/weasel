/** A DOT node placed by `pos` is centered there once its label, measured with a real face, grows its box. */
import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { registerCanvasFont } from '@weasel-js/font';
import { CHART_LAYERS, CHART_REGISTRY } from './chartDocument';
import { importChart } from './importExport';

registerCanvasFont('sans-serif');

it('centers a DOT node on its pos when its label grows the box', async () => {
  const centers = async (label: string) => {
    const scene = createScene({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
    await importChart(scene, { name: 'g.dot', text: async () => `digraph { a [pos="2,1", label="${label}"]; b [pos="12,1", label="b"] }` });
    const pose = (id: string) => scene.get(id as never)!.pose as { x: number; width: number };
    const center = (id: string) => pose(id).x + pose(id).width / 2;
    return { width: pose('a').width, apart: center('b') - center('a') };
  };
  const short = await centers('a');
  const long = await centers('a label far longer than the least width of its box');
  expect(long.width).toBeGreaterThan(short.width);
  expect(long.apart).toBeCloseTo(short.apart, 2);
});
