import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { asNodeId } from 'core/scene/types';
import { streamScene, type SceneSource } from './streamScene';

const pose = { x: 0, y: 0, width: 12, height: 12 };
const parent = asNodeId('parent');
const child = asNodeId('child');
const group = { id: parent, kind: 'group', layer: 'main', pose, data: 0 } as const;
const mark = { id: child, kind: 'mark', layer: 'main', pose, data: 0 } as const;
type Source = SceneSource<number, 'main', RectPose>;
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(load: Source['load'], options: Parameters<typeof streamScene>[2] = {}) {
  const scene = createScene<number, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const stream = streamScene(scene, { cellSize: 100, load }, { maxCells: 1, margin: 0, lead: 0, ...options });
  const at = async (x: number, width = 50, scale = 1) => {
    stream.update({ x, y: 0, scale: { x: scale, y: scale } }, { width, height: 50 });
    await flush();
  };
  return { scene, stream, at };
}

describe('stream ownership', () => {
  it('rejects a cell with a missing stable id before adding any nodes', async () => {
    const errors: unknown[] = [];
    const { scene, at, stream } = setup(async () => [group, { ...mark, id: undefined } as unknown as typeof mark], {
      onError: (_cell, error) => errors.push(error),
    });
    await at(0);
    expect(scene.nodes.size).toBe(0);
    expect(errors).toEqual([expect.objectContaining({ message: expect.stringMatching(/cell.*0.*0.*id/i) })]);
    stream.dispose();
  });

  it.each(['move', 'add'] as const)('keeps the recorded destination group for redo after %s', async (edit) => {
    const { scene, at, stream } = setup(async (cell) => cell.x === 0 ? [group, ...(edit === 'move' ? [mark] : [])] : []);
    await at(0);
    if (edit === 'move') scene.move(child, parent);
    else scene.add({ ...mark, parent });
    scene.undo();
    await at(1_000);
    scene.redo();
    expect(scene.get(child)?.parent).toBe(parent);
    stream.dispose();
  });

  it('evicts a node after a rejected edit', async () => {
    const { scene, at, stream } = setup(async (cell) => cell.x === 0 ? [mark] : []);
    await at(0);
    const stop = scene.addEditPass(() => { throw new Error('invalid edit'); });
    expect(() => scene.setPose(child, { ...pose, x: 1 })).toThrow('invalid edit');
    stop();
    await at(1_000);
    expect(scene.get(child)).toBeUndefined();
    stream.dispose();
  });

  it('adopts nodes for a journal edit before scene subscribers run', async () => {
    const { scene, at, stream } = setup(async (cell) => cell.x === 0 ? [group] : []);
    await at(0);
    const journal = scene.history.beginJournal({ label: 'Insert' });
    const counts: number[] = [];
    const off = scene.subscribe(() => {
      if (scene.get(child)) counts.push(stream.stats().nodes);
    });
    scene.add({ ...mark, parent });
    off();
    expect(counts).toEqual([0]);
    journal.undo();
    await at(1_000);
    journal.redo();
    expect(scene.get(child)?.parent).toBe(parent);
    journal.commit();
    stream.dispose();
  });

  it('reports adoption while the view stays still', async () => {
    const { scene, at, stream } = setup(async (cell) => cell.x === 0 ? [mark] : []);
    await at(0);
    const counts: number[] = [];
    const stop = stream.subscribe(() => counts.push(stream.stats().nodes));
    scene.update(child, { data: 1 });
    expect(counts).toEqual([0]);
    stop();
    stream.dispose();
  });

  it('registers ownership before scene subscribers edit new nodes', async () => {
    const { scene, at, stream } = setup(async (cell) => cell.x === 0 ? [mark] : []);
    const off = scene.subscribe(() => {
      if (scene.get(child)?.data === 0) scene.update(child, { data: 1 });
    });
    await at(0);
    off();
    await at(1_000);
    expect(scene.get(child)?.data).toBe(1);
    scene.undo();
    expect(scene.get(child)?.data).toBe(0);
    stream.dispose();
  });

  it('reclaims a transferred group when its source cell reloads', async () => {
    const { scene, at, stream } = setup(async (cell) => {
      if (cell.x === 0) return [group];
      if (cell.x === 1) return [{ ...mark, parent }];
      return [];
    });
    await at(0, 150);
    await at(110);
    await at(0, 150);
    await at(0);
    expect(scene.get(child)).toBeUndefined();
    expect(scene.get(parent)).toBeDefined();
    await at(1_000);
    expect(scene.get(parent)).toBeUndefined();
    stream.dispose();
  });

  it('caps wide views around their center and prioritizes the next view', async () => {
    const loads: number[][] = [];
    const opts = { maxConcurrent: 20, maxCells: 1, maxWantedCells: 4 };
    const { at, stream } = setup(async (cell) => { loads.push([cell.x, cell.y]); return []; }, opts);
    await at(0, 400, 0.1);
    expect(loads).toHaveLength(4);
    expect(loads).toEqual(expect.arrayContaining([[19, 2], [20, 2], [19, 1], [20, 1]]));
    expect(stream.stats()).toMatchObject({ cells: 4, capped: true });
    loads.length = 0;
    await at(0);
    expect(loads).toEqual([[0, 0]]);
    expect(stream.stats()).toMatchObject({ cells: 1, capped: false });
    stream.dispose();
  });
  it('loads children listed before their parents and preserves sibling order', async () => {
    const nested = asNodeId('nested');
    const first = asNodeId('first');
    const { scene, at, stream } = setup(async () => [
      { ...mark, parent: nested },
      { ...mark, id: first, parent },
      { ...group, id: nested, parent },
      group,
    ]);
    await at(0);
    expect(scene.get(child)?.parent).toBe(nested);
    expect(scene.childrenOf(parent)).toEqual([first, nested]);
    stream.dispose();
  });

  it('loads a child whose parent lands in a later cell without a view update', async () => {
    let land!: () => void;
    const gate = new Promise<void>((resolve) => { land = resolve; });
    const { scene, at, stream } = setup(async (cell) => {
      if (cell.x !== 0) return [{ ...mark, parent }];
      await gate;
      return [group];
    });
    await at(0, 150);
    expect(scene.get(child)).toBeUndefined();
    land();
    await flush();
    expect(scene.get(child)?.parent).toBe(parent);
    stream.dispose();
  });


  it('resolves cross-cell nesting even when each cell needs the other and loads run one at a time', async () => {
    const otherParent = asNodeId('other-parent');
    const otherChild = asNodeId('other-child');
    const errors: unknown[] = [];
    const { scene, at, stream } = setup(async (cell) => cell.x === 0
      ? [group, { ...mark, parent: otherParent }]
      : [{ ...group, id: otherParent }, { ...mark, id: otherChild, parent }],
    { maxConcurrent: 1, onError: (_cell, error) => errors.push(error) });
    await at(0, 150);
    expect(errors).toEqual([]);
    expect(scene.get(child)?.parent).toBe(otherParent);
    expect(scene.get(otherChild)?.parent).toBe(parent);
    expect(stream.stats().nodes).toBe(4);
    stream.dispose();
    expect(scene.nodes.size).toBe(0);
  });
});
