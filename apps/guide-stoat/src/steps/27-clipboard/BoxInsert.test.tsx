import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import {
  SceneCanvas, WeaselProvider, asNodeId, createScene, defaultCommitAdapter, minSizeOf, worldPoseOf, type InsertDep,
  type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { createEnteredGroup } from '@weasel-js/core/engine';
import { useInsertDepSource } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { BoxInsert } from './BoxInsert';
import { STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { stoatPreset } from './preset';
import { STENCILS, insertStencil, stencilBoundsAt } from './stencils';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const GROUP = asNodeId('group');
const FEATURES = [presets.draw, stoatPreset];

/** A canvas with the box tool active over a scene holding one group, turned by `rotation`. */
function setup(rotation = 0) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }] });
  scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 100, y: 20, width: 150, height: 150, rotation }, data: { role: 'group' } });
  const entered = createEnteredGroup(scene);
  let insert: InsertDep | undefined;
  const Grab = () => {
    const deps = useDepRegistry();
    insert = { commit: (...args) => deps.get('insert')!.commit(...args) };
    return null;
  };
  const { container } = render(
    <SceneCanvas scene={scene} features={FEATURES} width={300} height={200} enteredGroup={entered} defaultActiveTool="box">
      <Grab />
    </SceneCanvas>,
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
  const boxes = () => scene.renderOrderNodes().filter((n) => n.data?.role === 'box');
  return { scene, entered, draw, boxes, insert: () => insert! };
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

it('draws nothing inside an entered group whose layer is locked', () => {
  const { scene, entered, draw, boxes } = setup();
  act(() => entered.enter(GROUP));
  act(() => scene.setLayerLocked('boxes', true));
  draw();
  expect(boxes()).toEqual([]);
  expect(scene.historyEntries().map((entry) => entry.label)).not.toContain('Draw box');
});

it('puts a stencil carried in while a group is entered into that group, even let go outside its bounds', () => {
  const { entered, boxes, insert } = setup();
  act(() => entered.enter(GROUP));
  act(() => { insertStencil(insert(), undefined, STENCILS[0], stencilBoundsAt({ x: 40, y: 180 })); });
  const [box] = boxes();
  expect(box.parent).toBe(GROUP);
});

/** The `insert` dep over Stoat's first document, with no canvas: the kit's, covered by Stoat's. */
function firstDocumentInsert() {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const erased = scene as unknown as PresetComponentProps['scene'];
  let insert: InsertDep | undefined;
  function Kit() {
    useInsertDepSource(erased, { applyOps: (ops, label) => { erased.applyBatch(ops, label ?? 'Insert', defaultCommitAdapter(erased)); } });
    useDepSource('insertInto', () => ({ get: () => null }));
    return null;
  }
  function Read() {
    const deps = useDepRegistry();
    insert = { commit: (...args) => deps.get('insert')!.commit(...args), layer: (at) => deps.get('insert')!.layer!(at) };
    return null;
  }
  render(
    <WeaselProvider>
      <Kit />
      <BoxInsert {...({ scene: erased } as PresetComponentProps)} />
      <Read />
    </WeaselProvider>,
  );
  return { scene, insert: insert! };
}

const IMAGE = { kind: 'image', src: 'data:,' } as const;
/** Below both pages, on the pasteboard. */
const PASTEBOARD = { x: 100, y: 600, width: 40, height: 30 };
/** On the first page, clear of every box. */
const ON_PAGE = { x: 40, y: 140, width: 38, height: 38 };

it('puts an image dropped off every page on the boxes layer with the backdrop unlocked, as one undo entry', () => {
  const { scene, insert } = firstDocumentInsert();
  scene.setLayerLocked('backdrop', false);
  const before = scene.historyEntries().length;
  const id = insert.commit(PASTEBOARD, IMAGE) as NodeId;
  expect(scene.get(id)).toMatchObject({ parent: null, layer: 'boxes' });
  expect(scene.historyEntries()).toHaveLength(before + 1);
  scene.undo();
  expect(scene.get(id)).toBeUndefined();
});

it.each([['an image', IMAGE], ['a box', { kind: 'box' }]] as const)('inserts nothing for %s while the boxes layer is locked', (_, extras) => {
  const { scene, insert } = firstDocumentInsert();
  scene.setLayerLocked('backdrop', false);
  scene.setLayerLocked('boxes', true);
  const count = scene.nodes.size;
  expect(insert.commit(PASTEBOARD, extras)).toBeNull();
  expect(insert.commit(ON_PAGE, extras)).toBeNull();
  expect(scene.nodes.size).toBe(count);
});

it('answers the layer an insert at a point would land on', () => {
  const { scene, insert } = firstDocumentInsert();
  scene.setLayerLocked('backdrop', false);
  expect(insert.layer!({ x: 120, y: 620 })).toBe('boxes');
  expect(insert.layer!({ x: 60, y: 160 })).toBe('boxes');
});

it("paints none of a color the style sets to None, and the preference's where the style leaves it out", () => {
  const { scene, insert } = firstDocumentInsert();
  const none = insert.commit(ON_PAGE, { kind: 'box', style: { fill: null, stroke: null } }) as NodeId;
  expect(scene.get(none)!.data).toMatchObject({ fill: {}, stroke: { width: 2 } });
  expect(scene.get(none)!.data).not.toHaveProperty('fill.paint');
  expect(scene.get(none)!.data).not.toHaveProperty('stroke.paint');
  const preferred = insert.commit(ON_PAGE, { kind: 'box' }) as NodeId;
  expect(scene.get(preferred)!.data).toMatchObject({
    fill: { paint: { color: expect.any(String) } }, stroke: { paint: { color: expect.any(String) } },
  });
});

it('keeps the minimum size a box was drawn to, which a resize reads, and none when it was drawn to none', () => {
  const { scene, insert } = firstDocumentInsert();
  const held = insert.commit(ON_PAGE, { kind: 'box', minSize: { width: 100, height: 70 } }) as NodeId;
  expect(minSizeOf(scene.get(held)!.data)).toEqual({ width: 100, height: 70 });
  const free = insert.commit(ON_PAGE, { kind: 'box' }) as NodeId;
  expect(scene.get(free)!.data).not.toHaveProperty('minSize');
});

