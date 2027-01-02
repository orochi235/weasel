import { describe, expect, it } from 'vitest';
import { createScene, derivedDepOf, type RectPose, type Scene } from '@weasel-js/core';
import { EDGE_DERIVE_PATH, edgeDerivePath, straight, withDiagramRegistry, type Router } from '../edge';
import type { DiagramEdge } from '../edgeTrait';
import { installHops } from './install';
import { HOPS_DOC_KEY } from './types';
import * as ops from '@weasel-js/core/ops';

type HopScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

const connector = (id: string, from: string, to: string) => ({
  id: id as never,
  kind: 'mark' as const,
  layer: 'main' as const,
  pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: {}, to: {} } },
  dependsOn: [from as never, to as never],
  derivePath: EDGE_DERIVE_PATH,
});

/** `ab` runs along y = 30 from x = 100 to 400; `cd` runs down x = 250 from y = -140 to 200, drawn after it. */
function load(on = true) {
  const scene: HopScene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withDiagramRegistry(),
    initial: [
      box('a', 0, 0), box('b', 400, 0), box('c', 200, -200), box('d', 200, 200),
      connector('ab', 'a', 'b'), connector('cd', 'c', 'd'),
    ] as never,
    ...(on ? { doc: { [HOPS_DOC_KEY]: { size: 5 } } } : {}),
  });
  const hops = installHops(scene);
  const adapter = { setPose: (id: string, pose: RectPose) => scene.setPose(id as never, pose) };
  const move = (id: string, x: number, y: number) => {
    const from = scene.get(id as never)!.pose;
    scene.applyBatch([ops.setPose({ id, from, to: { ...from, x, y } })], 'Move', adapter);
  };
  return { scene, hops, move };
}

const hopsOf = (scene: HopScene, id: string) => (scene.get(id as never)!.data as { diagram: DiagramEdge }).diagram.hops;

describe('line jumps in a scene', () => {
  it('removes a hop when a dependency-only retarget takes its crossed edge away', () => {
    const { scene } = load(false);
    scene.add(box('e', 150, 0) as never);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    scene.setDependsOn('ab' as never, ['a', 'e'] as never);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('writes nothing on install, and turning them on hops the upper connector in that one entry', () => {
    const { scene } = load(false);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    const depth = scene.historyEntries().length;
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
    expect(hopsOf(scene, 'ab')).toBeUndefined();
    expect(scene.historyEntries().length).toBe(depth + 1);
    scene.undo();
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    expect(scene.doc.get(HOPS_DOC_KEY)).toBeUndefined();
  });

  it('draws the hop into the upper connector\'s path', () => {
    const { scene } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const path = derivedDepOf(scene, 'cd' as never)?.path as { commands: Uint8Array } | null;
    expect([...path!.commands]).toContain(2);
  });

  it('removes a hop when a move ends the crossing, and makes one when a move starts it, each in the move\'s entry', () => {
    const { scene, move } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const depth = scene.historyEntries().length;
    move('c', 600, -200);
    move('d', 600, 200);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    expect(scene.historyEntries().length).toBe(depth + 2);
    move('c', 220, -200);
    move('d', 220, 200);
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 270, y: 30 }, over: ['ab'], r: 5 }]);
    scene.undo();
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('moves a hop when the connector it passes over moves', () => {
    const { scene, move } = load();
    scene.doc.set(HOPS_DOC_KEY, { size: 6 });
    move('a', 0, 40);
    move('b', 400, 40);
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 70 }, over: ['ab'], r: 6 }]);
  });

  it('clears every hop in the one entry that turns them off', () => {
    const { scene } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const depth = scene.historyEntries().length;
    scene.doc.set(HOPS_DOC_KEY, undefined);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    expect(scene.historyEntries().length).toBe(depth + 1);
    scene.undo();
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
  });

  it('hops the other connector once render order puts it on top', () => {
    const { scene } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    scene.reorder('ab' as never, 5);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    expect(hopsOf(scene, 'ab')).toEqual([{ at: { x: 250, y: 30 }, over: ['cd'], r: 5 }]);
  });

  it('removes a hop when a dependency-only retarget takes its crossed edge away', () => {
    const { scene } = load(false);
    scene.add(box('e', 150, 0) as never);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    scene.setDependsOn('ab' as never, ['a', 'e'] as never);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('writes nothing while off', () => {
    const { scene, move } = load(false);
    move('c', 220, -200);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('previews a drag with hops gone from the moved connectors and every connector hopping over one', () => {
    const { scene, hops } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const frame = new Map([['a', { x: 0, y: 10, width: 100, height: 60 }]]);
    const preview = hops.follower.preview(frame, new Map());
    expect(preview.map((p) => p.id)).toEqual(['cd']);
    expect((preview[0]!.data as { diagram: DiagramEdge }).diagram.hops).toBeUndefined();
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
  });

  it('keeps what an earlier follower previewed for a connector, without its hops', () => {
    const { scene, hops } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const routed = { ...(scene.get('cd' as never)!.data as object), routedBy: 'earlier' };
    const preview = hops.follower.preview(new Map([['c', { x: 210, y: -200, width: 100, height: 60 }]]), new Map([['cd', routed]]));
    expect(preview[0]!.data).toMatchObject({ routedBy: 'earlier' });
    expect((preview[0]!.data as { diagram: DiagramEdge }).diagram.hops).toBeUndefined();
  });

  it('leaves a connector split across pages out: it neither hops nor is hopped over, and splitting clears its hops', () => {
    const { scene } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    const split = (id: string) => {
      const node = scene.get(id as never)!;
      const data = node.data as { diagram: DiagramEdge };
      scene.update(id as never, { data: { ...data, diagram: { ...data.diagram, offPage: { ref: 'A', from: 'p1', to: 'p2' } } } as never });
    };
    split('cd');
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    expect(hopsOf(scene, 'ab')).toBeUndefined();
    scene.undo();
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    split('ab');
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('computes against the routes undo restores, not the ones it held before the undo', () => {
    const { scene, move } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    move('c', 600, -200);
    move('d', 600, 200);
    scene.undo();
    scene.undo();
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
    move('a', 0, 40);
    move('b', 400, 40);
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 70 }, over: ['ab'], r: 5 }]);
  });

  it('computes against the routes an untracked write leaves', () => {
    const { scene, move } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    scene.untracked(() => {
      for (const id of ['c', 'd']) scene.setPose(id as never, { ...scene.get(id as never)!.pose, x: 600 });
    });
    move('a', 0, 40);
    move('b', 400, 40);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('routes each connector by its own registered path, though two share a router key', () => {
    const under: Router = ({ from, to }) => [from.point, { x: from.point.x, y: 500 }, { x: to.point.x, y: 500 }, to.point];
    const direct = edgeDerivePath<RectPose>({ routers: { mine: straight } });
    const detour = edgeDerivePath<RectPose>({ routers: { mine: under } });
    const via = (id: string, from: string, to: string, derivePath: unknown) =>
      ({ ...connector(id, from, to), data: { diagram: { from: {}, to: {}, router: 'mine' } }, derivePath });
    const scene: HopScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry({ derivePath: { direct, detour } }),
      initial: [
        box('a', 0, 0), box('b', 400, 0), box('c', 200, -200), box('d', 200, 200),
        via('direct', 'a', 'b', direct), via('detour', 'a', 'b', detour), connector('cd', 'c', 'd'),
      ] as never,
    });
    installHops(scene);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['direct'], r: 5 }]);
  });

  it('leaves a hidden connector out: nothing hops over it, and hiding or showing it recomputes its neighbors', () => {
    const { scene } = load(false);
    scene.setHidden('ab' as never, true);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toBeUndefined();
    scene.setHidden('ab' as never, false);
    expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
    scene.setHidden('ab' as never, true);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('leaves a connector on a hidden layer out', () => {
    const scene = createScene<unknown, 'main' | 'back', RectPose>({
      systemLayers: [{ id: 'back' }, { id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [
        box('a', 0, 0), box('b', 400, 0), box('c', 200, -200), box('d', 200, 200),
        { ...connector('ab', 'a', 'b'), layer: 'back' as const }, connector('cd', 'c', 'd'),
      ] as never,
    });
    installHops(scene);
    scene.setLayerVisible('back', false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene as never, 'cd')).toBeUndefined();
    scene.setLayerVisible('back', true);
    expect(hopsOf(scene as never, 'cd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
  });

  it('leaves the pose the frame holds for a connector it hides hops on, changing only its data', () => {
    const { scene, hops } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const dragged = { x: 7, y: 7, width: 0, height: 0 };
    const preview = hops.follower.preview(new Map([['cd', dragged]]), new Map());
    const cd = preview.find((p) => p.id === 'cd')!;
    expect('pose' in cd).toBe(false);
    expect(cd.data).toBeDefined();
  });

  it('counts a connector an earlier follower rerouted as moved, so the connectors hopping over it hide their hops', () => {
    const { scene, hops } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    const rerouted = { ...(scene.get('ab' as never)!.data as object), routedBy: 'earlier' };
    const frame = new Map([['elsewhere', { x: 900, y: 900, width: 10, height: 10 }]]);
    const preview = hops.follower.preview(frame, new Map([['ab', rerouted]]));
    expect(preview.map((p) => p.id)).toEqual(['cd']);
  });

  it('counts a connector whose end derives its pose from a dragged node as moved in a drag, as the commit does', () => {
    const scene: HopScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [
        box('a', 0, 0), box('b', 400, 0), box('c', 200, -200), box('d', 200, 200),
        {
          ...box('e', 0, 0),
          dependsOn: ['c' as never],
          derivePose: (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]) => deps[0]?.pose ?? null,
        },
        connector('ab', 'a', 'b'), connector('ed', 'e', 'd'),
      ] as never,
    });
    const hops = installHops(scene);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'ed')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
    const preview = hops.follower.preview(new Map([['c', { x: 210, y: -200, width: 100, height: 60 }]]), new Map());
    expect(preview.map((p) => p.id)).toEqual(['ed']);
  });

  it('counts a connector on a container that fits its children as moved when a child is dragged', () => {
    const scene: HopScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [
        box('a', 0, 0), box('b', 400, 0), box('d', 200, 200),
        {
          ...box('k', 200, -200),
          kind: 'group' as const,
          dependsOn: 'children' as const,
          derivePose: (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]) => deps[0]?.pose ?? null,
        },
        { ...box('c', 200, -200), parent: 'k' as never },
        connector('ab', 'a', 'b'), connector('kd', 'k', 'd'),
      ] as never,
    });
    const hops = installHops(scene);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'kd')).toHaveLength(1);
    const preview = hops.follower.preview(new Map([['c', { x: 210, y: -200, width: 100, height: 60 }]]), new Map());
    expect(preview.map((p) => p.id)).toEqual(['kd']);
  });

  describe('follows a container placed by its children when they change', () => {
    /** `kd` runs down from `k`, which sits where its first child does, across `ab`, and `xy` across it lower down. */
    const contained = () => {
      const scene: HopScene = createScene<unknown, 'main', RectPose>({
        systemLayers: [{ id: 'main' }],
        registry: withDiagramRegistry(),
        initial: [
          box('a', 0, 0), box('b', 800, 0), box('d', 200, 400), box('x', 0, 200), box('y', 800, 200),
          {
            ...box('k', 200, -200),
            kind: 'group' as const,
            dependsOn: 'children' as const,
            derivePose: (_n: unknown, deps: readonly ({ pose: RectPose } | undefined)[]) => deps[0]?.pose ?? null,
          },
          { ...box('first', 200, -200), parent: 'k' as never }, { ...box('second', 600, -200), parent: 'k' as never },
          connector('ab', 'a', 'b'), connector('kd', 'k', 'd'), connector('xy', 'x', 'y'),
        ] as never,
      });
      installHops(scene);
      scene.doc.set(HOPS_DOC_KEY, { size: 5 });
      expect(hopsOf(scene, 'kd')).toEqual([{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }]);
      expect(hopsOf(scene, 'xy')).toEqual([{ at: { x: 250, y: 230 }, over: ['kd'], r: 5 }]);
      return scene;
    };

    it.each([
      ['removed', (scene: HopScene) => scene.remove('first' as never)],
      ['moved out', (scene: HopScene) => scene.move('first' as never, null)],
      ['reordered', (scene: HopScene) => scene.reorder('first' as never, 1)],
    ])('a first child %s', (_name, edit) => {
      const scene = contained();
      const depth = scene.historyEntries().length;
      edit(scene);
      expect(hopsOf(scene, 'kd')?.[0]?.at.x).toBeGreaterThan(300);
      expect(hopsOf(scene, 'xy')?.[0]?.at.x).toBeGreaterThan(300);
      expect(scene.historyEntries().length).toBe(depth + 1);
    });
  });

  it('writes no hops on a connector unlocked after its route went while it was locked', () => {
    const { scene } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    scene.setLocked('cd' as never, true);
    scene.update('c' as never, { data: {} });
    scene.setLocked('cd' as never, false);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  it('clears, once unlocked, a connector locked when jumps went off under an earlier install', () => {
    const { scene, hops } = load(false);
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    scene.setLocked('cd' as never, true);
    scene.doc.set(HOPS_DOC_KEY, undefined);
    expect(hopsOf(scene, 'cd')).toHaveLength(1);
    hops.dispose();
    installHops(scene);
    scene.setLocked('cd' as never, false);
    expect(hopsOf(scene, 'cd')).toBeUndefined();
  });

  describe('corrects stored hops that are not the ones a connector should have', () => {
    const HOP = [{ at: { x: 250, y: 30 }, over: ['ab'], r: 5 }];
    const crossed = () => {
      const loaded = load(false);
      loaded.scene.doc.set(HOPS_DOC_KEY, { size: 5 });
      return loaded;
    };

    it('clears a connector pasted with hops while jumps are off, in the paste\'s entry', () => {
      const { scene } = load(false);
      const depth = scene.historyEntries().length;
      const cd = connector('cd2', 'c', 'd');
      scene.add({ ...cd, data: { diagram: { ...cd.data.diagram, hops: HOP } } } as never);
      expect(hopsOf(scene, 'cd2')).toBeUndefined();
      expect(scene.historyEntries().length).toBe(depth + 1);
    });

    it('clears hops an untracked switch-off left, on the next edit', () => {
      const { scene, move } = crossed();
      scene.untracked(() => scene.doc.set(HOPS_DOC_KEY, undefined));
      expect(hopsOf(scene, 'cd')).toEqual(HOP);
      move('a', 0, 10);
      expect(hopsOf(scene, 'cd')).toBeUndefined();
    });

    it('restores hops a data replacement dropped without moving the route', () => {
      const { scene } = crossed();
      scene.update('cd' as never, { data: { diagram: { from: {}, to: {}, router: 'straight' } } });
      expect(hopsOf(scene, 'cd')).toEqual(HOP);
    });

    it('clears again after an undo restores the lock and the hops', () => {
      const { scene } = crossed();
      scene.setLocked('cd' as never, true);
      scene.doc.set(HOPS_DOC_KEY, undefined);
      scene.setLocked('cd' as never, false);
      expect(hopsOf(scene, 'cd')).toBeUndefined();
      scene.undo();
      expect(hopsOf(scene, 'cd')).toEqual(HOP);
      scene.setLocked('cd' as never, false);
      expect(hopsOf(scene, 'cd')).toBeUndefined();
    });

    it('recomputes, on the first edit, connectors that moved while nothing was installed', () => {
      const { scene, hops, move } = crossed();
      hops.dispose();
      move('c', 600, -200);
      move('d', 600, 200);
      const depth = scene.historyEntries().length;
      installHops(scene);
      expect(hopsOf(scene, 'cd')).toEqual(HOP);
      expect(scene.historyEntries().length).toBe(depth);
      scene.add(box('far', 2000, 2000) as never);
      expect(hopsOf(scene, 'cd')).toBeUndefined();
    });

    it('writes a locked connector\'s hops on unlock, though its route held still', () => {
      const { scene, move } = crossed();
      scene.setLocked('cd' as never, true);
      move('a', 0, 40);
      move('b', 400, 40);
      expect(hopsOf(scene, 'cd')).toEqual(HOP);
      scene.setLocked('cd' as never, false);
      expect(hopsOf(scene, 'cd')).toEqual([{ at: { x: 250, y: 70 }, over: ['ab'], r: 5 }]);
    });

    it('drops the hop over a connector unlocked and removed in one edit', () => {
      const { scene } = crossed();
      scene.setLocked('ab' as never, true);
      scene.batch('Remove', () => {
        scene.setLocked('ab' as never, false);
        scene.remove('ab' as never);
      });
      expect(hopsOf(scene, 'cd')).toBeUndefined();
    });
  });
});
