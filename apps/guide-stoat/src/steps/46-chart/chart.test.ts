import { expect, it } from 'vitest';
import { addPage, pageNodeOf, placedPagesOf } from '@weasel-js/core';
import { addChart, chartBoxFor } from './chart';
import { ID, PAGE_SIZE, createFirstScene } from './document';

it("adds a chart to its page's node when another node holds the page's id", () => {
  const scene = createFirstScene();
  addPage(scene, { id: ID.start, ...PAGE_SIZE });
  const page = placedPagesOf(scene).find((p) => p.id === ID.start)!;
  const node = pageNodeOf(scene, page.id)!;
  expect(node).not.toBe(ID.start);
  const chart = scene.get(addChart(scene, page)!)!;
  expect(chart.parent).toBe(node);
  expect(chart.pose).toEqual(chartBoxFor(page));
});

it.each<[string, (scene: ReturnType<typeof createFirstScene>) => void]>([
  ['its page locked', (scene) => scene.setLocked(ID.page1, true)],
  ['the boxes layer locked', (scene) => scene.setLayerLocked('boxes', true)],
  ['its page hidden', (scene) => scene.setHidden(ID.page1, true)],
  ['the boxes layer hidden', (scene) => scene.setLayerVisible('boxes', false)],
])('adds nothing, and throws nothing, with %s', (_, change) => {
  const scene = createFirstScene();
  change(scene);
  const page = placedPagesOf(scene)[0]!;
  const before = { nodes: scene.nodes.size, entries: scene.historyEntries().length };
  expect(() => addChart(scene, page)).not.toThrow();
  expect(addChart(scene, page)).toBeNull();
  expect({ nodes: scene.nodes.size, entries: scene.historyEntries().length }).toEqual(before);
});
