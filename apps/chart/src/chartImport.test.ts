import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { CHART_LAYERS, CHART_REGISTRY } from './chartDocument';
import { importChart } from './importExport';

it('keeps the most recently selected import when an earlier file finishes reading last', async () => {
  const scene = createScene({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
  const slow = Promise.withResolvers<string>();
  const earlier = importChart(scene, { name: 'earlier.mmd', text: () => slow.promise });
  await importChart(scene, { name: 'later.mmd', text: async () => 'flowchart TD\nA[Later]' });
  const latest = scene.toJSON();

  slow.resolve('flowchart TD\nA[Earlier]');
  await earlier;

  expect(scene.toJSON()).toEqual(latest);
  expect(scene.historyIndex()).toBe(1);
});
