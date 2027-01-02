/** Pages are upright: the scene refuses a turned pose on page structure, and a load drops one. */
import { describe, expect, it, vi } from 'vitest';
import { createScene, loadScene } from '../scene/scene';
import { asNodeId, type RectPose } from '../scene/types';
import { PAGE_A as A, pagedScene } from './pagedFixture';
import { placedPagesOf } from './pageNodes';

const turns: Array<[string, Partial<RectPose>]> = [
  ['a rotation', { rotation: Math.PI / 2 }],
  ['a skew', { transform: [1, 0, 0.5, 1] }],
  ['a scale', { transform: [2, 0, 0, 1] }],
];

describe('page structure refuses a turned pose', () => {
  it.each(turns)('refuses %s on a page or the run through setPose, changing nothing', (_what, turn) => {
    const { scene, run } = pagedScene();
    for (const id of [A, run]) {
      const before = scene.get(id)!.pose;
      expect(() => scene.setPose(id, { ...before, ...turn })).toThrow(/upright/);
      expect(scene.get(id)!.pose).toEqual(before);
    }
    expect(placedPagesOf(scene)[0]).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
  });

  it('takes an upright pose with a zero rotation or an identity transform', () => {
    const { scene } = pagedScene();
    const pose = scene.get(A)!.pose;
    expect(() => scene.setPose(A, { ...pose, rotation: 0, transform: [1, 0, 0, 1] })).not.toThrow();
  });

  it('turns content on a page as before', () => {
    const { scene } = pagedScene();
    const r = asNodeId('r');
    scene.setPose(r, { ...scene.get(r)!.pose, rotation: 1 });
    expect(scene.get(r)!.pose.rotation).toBe(1);
  });

  it('refuses adding a turned page, and making a turned node a page or the run', () => {
    const scene = createScene<object, 'paper', RectPose>({ systemLayers: [{ id: 'paper' }] });
    const pose = { x: 0, y: 0, width: 10, height: 10, rotation: 1 };
    expect(() => scene.add({ id: asNodeId('p'), kind: 'group', layer: 'paper', pose, data: {}, page: {} })).toThrow(/upright/);
    expect(scene.get(asNodeId('p'))).toBeUndefined();
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'paper', pose, data: {} });
    expect(() => scene.setPage(asNodeId('g'), {})).toThrow(/upright/);
    expect(() => scene.setPageRun(asNodeId('g'), {})).toThrow(/upright/);
    expect(scene.get(asNodeId('g'))!.page).toBeUndefined();
  });
});

describe('a save with a turned page', () => {
  it('loads the page upright, warning', () => {
    const { scene } = pagedScene();
    const json = JSON.parse(JSON.stringify(scene.toJSON())) as ReturnType<typeof scene.toJSON>;
    const saved = json.nodes.find((n) => n.id === A)!;
    (saved.pose as RectPose).rotation = Math.PI / 2;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const loaded = loadScene<object, 'paper' | 'ink', RectPose>(json, {});
      expect(loaded.get(A)!.pose.rotation).toBeUndefined();
      expect(placedPagesOf(loaded)[0]).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"a" is page structure.*a rotation/));
    } finally {
      warn.mockRestore();
    }
  });
});

it('preserves coordinates and data when a saved pose has private box coordinates and an inherited rotation', () => {
  class SavedPose {
    #box = { x: 4, y: 5, width: 100, height: 50 };
    label = 'Cover';
    get x() { return this.#box.x; }
    get y() { return this.#box.y; }
    get width() { return this.#box.width; }
    get height() { return this.#box.height; }
    get rotation() { return 0.5; }
  }

  const { scene } = pagedScene();
  const json = scene.toJSON();
  const pose = new SavedPose();
  const nodes = json.nodes.map((node) => node.id === A ? { ...node, pose } : node);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const loaded = loadScene({ ...json, nodes }, {});
    expect(loaded.get(A)!.pose).toMatchObject({ x: 4, y: 5, width: 100, height: 50, label: 'Cover' });
    expect((loaded.get(A)!.pose as RectPose).rotation).toBeUndefined();
    expect(pose.rotation).toBe(0.5);
  } finally {
    warn.mockRestore();
  }
});
