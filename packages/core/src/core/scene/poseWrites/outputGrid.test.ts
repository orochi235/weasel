/**
 * A scene's quantize rule keeps the document on its output grid on every
 * write, re-snaps when the grid changes inside that same undo entry, and
 * moves what is drawn without moving what is hit. Resize: `resize.quantize.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alignToGrid, snapToPitch, type OutputGrid } from '@weasel-js/geom';
import { createSetPoseOp } from 'core/ops/setPose';
import { buildSceneViewCommands } from 'canvas/sceneView/sceneViewRender';
import { createScene, loadScene } from '../scene';
import { asNodeId, type RectPose, type Scene } from '../types';
import type { QuantizeRule } from '../store/useSceneOptions';
import { OUTPUT_GRID_KEY, drawnPoseOf, quantizedPreview, quantizeSize } from './outputGrid';

type Data = { kind: 'box' | 'stroke' | 'free'; strokeWidth?: number };
type S = Scene<Data, 'main', RectPose>;

const GRID: OutputGrid = { pitch: 0.4, origin: { x: 0, y: 0 } };
const dots = (v: number, grid = GRID) => v / grid.pitch;
const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;

const RULE: QuantizeRule<Data, RectPose> = {
  stored({ data, pose }, grid, anchor) {
    if (data.kind === 'box') {
      return { pose: quantizeSize(pose, snapToPitch(pose.width, grid.pitch), snapToPitch(pose.height, grid.pitch), anchor) };
    }
    if (data.kind === 'stroke' && data.strokeWidth !== undefined) {
      return { data: { ...data, strokeWidth: snapToPitch(data.strokeWidth, grid.pitch) } };
    }
    return null;
  },
  drawn: ({ data, pose }, grid) => (data.kind === 'box' ? alignToGrid(pose, grid) : pose),
};

const BOX = asNodeId('box');
const STROKE = asNodeId('stroke');
const FREE = asNodeId('free');
const ODD: RectPose = { x: 1.13, y: 2.07, width: 10.1, height: 0.1 };

function makeScene(grid: OutputGrid | null = GRID): S {
  const scene = createScene<Data, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    quantize: RULE,
    ...(grid ? { doc: { [OUTPUT_GRID_KEY]: grid } } : {}),
  });
  scene.add({ id: BOX, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: ODD });
  scene.add({ id: STROKE, kind: 'mark', layer: 'main', data: { kind: 'stroke', strokeWidth: 0.5 }, pose: ODD });
  scene.add({ id: FREE, kind: 'mark', layer: 'main', data: { kind: 'free' }, pose: ODD });
  scene.history.clear();
  return scene;
}

afterEach(() => vi.restoreAllMocks());

describe('the quantize pass', () => {
  it('snaps an insert, and leaves a node the rule returns null for untouched', () => {
    const scene = makeScene();
    const box = scene.get(BOX)!.pose;
    expect(box).toMatchObject({ x: ODD.x, y: ODD.y });
    expect(dots(box.width)).toBeCloseTo(25, 9);
    expect(dots(box.height)).toBeCloseTo(1, 9);
    expect(scene.get(STROKE)!.data.strokeWidth).toBeCloseTo(0.4, 9);
    expect(scene.get(FREE)!.pose).toEqual(ODD);
  });

  it('snaps a setPose and an op batch, in the edit’s own undo entry', () => {
    const scene = makeScene();
    const before = scene.get(BOX)!.pose;
    scene.setPose(BOX, { ...before, width: 3.3 });
    expect(dots(scene.get(BOX)!.pose.width)).toBeCloseTo(8, 9);
    scene.applyBatch([createSetPoseOp({ id: BOX, from: scene.get(BOX)!.pose, to: { ...before, height: 2.1 } })], 'Size', {
      setPose: (id: string, pose: RectPose) => scene.setPose(asNodeId(id), pose),
    });
    expect(dots(scene.get(BOX)!.pose.height)).toBeCloseTo(5, 9);
    expect(scene.historyEntries()).toHaveLength(2);
    scene.undo();
    scene.undo();
    expect(scene.get(BOX)!.pose).toEqual(before);
  });

  it('snaps geometry written by a later pass ordered at Infinity', () => {
    const scene = makeScene();
    const before = scene.get(BOX)!.pose;
    scene.addEditPass(() => [createSetPoseOp({
      id: BOX, from: scene.get(BOX)!.pose, to: { ...before, width: 3.3 },
    })], { order: Infinity });

    scene.setPose(BOX, { ...before, height: 2.1 });

    expect(dots(scene.get(BOX)!.pose.width)).toBeCloseTo(8, 9);
    scene.undo();
    expect(scene.get(BOX)!.pose).toEqual(before);
  });

  it('preserves the saved pose under a locked parent with a generated id', () => {
    let generated = 0;
    const parent = asNodeId('node-1');
    const scene = createScene<Data, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      quantize: RULE,
      doc: { [OUTPUT_GRID_KEY]: GRID },
      generateId: () => asNodeId(`node-${++generated}`),
      initial: [
        { kind: 'group', layer: 'main', data: { kind: 'free' }, pose: ODD, locked: true },
        { id: BOX, kind: 'mark', layer: 'main', parent, data: { kind: 'box' }, pose: ODD },
      ],
    });

    expect(generated).toBe(1);
    expect(scene.isLocked(BOX)).toBe(true);
    expect(scene.get(BOX)!.pose).toEqual(ODD);
  });

  it('snaps a data edit: a stroke width', () => {
    const scene = makeScene();
    scene.update(STROKE, { data: { kind: 'stroke', strokeWidth: 1.7 } });
    expect(scene.get(STROKE)!.data.strokeWidth).toBeCloseTo(1.6, 9);
  });

  it('snaps a document it loads', () => {
    const scene = makeScene(null);
    const json = scene.toJSON();
    const loaded = makeScene();
    loaded.loadState({ ...json, doc: { [OUTPUT_GRID_KEY]: GRID } });
    expect(scene.get(BOX)!.pose).toEqual(ODD);
    expect(dots(loaded.get(BOX)!.pose.width)).toBeCloseTo(25, 9);
  });

  it('re-snaps every node when the grid changes, and one undo restores the grid and the values', () => {
    const scene = makeScene();
    const before = { box: scene.get(BOX)!.pose, stroke: scene.get(STROKE)!.data };
    const finer: OutputGrid = { pitch: 72 / 300, origin: { x: 0, y: 0 } };
    scene.doc.set(OUTPUT_GRID_KEY, finer);
    expect(whole(dots(scene.get(BOX)!.pose.width, finer))).toBe(true);
    expect(whole(dots(scene.get(STROKE)!.data.strokeWidth!, finer))).toBe(true);
    expect(scene.historyEntries()).toHaveLength(1);
    scene.undo();
    expect(scene.doc.get(OUTPUT_GRID_KEY)).toEqual(GRID);
    expect(scene.get(BOX)!.pose).toEqual(before.box);
    expect(scene.get(STROKE)!.data).toEqual(before.stroke);
  });

  it('leaves a locked node as it is stored, when the grid changes and after an unlocked() write', () => {
    const scene = makeScene();
    scene.setLocked(BOX, true);
    const held = scene.get(BOX)!.pose;
    const finer: OutputGrid = { pitch: 72 / 300, origin: { x: 0, y: 0 } };
    scene.doc.set(OUTPUT_GRID_KEY, finer);
    expect(scene.doc.get(OUTPUT_GRID_KEY)).toEqual(finer);
    expect(scene.get(BOX)!.pose).toEqual(held);
    expect(whole(dots(scene.get(STROKE)!.data.strokeWidth!, finer))).toBe(true);
    scene.unlocked(() => scene.setPose(BOX, { ...held, width: 3.3 }));
    expect(scene.get(BOX)!.pose.width).toBe(3.3);
  });

  it('leaves a node locked by its flag, an ancestor, or its layer as saved, through loadState and loadScene', () => {
    type L = 'main' | 'held';
    const plain = createScene<Data, L, RectPose>({ systemLayers: [{ id: 'main' }, { id: 'held' }] });
    const group = plain.add({ kind: 'group', layer: 'main', pose: ODD, data: { kind: 'free' } });
    const own = plain.add({ kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: ODD });
    const under = plain.add({ kind: 'mark', layer: 'main', parent: group, data: { kind: 'box' }, pose: { ...ODD, x: 0, y: 0 } });
    const onLayer = plain.add({ kind: 'mark', layer: 'held', data: { kind: 'box' }, pose: ODD });
    const loose = plain.add({ kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: ODD });
    plain.setLocked(own, true);
    plain.setLocked(group, true);
    plain.setLayerLocked('held', true);
    const json = { ...plain.toJSON(), doc: { [OUTPUT_GRID_KEY]: GRID } };
    const into = createScene<Data, L, RectPose>({ systemLayers: [{ id: 'main' }, { id: 'held' }], quantize: RULE });
    into.loadState(json);
    for (const scene of [loadScene<Data, L, RectPose>(json, { quantize: RULE }), into]) {
      for (const id of [own, under, onLayer]) expect(scene.get(id)!.pose).toEqual(plain.get(id)!.pose);
      expect(dots(scene.get(loose)!.pose.width)).toBeCloseTo(25, 9);
    }
  });

  it('reloads a locked node a grid change left off the new grid where it was saved', () => {
    const scene = makeScene();
    scene.setLocked(BOX, true);
    const held = scene.get(BOX)!.pose;
    scene.doc.set(OUTPUT_GRID_KEY, { pitch: 72 / 300, origin: { x: 0, y: 0 } });
    expect(loadScene<Data, 'main', RectPose>(scene.toJSON(), { quantize: RULE }).get(BOX)!.pose).toEqual(held);
  });

  it('stops when the grid is cleared, and changes no stored value', () => {
    const scene = makeScene();
    const box = scene.get(BOX)!.pose;
    scene.doc.set(OUTPUT_GRID_KEY, undefined);
    expect(scene.get(BOX)!.pose).toEqual(box);
    scene.setPose(BOX, ODD);
    expect(scene.get(BOX)!.pose).toEqual(ODD);
  });

  it('warns in development when `stored` is not idempotent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = createScene<Data, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      quantize: { stored: ({ pose }) => ({ pose: { ...pose, x: pose.x + 1 } }) },
      doc: { [OUTPUT_GRID_KEY]: GRID },
    });
    scene.add({ id: BOX, kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: ODD });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not idempotent'), expect.anything());
  });
});

describe('the drawn pose', () => {
  it('moves what is drawn, and not what is hit', () => {
    const scene = makeScene();
    const seen: RectPose[] = [];
    buildSceneViewCommands(scene, { x: 0, y: 0, scale: { x: 1, y: 1 } }, (node, pose) => {
      if (node.id === BOX) seen.push(pose);
      return [];
    });
    expect(seen).toHaveLength(1);
    expect(whole(dots(seen[0]!.x))).toBe(true);
    expect(whole(dots(seen[0]!.y))).toBe(true);
    expect(scene.get(BOX)!.pose).toMatchObject({ x: ODD.x, y: ODD.y });
  });
});

it('keeps the receiver of a drawn rule', () => {
  const scene = createScene<Data, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: GRID },
    quantize: {
      stored: RULE.stored!,
      drawn(node, grid) { return this.stored?.(node, grid)?.pose ?? node.pose; },
    },
  });
  expect(drawnPoseOf(scene)?.({ data: { kind: 'box' } }, ODD).width).toBeCloseTo(10);
});

it('clears optional data through a stored rule and restores it on undo', () => {
  const data = { kind: 'box' } as const;
  const quantize: QuantizeRule<Data | undefined, RectPose> = {
    stored: ({ pose }) => pose.width === 0 ? { data: undefined } : null,
  };
  const scene = createScene<Data | undefined, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: GRID },
    quantize,
  });
  const plain = createScene<Data | undefined, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    doc: { [OUTPUT_GRID_KEY]: GRID },
    initial: [{ id: BOX, kind: 'mark', layer: 'main', data, pose: { ...ODD, width: 0 } }],
  });
  const loaded = loadScene(plain.toJSON(), { quantize });
  expect(loaded.get(BOX)?.data).toBeUndefined();
  scene.add({ id: BOX, kind: 'mark', layer: 'main', data, pose: ODD });
  scene.setPose(BOX, { ...ODD, width: 0 });
  expect(scene.get(BOX)?.data).toBeUndefined();
  scene.undo();
  expect(scene.get(BOX)?.data).toEqual(data);
});

it('previews the committed pose of a node locked by its parent', () => {
  const scene = makeScene();
  const parent = scene.add({ kind: 'group', layer: 'main', pose: ODD, data: { kind: 'free' } });
  scene.move(BOX, parent);
  scene.setLocked(parent, true);
  const pose = { ...ODD, width: 3.3 };
  const preview = quantizedPreview(scene, BOX, pose);
  scene.unlocked(() => scene.setPose(BOX, pose));
  expect(preview).toEqual(scene.get(BOX)?.pose);
});
