import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import {
  SceneCanvas, WeaselProvider, asNodeId, createScene, defaultCommitAdapter, worldPoseOf, type InsertDep,
  type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { createEnteredGroup } from '@weasel-js/core/engine';
import { useInsertDepSource } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import type { StoatData, StoatLayer } from '../18-picking/model';
import { BoxInsert } from './BoxInsert';
import { stoatPreset } from './preset';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); localStorage.clear(); });

const GROUP = asNodeId('group');
const FEATURES = [presets.draw, stoatPreset];

/** A canvas with the box tool active over a scene holding one group, turned by `rotation`. */
function setup(rotation = 0) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }] });
  scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 100, y: 20, width: 150, height: 150, rotation }, data: { role: 'group' } });
  const entered = createEnteredGroup(scene);
  const { container } = render(
    <SceneCanvas scene={scene} features={FEATURES} width={300} height={200} enteredGroup={entered} defaultActiveTool="box" />,
  );
  const canvas = container.querySelector('canvas')!;
  const fire = (type: string, x: number, y: number) => act(() => {
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
  });
  /** Draws from (120, 40) to (180, 90), running `during` just before the release. */
  const draw = (during = () => {}) => {
    fire('pointerdown', 120, 40);
    fire('pointermove', 150, 60);
    fire('pointermove', 180, 90);
    act(during);
    fire('pointerup', 180, 90);
  };
  const boxes = () => scene.renderOrderNodes().filter((n) => n.data.role === 'box');
  return { scene, entered, draw, boxes };
}

const worldCenter = (scene: ReturnType<typeof setup>['scene'], id: ReturnType<typeof asNodeId>) => {
  const { x, y, width, height } = worldPoseOf(scene, id, 'document') as RectPose;
  return { x: x + width / 2, y: y + height / 2 };
};

it.each([0, Math.PI / 2])('puts a box drawn inside an entered group turned %d in that group, where it was drawn', (rotation) => {
  const { scene, entered, draw, boxes } = setup(rotation);
  act(() => entered.enter(GROUP));
  draw();
  const [box] = boxes();
  expect(box.parent).toBe(GROUP);
  const drawn = worldCenter(scene, box.id);
  expect(drawn.x).toBeCloseTo(150);
  expect(drawn.y).toBeCloseTo(65);
  // Moving the group carries the box.
  act(() => scene.setPose(GROUP, { ...scene.get(GROUP)!.pose, y: 60 }));
  expect(worldCenter(scene, box.id).y).toBeCloseTo(105);
  // One undo takes the move back, and the next takes the box and its label.
  act(() => { scene.undo(); });
  act(() => { scene.undo(); });
  expect(scene.childrenOf(GROUP)).toEqual([]);
});

it('puts a box drawn with no group entered on the boxes layer, at the top of the tree', () => {
  const { draw, boxes } = setup();
  draw();
  expect(boxes()).toMatchObject([{ parent: null, layer: 'boxes', pose: { x: 120, y: 40, width: 60, height: 50 } }]);
});

it.each(['before', 'during'])('draws nothing when the boxes layer is locked %s the drag', (when) => {
  const { scene, draw, boxes } = setup();
  const lock = () => scene.setLayerLocked('boxes', true);
  if (when === 'before') act(lock);
  draw(when === 'during' ? lock : undefined);
  expect(boxes()).toEqual([]);
  expect(scene.historyEntries().map((entry) => entry.label)).not.toContain('Draw box');
});

/** The `insert` dep of a canvas over `scene`: the kit's, covered by Stoat's. */
function insertOf(scene: ReturnType<typeof setup>['scene']): InsertDep {
  const erased = scene as unknown as PresetComponentProps['scene'];
  let insert: InsertDep | undefined;
  function Kit() {
    useInsertDepSource(erased, { applyOps: (ops, label) => { erased.applyBatch(ops, label ?? 'Insert', defaultCommitAdapter(erased)); } });
    useDepSource('insertInto', () => ({ get: () => null }));
    return null;
  }
  function Read() {
    const deps = useDepRegistry();
    insert = { commit: (...args) => deps.get('insert')!.commit(...args) };
    return null;
  }
  render(
    <WeaselProvider>
      <Kit />
      <BoxInsert {...({ scene: erased } as PresetComponentProps)} />
      <Read />
    </WeaselProvider>,
  );
  return insert!;
}

const BOX = { x: 10, y: 10, width: 40, height: 30 };

it('labels, paints, and outlines a box as the insert says, and keeps the minimum it was drawn to', () => {
  const { scene } = setup();
  const insert = insertOf(scene);
  const id = insert.commit(BOX, {
    kind: 'box', label: 'Review', minSize: { width: 100, height: 60 },
    style: { fill: { color: '#112233' }, stroke: { color: '#445566' }, strokeWidth: 6 },
  })!;
  expect(scene.get(id)!.data).toEqual({
    role: 'box', fill: { paint: { color: '#112233' } }, stroke: { paint: { color: '#445566' }, width: 6 },
    minSize: { width: 100, height: 60 },
  });
  expect(scene.get(asNodeId(`${id}-label`))!.data).toEqual({ role: 'label', text: 'Review' });
});

it("falls back to 'Drawn', the preferences' colors, a 2-unit outline, and no minimum, and paints none of a None", () => {
  const { scene } = setup();
  const insert = insertOf(scene);
  const plain = insert.commit(BOX, { kind: 'box' })!;
  expect(scene.get(plain)!.data).toEqual({
    role: 'box', fill: { paint: { color: '#fcbba1' } }, stroke: { paint: { color: '#de2d26' }, width: 2 },
  });
  expect(scene.get(asNodeId(`${plain}-label`))!.data).toEqual({ role: 'label', text: 'Drawn' });
  const none = insert.commit(BOX, { kind: 'box', style: { fill: null, stroke: null } })!;
  expect(scene.get(none)!.data).toEqual({ role: 'box', fill: {}, stroke: { width: 2 } });
});
