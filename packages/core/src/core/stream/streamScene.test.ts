import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/posing/composePose';
import { asNodeId } from 'core/scene/types';
import { defaultPaintBounds } from 'canvas/nodeDraw/defaultDrawOne';
import { sceneSubtreeCull } from 'canvas/reach/sceneVisibility';
import { reachTreeBuildCount } from 'canvas/reach/reachTree';
import { streamScene, type SceneCell, type SceneSource } from './streamScene';

type Data = { fill: unknown };
const CELL = 100;
const PER_CELL = 25;
const DIMS = { width: 800, height: 600 };
const flush = () => new Promise<void>((r) => setImmediate(r));

/** An endless grid: every cell holds 25 rects, made on request. */
function endless(): SceneSource<Data, 'main', RectPose> & { loads: SceneCell[]; inFlight: number; most: number } {
  const src = {
    cellSize: CELL, loads: [] as SceneCell[], inFlight: 0, most: 0,
    load: async (cell: SceneCell, signal: AbortSignal): Promise<Awaited<ReturnType<SceneSource<Data, 'main', RectPose>['load']>>> => {
      src.loads.push(cell);
      src.inFlight++;
      src.most = Math.max(src.most, src.inFlight);
      await flush();
      src.inFlight--;
      if (signal.aborted) return [];
      return Array.from({ length: PER_CELL }, (_, i) => ({
        id: asNodeId(`c${cell.x}_${cell.y}_${i}`), kind: 'mark' as const, layer: 'main' as const,
        pose: { x: cell.box[0] + (i % 5) * 20, y: cell.box[1] + Math.floor(i / 5) * 20, width: 12, height: 12 },
        data: { fill: { paint: { kind: 'solid', color: 'red' } } },
      }));
    },
  };
  return src;
}

describe('a streamed scene', () => {
  it('pans across an endless world with no undo history, a bounded scene, and no index rebuild', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const source = endless();
    const stream = streamScene(scene, source, { maxConcurrent: 4, maxCells: 200 });
    const view = (i: number) => ({ x: i * 37, y: i * 11, scale: { x: 1, y: 1 } });
    // Let the first view load, and the visibility index build once over it.
    for (let k = 0; k < 40; k++) {
      stream.update(view(0), DIMS);
      await flush();
    }
    const cull = () => sceneSubtreeCull(scene, defaultPaintBounds as never, { x: 0, y: 0, ...DIMS })?.((() => view(0)) as never, new Set(['main']));
    expect(scene.nodes.size).toBeGreaterThanOrEqual(512);
    cull();
    const builds = reachTreeBuildCount();
    for (let i = 1; i < 400; i++) {
      stream.update(view(i), DIMS);
      await flush();
      cull();
      expect(scene.canUndo()).toBe(false);
      expect(source.most).toBeLessThanOrEqual(4);
    }
    // 400 frames past 14,000 world units: far more cells than it may hold.
    expect(source.loads.length).toBeGreaterThan(300);
    expect(stream.stats().cells).toBeLessThanOrEqual(200);
    expect(scene.nodes.size).toBeLessThanOrEqual(200 * PER_CELL);
    expect(scene.nodes.size).toBe(stream.stats().nodes);
    expect(reachTreeBuildCount()).toBe(builds);
    expect(scene.historyEntries()).toEqual([]);
    stream.dispose();
    expect(scene.nodes.size).toBe(0);
  });

  it('asks the source for single cells when the view wants more than maxCells', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const source = endless();
    const stream = streamScene(scene, source, { maxConcurrent: 100, maxCells: 16 });
    stream.update({ x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    await flush();
    expect(source.loads.length).toBeGreaterThan(16);
    for (const c of source.loads) expect([c.box[0], c.box[2] - c.box[0]]).toEqual([c.x * CELL, CELL]);
    stream.dispose();
  });

  it('keeps a node a recorded edit touched past its cell\'s drop, so undo finds it', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, endless(), { maxConcurrent: 4, maxCells: 4, margin: 0 });
    for (let k = 0; k < 20; k++) {
      stream.update({ x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
      await flush();
    }
    const id = asNodeId('c0_0_0');
    expect(scene.get(id)).toBeDefined();
    scene.setPose(id, { x: 3, y: 3, width: 12, height: 12 });
    expect(scene.canUndo()).toBe(true);
    // Far away, past the cell bound: cell 0/0 is dropped.
    for (let k = 0; k < 20; k++) {
      stream.update({ x: 50_000, y: 50_000, scale: { x: 1, y: 1 } }, DIMS);
      await flush();
    }
    expect(scene.get(asNodeId('c0_0_1'))).toBeUndefined();
    expect(() => scene.undo()).not.toThrow();
    expect(scene.get(id)?.pose).toEqual({ x: 0, y: 0, width: 12, height: 12 });
    stream.dispose();
  });

  it('keeps a node past its cell\'s drop after a recorded layer change or reorder, so undo finds it', async () => {
    const scene = createScene<Data, 'main' | 'top', RectPose>({ systemLayers: [{ id: 'main' }, { id: 'top' }] });
    const source = endless() as unknown as SceneSource<Data, 'main' | 'top', RectPose>;
    const stream = streamScene(scene, source, { maxConcurrent: 4, maxCells: 4, margin: 0 });
    const goTo = async (x: number) => {
      for (let k = 0; k < 20; k++) {
        stream.update({ x, y: x, scale: { x: 1, y: 1 } }, DIMS);
        await flush();
      }
    };
    await goTo(0);
    const layered = asNodeId('c0_0_0'), reordered = asNodeId('c0_0_1');
    scene.setLayer(layered, 'top');
    scene.reorder(reordered, 0);
    await goTo(50_000);
    expect(scene.get(asNodeId('c0_0_2'))).toBeUndefined();
    expect(scene.get(layered)?.layer).toBe('top');
    expect(scene.get(reordered)).toBeDefined();
    expect(() => scene.undo()).not.toThrow();
    expect(() => scene.undo()).not.toThrow();
    expect(scene.get(layered)?.layer).toBe('main');
    stream.dispose();
  });

  /** A source whose cell 0/0 answers `specs`, and every other cell nothing. */
  const oneCell = (specs: () => Awaited<ReturnType<SceneSource<Data, 'main', RectPose>['load']>>): SceneSource<Data, 'main', RectPose> => ({
    cellSize: CELL,
    load: async (cell) => (cell.x === 0 && cell.y === 0 ? specs() : []),
  });
  const box = { x: 0, y: 0, width: 12, height: 12 };
  const fill = { fill: { paint: { kind: 'solid', color: 'red' } } };
  const settle = async (stream: ReturnType<typeof streamScene>, x: number) => {
    for (let k = 0; k < 20; k++) {
      stream.update({ x, y: x, scale: { x: 1, y: 1 } }, DIMS);
      await flush();
    }
  };

  it('keeps a streamed group past its cell\'s drop when an edited node sits under it', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, oneCell(() => [
      { id: asNodeId('p'), kind: 'group', layer: 'main', pose: box, data: fill },
      { id: asNodeId('c'), kind: 'mark', layer: 'main', parent: asNodeId('p'), pose: box, data: fill },
      { id: asNodeId('d'), kind: 'mark', layer: 'main', pose: box, data: fill },
    ]), { maxCells: 1, margin: 0 });
    await settle(stream, 0);
    scene.setPose(asNodeId('c'), { ...box, x: 5 });
    const added = scene.add({ id: asNodeId('u'), kind: 'mark', layer: 'main', pose: box, data: fill, dependsOn: [asNodeId('d')] });
    await settle(stream, 50_000);
    expect(scene.get(asNodeId('c'))?.pose).toEqual({ ...box, x: 5 });
    expect(scene.get(asNodeId('p'))).toBeDefined();
    expect(scene.get(asNodeId('d'))).toBeDefined();
    expect(scene.get(added)).toBeDefined();
    expect(stream.stats().nodes).toBe(0);
    scene.undo();
    scene.undo();
    expect(scene.get(asNodeId('c'))?.pose).toEqual(box);
    stream.dispose();
  });

  it('keeps the group an edited node was removed from, so undoing the removal finds it', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, oneCell(() => [
      { id: asNodeId('p'), kind: 'group', layer: 'main', pose: box, data: fill },
      { id: asNodeId('c'), kind: 'mark', layer: 'main', parent: asNodeId('p'), pose: box, data: fill },
    ]), { maxCells: 1, margin: 0 });
    await settle(stream, 0);
    scene.remove(asNodeId('c'));
    await settle(stream, 50_000);
    expect(() => scene.undo()).not.toThrow();
    expect(scene.get(asNodeId('c'))?.parent).toBe(asNodeId('p'));
    stream.dispose();
  });

  it('takes back what a cell added before its load threw', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const errors: unknown[] = [];
    const twice = { id: asNodeId('x'), kind: 'mark' as const, layer: 'main' as const, pose: box, data: fill };
    const stream = streamScene(scene, oneCell(() => [twice, twice]), { maxCells: 1, margin: 0, onError: (_c, e) => errors.push(e) });
    await settle(stream, 0);
    expect(errors.length).toBeGreaterThan(0);
    expect(scene.get(asNodeId('x'))).toBeUndefined();
    expect(scene.canUndo()).toBe(false);
    stream.dispose();
  });

  it('adds a whole cell on the retry after an add partway through it threw, and owns every node', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = { id: asNodeId('a'), kind: 'mark' as const, layer: 'main' as const, pose: box, data: fill };
    const orphan = { id: asNodeId('o'), kind: 'mark' as const, layer: 'main' as const, parent: asNodeId('missing'), pose: box, data: fill };
    let loads = 0;
    const errors: unknown[] = [];
    const stream = streamScene(scene, oneCell(() => (++loads === 1 ? [a, orphan] : [a])), { maxCells: 1, margin: 0, onError: (_c, e) => errors.push(e) });
    await settle(stream, 0);
    expect(errors.length).toBe(1);
    expect(loads).toBeGreaterThan(1);
    expect(scene.get(asNodeId('a'))).toBeDefined();
    expect(stream.stats().nodes).toBe(1);
    stream.dispose();
    expect(scene.get(asNodeId('a'))).toBeUndefined();
  });

  it('streams in and drops a cell on a locked layer', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, oneCell(() => [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: box, data: fill }]), { maxCells: 1, margin: 0 });
    scene.setLayerLocked('main', true);
    await settle(stream, 0);
    expect(scene.get(asNodeId('a'))).toBeDefined();
    await settle(stream, 50_000);
    expect(scene.get(asNodeId('a'))).toBeUndefined();
    expect(stream.stats().nodes).toBe(0);
    stream.dispose();
  });

  it('keeps a node a held cell\'s node sits under, and drops it with that cell', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, {
      cellSize: CELL,
      load: async (cell) => {
        if (cell.y !== 0) return [];
        if (cell.x === 0) return [{ id: asNodeId('p'), kind: 'group', layer: 'main', pose: box, data: fill }];
        if (cell.x === 1) return [{ id: asNodeId('c'), kind: 'mark', layer: 'main', parent: asNodeId('p'), pose: box, data: fill }];
        return [];
      },
    }, { maxCells: 1, margin: 0 });
    const at = async (x: number, width: number) => {
      for (let k = 0; k < 20; k++) {
        stream.update({ x, y: 0, scale: { x: 1, y: 1 } }, { width, height: 50 });
        await flush();
      }
    };
    await at(0, 150);
    expect(scene.get(asNodeId('c'))?.parent).toBe(asNodeId('p'));
    await at(110, 50);
    expect(scene.get(asNodeId('c'))).toBeDefined();
    expect(scene.get(asNodeId('p'))).toBeDefined();
    expect(stream.stats().nodes).toBe(2);
    await at(50_000, 50);
    expect(scene.nodes.size).toBe(0);
    expect(stream.stats().nodes).toBe(0);
    stream.dispose();
  });

  it('loads afresh a cell wanted again while its aborted load settles', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const gates: (() => void)[] = [];
    const stream = streamScene(scene, {
      cellSize: CELL,
      load: async (cell, signal) => {
        if (cell.x !== 0 || cell.y !== 0) return [];
        await new Promise<void>((r) => gates.push(r));
        return signal.aborted ? [] : [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: box, data: fill }];
      },
    }, { maxCells: 1, margin: 0, lead: 0 });
    const small = { width: 50, height: 50 };
    stream.update({ x: 0, y: 0, scale: { x: 1, y: 1 } }, small);
    stream.update({ x: 50_000, y: 50_000, scale: { x: 1, y: 1 } }, small);
    stream.update({ x: 0, y: 0, scale: { x: 1, y: 1 } }, small);
    gates.shift()!();
    for (let k = 0; k < 5; k++) await flush();
    gates.shift()?.();
    for (let k = 0; k < 5; k++) await flush();
    expect(scene.get(asNodeId('a'))).toBeDefined();
    stream.dispose();
  });

  it('tells its subscribers once the cell that just landed is counted, an empty cell too', async () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const stream = streamScene(scene, {
      cellSize: CELL,
      load: async (cell) => (cell.x === 0 ? [] : [{ id: asNodeId(`m${cell.x}`), kind: 'mark', layer: 'main', pose: box, data: fill }]),
    }, { margin: 0, lead: 0 });
    const heard: { cells: number; nodes: number }[] = [];
    const off = stream.subscribe(() => heard.push({ cells: stream.stats().cells, nodes: scene.nodes.size }));
    const small = { width: 50, height: 50 };
    stream.update({ x: 0, y: 0, scale: { x: 1, y: 1 } }, small);
    for (let k = 0; k < 5; k++) await flush();
    expect(heard.at(-1)).toEqual({ cells: 1, nodes: 0 });
    stream.update({ x: 100, y: 0, scale: { x: 1, y: 1 } }, small);
    for (let k = 0; k < 5; k++) await flush();
    expect(heard.at(-1)).toEqual({ cells: 2, nodes: 1 });
    stream.dispose();
    expect(heard.at(-1)).toEqual({ cells: 0, nodes: 0 });
    off();
  });
});
