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
    const point = { x, y: 80 };
    const route = { waypoints: [], ends: [{ x: 0, y: 0 }, point] };
    const fields = [
      [{ places: { a: point } }, 'places.a.x'],
      [{ routes: { w: [point] } }, 'routes.w[0].x'],
      [{ lookRoutes: { rack: { w: route } } }, 'lookRoutes.rack.w.ends[1].x'],
      [{ lookRoutes: { lanes: { w: { ...route, waypoints: [point] } } } }, 'lookRoutes.lanes.w.waypoints[0].x'],
      [{ clusterBoxes: { outer: { ...BOXES.outer, x } } }, 'clusterBoxes.outer.x'],
      [{ labels: { w: { at: { near: point } } } }, 'labels.w.at.near.x'],
      [{ labels: { w: { at: x } } }, 'labels.w.at'],
      [{ labels: { w: { at: 'mid', inset: x } } }, 'labels.w.inset'],
      [{ labels: { w: { at: 'mid', offset: x } } }, 'labels.w.offset'],
      [{ labels: { w: { at: 'mid', placed: { at: x, offset: 0 } } } }, 'labels.w.placed.at'],
      [{ labels: { w: { at: 'mid', draggedFrom: { at: 'mid', placed: { at: 0, offset: x } } } } }, 'labels.w.draggedFrom.placed.offset'],
    ] as const;
    for (const [patch, path] of fields) {
      expect(() => readEffectDoc({ ...current, ...patch })).toThrow(expect.objectContaining({ path: `doc.${path}` }));
    }
  }
});
