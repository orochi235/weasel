import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { CHART_LAYERS, CHART_REGISTRY } from './chartDocument';
import { importChart } from './importExport';

it('keeps the most recently selected import when an earlier file finishes reading last', async () => {
  const scene = createScene({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
  let finishReading!: (text: string) => void;
  const slow = new Promise<string>((resolve) => { finishReading = resolve; });
  const earlier = importChart(scene, { name: 'earlier.mmd', text: () => slow });
  await importChart(scene, { name: 'later.mmd', text: async () => 'flowchart TD\nA[Later]' });
  const latest = scene.toJSON();

  finishReading('flowchart TD\nA[Earlier]');
  await earlier;

  expect(scene.toJSON()).toEqual(latest);
  expect(scene.historyIndex()).toBe(1);
});

it('centers a DOT node on its pos when its label grows the box', async () => {
  const centers = async (label: string) => {
    const scene = createScene({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
    await importChart(scene, { name: 'g.dot', text: async () => `digraph { a [pos="100,100", label="${label}"]; b [pos="900,100"] }` });
    const pose = (id: string) => scene.get(id as never)!.pose as { x: number; width: number };
    const center = (id: string) => pose(id).x + pose(id).width / 2;
    return { width: pose('a').width, apart: center('b') - center('a') };
  };
  const short = await centers('a');
  const long = await centers('a label far longer than the least width of the box it is drawn in');
  expect(long.width).toBeGreaterThan(short.width);
  expect(long.apart).toBeCloseTo(short.apart, 6);
});
