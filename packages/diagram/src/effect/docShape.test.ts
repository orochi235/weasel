import { describe, expect, it } from 'vitest';
import { readEffectDoc } from './docShape';
import type { EffectDoc } from './types';

const STAGES = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }];
const CLUSTERS = [{ id: 'outer', label: 'Outer', members: ['inner'] }, { id: 'inner', members: ['a', 'b'] }];
const BOXES = { outer: { x: 0, y: 0, width: 300, height: 200 } };

const current: EffectDoc = { pipeline: { stages: STAGES, wires: [], clusters: CLUSTERS }, places: {}, clusterBoxes: BOXES };
const saved = { pipeline: { stages: STAGES, wires: [], groups: CLUSTERS }, places: {}, groupBoxes: BOXES };

describe('readEffectDoc with a doc saved under the old cluster names', () => {
  it('reads `groups` and `groupBoxes` as the clusters and boxes the new names give', () => {
    expect(readEffectDoc(JSON.parse(JSON.stringify(saved)))).toEqual(current);
  });

  it('writes what it read back under the new names only', () => {
    const text = JSON.stringify(readEffectDoc(JSON.parse(JSON.stringify(saved))));
    expect(text).not.toMatch(/"groups"|"groupBoxes"/);
    expect(JSON.parse(text)).toEqual(current);
  });

  it('keeps the new names where a doc has both, and drops the old', () => {
    const both = { ...saved, pipeline: { ...saved.pipeline, clusters: [] }, clusterBoxes: {} };
    const read = readEffectDoc(both);
    expect(read.pipeline.clusters).toEqual([]);
    expect(read.clusterBoxes).toEqual({});
    expect(JSON.stringify(read)).not.toMatch(/"groups"|"groupBoxes"/);
  });

  it('returns a doc already under the new names as itself', () => {
    expect(readEffectDoc(current)).toBe(current);
  });

  it('checks the renamed clusters like any others', () => {
    expect(() => readEffectDoc({ ...saved, pipeline: { ...saved.pipeline, groups: [{ id: 3, members: [] }] } }))
      .toThrow(expect.objectContaining({ path: 'doc.pipeline.clusters[0].id' }));
  });
});

describe('readEffectDoc sizes', () => {
  it('refuses a page or group box with a negative size, naming it', () => {
    const page = { id: 'p', width: -10, height: 100 };
    expect(() => readEffectDoc({ ...current, pages: [page] })).toThrow(expect.objectContaining({ path: 'doc.pages[0].width' }));
    expect(() => readEffectDoc({ ...current, clusterBoxes: { outer: { ...BOXES.outer, height: -1 } } }))
      .toThrow(expect.objectContaining({ path: 'doc.clusterBoxes.outer.height' }));
  });
});

describe('readEffectDoc labels', () => {
  it('reads where a dragged label stood before, and checks it as a placement', () => {
    const labels = { w1: { at: 0.7, offset: -12, dodge: false as const, draggedFrom: { at: 'end' as const, offset: 4, inset: 4 } } };
    expect(readEffectDoc({ ...current, labels }).labels).toEqual(labels);
    expect(() => readEffectDoc({ ...current, labels: { w1: { at: 0.7, draggedFrom: { at: 'side' } } } }))
      .toThrow(expect.objectContaining({ path: 'doc.labels.w1.draggedFrom.at' }));
  });
});

describe('readEffectDoc and many', () => {
  it('checks many on an input and still loads an output that carries it', () => {
    const doc = (port: Record<string, unknown>, side: 'inputs' | 'outputs') =>
      ({ pipeline: { stages: [{ id: 'a', title: 'A', [side]: [port] }], wires: [] }, places: {} });
    expect(() => readEffectDoc(doc({ id: 'in', type: 'image', many: 'yes' }, 'inputs')))
      .toThrow(expect.objectContaining({ path: 'doc.pipeline.stages[0].inputs[0].many' }));
    expect(() => readEffectDoc(doc({ id: 'out', type: 'image', many: true }, 'outputs'))).not.toThrow();
  });
});

it('refuses a repeated page ID at the second page', () => {
  const page = { id: 'p', width: 100, height: 100 };
  expect(() => readEffectDoc({ ...current, pages: [page, { ...page, name: 'Copy' }] }))
    .toThrow(expect.objectContaining({ path: 'doc.pages[1].id' }));
});

it('refuses nonfinite geometry in a saved document', () => {
  for (const x of [NaN, Infinity, -Infinity]) {
    expect(() => readEffectDoc({ ...current, places: { a: { x, y: 80 } } }))
      .toThrow(expect.objectContaining({ path: 'doc.places.a.x' }));
    expect(() => readEffectDoc({ ...current, labels: { w: { at: 'mid', draggedFrom: { at: x } } } }))
      .toThrow(expect.objectContaining({ path: 'doc.labels.w.draggedFrom.at' }));
  }
});
