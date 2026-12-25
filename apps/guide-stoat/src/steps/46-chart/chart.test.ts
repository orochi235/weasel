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
