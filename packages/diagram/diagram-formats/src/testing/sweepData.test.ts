import { expect, it } from 'vitest';
import type { DiagramDocument } from '../document';
import { JSON_PLOTS } from '../jsonPlotFields';
import { sampledPages, sweepPlots } from './sweepData';

it('faults a default that is warned of once, quoting the warning', () => {
  const stated = ',"orientation":"vertical"';
  const write = (doc: DiagramDocument) => {
    const text = JSON.stringify(doc);
    return { text: text.replace(stated, ''), warnings: text.includes(stated) ? ['Stated.'] : [] };
  };
  expect(sweepPlots(JSON_PLOTS, write)).toEqual(['xychart: orientation = "vertical" means unset, and warned: Stated.']);
});

it('samples the fields of a chart\'s and a sequence\'s page beside those of the records in it', () => {
  const named = [...sampledPages()].filter(({ name }) => name.startsWith('page.name')).map(({ page }) => [page.kind, page.name]);
  expect(named).toEqual(expect.arrayContaining([['plot', 'Another'], ['sequence', 'Two\nlines']]));
});
