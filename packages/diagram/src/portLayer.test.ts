import { describe, it, expect } from 'vitest';
import { createScene, type Scene } from '@weasel-js/core';
import { createPortLayer, sceneParticipants, type ParticipantScene } from './portLayer';
import {
  PORT_AFFORDANCE_KIND, PORT_LAYER_ID, createPortAffordance, portScratchOf,
} from './portAffordance';

/** A view at scale 1, for an affordance asked directly. */
const AT_ONE = { x: 0, y: 0, scale: { x: 1, y: 1 } };

interface Data { diagram?: unknown }
interface Rect { x: number; y: number; width: number; height: number }

function sceneWith(): Scene<Data, 'main', Rect> {
  const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  scene.add({
    id: 'a' as never, kind: 'mark', layer: 'main',
    pose: { x: 0, y: 0, width: 100, height: 40 }, data: { diagram: {} },
  });
  return scene;
}

describe('sceneParticipants', () => {
  it('reports a participant at the pose it is painted at, not the one stored', () => {
    const scene = sceneWith();
    const node = scene.get('a' as never)!;
    scene.overrides.set('a' as never, { pose: { x: 500, y: 0, width: 100, height: 40 } });
    const [first] = [...sceneParticipants(scene)()];
    expect(first!.node.id).toBe(node.id);
    expect(first!.pose.x).toBe(500);
  });
});

describe('sceneParticipants on a stand-in', () => {
  it('iterates a scene with only the members it requires, its stored poses as world poses', () => {
    const node = { id: 'a', kind: 'mark' as const, data: {}, pose: { x: 10, y: 20, width: 30, height: 40 } };
    const standIn: ParticipantScene<Rect> = {
      renderOrderNodes: () => [node],
      overrides: { read: () => undefined },
      get: (id) => (id === 'a' ? node : undefined),
      childrenOf: () => [],
    };
    expect([...sceneParticipants(standIn)()].map((p) => p.pose)).toEqual([node.pose]);
  });
});

describe('createPortLayer', () => {
  it('hit-tests a port where a scrolled container paints its child', () => {
    const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: 'g' as never, kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 300, height: 300 }, data: {} });
    scene.add({ id: 'a' as never, kind: 'mark', layer: 'main', parent: 'g' as never, pose: { x: 0, y: 100, width: 100, height: 40 }, data: { diagram: {} } });
    const source = sceneParticipants(scene);
    const layer = createPortLayer(source);
    const state = {
      selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
      modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    };
    const hitAt = (y: number) => layer.hitTest!(100, y, state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 400 });
    expect(hitAt(120)).not.toBeNull();
    scene.scroll.set('g' as never, { x: 0, y: 50 });
    const painted = [...source()].find((p) => p.node.id === 'a')!.pose;
    expect(painted.y).not.toBe(100);
    expect(hitAt(painted.y + 20)).not.toBeNull();
    expect(hitAt(120)).toBeNull();
  });


  it('hit-tests a port and reports it under the layer id the binding names', () => {
    const layer = createPortLayer(sceneParticipants(sceneWith()));
    expect(layer.id).toBe(PORT_LAYER_ID);
    expect(PORT_AFFORDANCE_KIND).toBe(`layer:${PORT_LAYER_ID}`);
    // The layer unwraps a `CanvasHelpers` envelope or takes a bare state; it
    // returns null for no state at all, so a test must hand it one.
    const state = {
      selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
      modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    };
    const hit = layer.hitTest!(
      100, 20, state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 200 },
    );
    expect(hit).toMatchObject({ strength: 'exclusive' });
    expect(portScratchOf({ payload: hit!.initialScratch })).toMatchObject({
      nodeId: 'a', portId: 'e',
    });
  });

  it('reports nothing where there is no port', () => {
    const layer = createPortLayer(sceneParticipants(sceneWith()));
    const state = {
      selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
      modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    };
    expect(layer.hitTest!(
      50, 20, state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 200 },
    )).toBeNull();
  });

  it('repaints when its fill says it may answer differently', () => {
    let notify = (): void => {};
    const layer = createPortLayer(sceneParticipants(sceneWith()), {
      fill: () => ({ paint: { color: '#000' } }),
      fillChanged: (fn) => { notify = fn; return () => {}; },
    });
    let repaints = 0;
    layer.subscribe!(() => { repaints += 1; });
    notify();
    expect(repaints).toBe(1);
  });
});

describe('createPortLayer and the scene\'s gates', () => {
  const state = {
    selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
    modifiers: { alt: false, shift: false, meta: false, ctrl: false },
  };
  /** `a`'s east port, at (100, 20). */
  const hitEast = (scene: Scene<Data, 'main', Rect>) => createPortLayer(sceneParticipants(scene)).hitTest!(
    100, 20, state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 200, height: 200 },
  );
  const regionsOf = (scene: Scene<Data, 'main', Rect>) =>
    createPortAffordance(sceneParticipants(scene)).regions(state as never, AT_ONE);

  it('draws and hits no port on a node hidden on its own', () => {
    const scene = sceneWith();
    scene.setHidden('a' as never, true);
    expect(regionsOf(scene)).toEqual([]);
    expect(hitEast(scene)).toBeNull();
  });

  it('draws and hits no port on a node whose layer is hidden', () => {
    const scene = sceneWith();
    scene.setLayerVisible('main', false);
    expect(regionsOf(scene)).toEqual([]);
    expect(hitEast(scene)).toBeNull();
  });

  it('draws and hits no port on a node inside a hidden container', () => {
    const scene = sceneWith();
    scene.add({
      id: 'g' as never, kind: 'group', layer: 'main',
      pose: { x: 0, y: 0, width: 100, height: 40 }, data: {},
    });
    scene.move('a' as never, 'g' as never);
    scene.setHidden('g' as never, true);
    expect(hitEast(scene)).toBeNull();
  });

  it('offers ports on a consuming group and hides its direct and nested operands', () => {
    const scene = sceneWith();
    const group = scene.add({
      id: 'boolean' as never, kind: 'mark', layer: 'main', consumesChildren: true,
      pose: { x: 0, y: 50, width: 100, height: 40 }, data: { diagram: {} },
    });
    const nested = scene.add({
      id: 'nested' as never, kind: 'group', layer: 'main', parent: group,
      pose: { x: 0, y: 100, width: 100, height: 40 }, data: { diagram: {} },
    });
    scene.move('a' as never, group);
    scene.add({
      id: 'b' as never, kind: 'mark', layer: 'main', parent: nested,
      pose: { x: 0, y: 150, width: 100, height: 40 }, data: { diagram: {} },
    });

    expect(regionsOf(scene)).toHaveLength(4);
    expect(hitEast(scene)).toBeNull();
    const participants = [...sceneParticipants(scene)()];
    expect(participants.filter((p) => p.hidden).map((p) => p.node.id).sort()).toEqual(['a', 'b', 'nested']);
    expect(participants.find((p) => p.node.id === group)?.hidden).toBeUndefined();
  });

  it('draws and hits no port on a locked node, as it puts no other chrome on one', () => {
    const scene = sceneWith();
    scene.setLocked('a' as never, true);
    expect(regionsOf(scene)).toEqual([]);
    expect(hitEast(scene)).toBeNull();
  });

  it('draws and hits no port on a node on a locked layer', () => {
    const scene = sceneWith();
    scene.setLayerLocked('main', true);
    expect(regionsOf(scene)).toEqual([]);
    expect(hitEast(scene)).toBeNull();
  });

  it('draws and hits no port on a layer the asking view does not paint', () => {
    const scene = sceneWith();
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (const [painted, ports] of [[false, 0], [true, 4]] as const) {
      const asked = { ...state, layerIsPainted: (layer: string) => layer !== 'main' || painted };
      expect(createPortAffordance(sceneParticipants(scene)).regions(asked, AT_ONE)).toHaveLength(ports);
      const hit = createPortLayer(sceneParticipants(scene)).hitTest!(100, 20, asked, view, { width: 200, height: 200 });
      expect(hit !== null).toBe(painted);
    }
  });

  it('still yields a hidden node to the graph, marked so', () => {
    const scene = sceneWith();
    scene.setHidden('a' as never, true);
    const [first] = [...sceneParticipants(scene)()];
    expect(first).toMatchObject({ node: { id: 'a' }, hidden: true });
  });
});
