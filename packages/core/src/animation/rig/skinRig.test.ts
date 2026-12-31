import { describe, expect, it } from 'vitest';
import { PATH_L, polygonFromPoints, worldCoords, type Path, type PolygonPath } from '@weasel-js/geom';
import { createScene } from '../../core/scene/scene';
import { effectivePose } from '../../core/scene/posing/effectivePose';
import type { RectPose } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { bindRig } from './bindRig';
import { remapSkin } from './skinBinding';
import type { Skin } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';

type Data = { path?: Path; fill?: string; outline?: Path };

// A two-bone arm: shoulder at (100, 100) pointing +x, elbow 50 along it.
const ARM: Skeleton = {
  joints: [
    { name: 'upper', parent: null, bind: { x: 100, y: 100, rotation: 0, scaleX: 1, scaleY: 1 } },
    { name: 'lower', parent: 'upper', bind: { x: 50, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
  ],
};
const BOX: RectPose = { x: 100, y: 95, width: 100, height: 10 };
/** The sleeve's corners clockwise from the top left: the left pair on `upper`, the right on `lower`. */
const SLEEVE: Skin = { upper: [1, 0, 0, 1], lower: [0, 1, 1, 0] };
const BENT = { lower: { rotation: Math.PI / 2 } };

function sleeveScene(pose: RectPose = BOX) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', pose,
    data: { path: { kind: 'rect', x: 100, y: 95, width: 100, height: 10 }, fill: '#c33' },
  });
  return { scene, sleeve };
}

const shown = (scene: ReturnType<typeof sleeveScene>['scene'], id: NodeId): number[] => {
  const path = scene.overrides.read(id)?.path as PolygonPath;
  return Array.from(path.coords, (v) => Math.round(v * 1000) / 1000);
};

describe('bindRig with skins', () => {
  it('shows the path as it rests at the bind pose', () => {
    const { scene, sleeve } = sleeveScene();
    bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } }).pose({});
    expect(shown(scene, sleeve)).toEqual([100, 95, 200, 95, 200, 105, 100, 105]);
    expect(effectivePose(scene, scene.get(sleeve)!)).toEqual(BOX);
  });

  it('bends the path with the joints, and poses the node at the bent path\'s bounds', () => {
    const { scene, sleeve } = sleeveScene();
    bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } }).pose(BENT);
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
    expect(effectivePose(scene, scene.get(sleeve)!)).toEqual({ x: 100, y: 95, width: 55, height: 55 });
    expect(scene.get(sleeve)!.pose).toEqual(BOX);
  });

  it('skins a turned node from where it is drawn, and shows it with no turn left to apply', () => {
    const { scene, sleeve } = sleeveScene({ ...BOX, rotation: Math.PI / 2 });
    bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } }).pose({});
    expect(shown(scene, sleeve)).toEqual([155, 50, 155, 150, 145, 150, 145, 50]);
    const pose = effectivePose(scene, scene.get(sleeve)!);
    expect(pose).toMatchObject({ x: 145, y: 50, width: 10, height: 100 });
    expect(pose.rotation ?? 0).toBe(0);
  });

  it('carries skinned and bound nodes in one rig', () => {
    const { scene, sleeve } = sleeveScene();
    const hand = scene.add({ kind: 'mark', layer: 'main', pose: { x: 190, y: 90, width: 20, height: 20 }, data: {} });
    bindRig({ scene, skeleton: ARM, bindings: { lower: hand }, skins: { [sleeve]: SLEEVE } }).pose(BENT);
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
    const at = effectivePose(scene, scene.get(hand)!);
    expect(at.x + at.width / 2).toBeCloseTo(150, 4);
    expect(at.y + at.height / 2).toBeCloseTo(150, 4);
  });

  it('moves with the rig when it is placed', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.place(new Float32Array([1, 0, 0, 0, 1, 0, 10, 20, 1]));
    expect(shown(scene, sleeve)).toEqual([110, 115, 210, 115, 210, 125, 110, 125]);
  });

  it('carries the bent path with a move laid over the skinned node, so paint and pick agree', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    const drag = scene.overrides.hold();
    drag.set([[sleeve, { x: 110, y: 95, width: 55, height: 55 }]]);
    expect(shown(scene, sleeve)).toEqual([110, 95, 165, 150, 155, 150, 110, 105]);
    rig.pose(BENT);
    expect(shown(scene, sleeve)).toEqual([110, 95, 165, 150, 155, 150, 110, 105]);
    drag.drop();
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
  });

  it('shows its path again on the next frame after the table drops the node\'s overrides', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    scene.overrides.clear(sleeve);
    rig.pose(BENT);
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
  });

  it('drops the path with the overrides on release', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    rig.release();
    expect(scene.overrides.read(sleeve)).toBeUndefined();
  });

  it('bakes the bent path and its bounds into the document as one undo entry', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    rig.bake();
    expect(scene.overrides.read(sleeve)).toBeUndefined();
    const node = scene.get(sleeve)!;
    expect(node.pose).toEqual({ x: 100, y: 95, width: 55, height: 55 });
    expect(Array.from((node.data.path as PolygonPath).coords, Math.round)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
    expect(node.data.fill).toBe('#c33');
    scene.undo();
    expect(scene.get(sleeve)!.pose).toEqual(BOX);
    expect(scene.get(sleeve)!.data.path).toEqual({ kind: 'rect', x: 100, y: 95, width: 100, height: 10 });
    // Later frames bend the path as it was bound, not the baked one.
    rig.pose(BENT);
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
  });

  it('bakes the other nodes when a skinned node has been deleted', () => {
    const { scene, sleeve } = sleeveScene();
    const other = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: { path: { kind: 'rect', ...BOX } } });
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE, [other]: SLEEVE } });
    rig.pose(BENT);
    scene.remove(sleeve);
    rig.pose(BENT);
    rig.bake();
    expect(scene.get(other)!.pose).toEqual({ x: 100, y: 95, width: 55, height: 55 });
    expect(scene.overrides.read(other)).toBeUndefined();
  });

  it('skips a skinned node the scene has since lost, in what it shows and what it bakes', () => {
    const { scene, sleeve } = sleeveScene();
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    scene.remove(sleeve);
    rig.pose({});
    expect(scene.overrides.has(sleeve)).toBe(false);
    expect(() => rig.bake()).not.toThrow();
  });

  it('reads the rest path through `restPath` where the data keeps it elsewhere', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const outline = polygonFromPoints([{ x: 100, y: 100 }, { x: 200, y: 100 }]);
    const id = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: { outline } });
    bindRig({
      scene, skeleton: ARM, skins: { [id]: { upper: [1, 0], lower: [0, 1] } },
      restPath: (node) => (node.data as Data).outline ?? null,
    }).pose(BENT);
    expect(shown(scene, id)).toEqual([100, 100, 150, 150]);
  });

  describe('with a path kept outside `data.path`', () => {
    const outlined = () => {
      const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const outline = polygonFromPoints([{ x: 100, y: 100 }, { x: 200, y: 100 }]);
      const id = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: { outline, fill: '#c33' } });
      const options = {
        scene, skeleton: ARM, skins: { [id]: { upper: [1, 0], lower: [0, 1] } },
        restPath: (node: { data?: unknown }) => (node.data as Data).outline ?? null,
      };
      return { scene, id, outline, options };
    };

    it('bakes through `storePath`, and a rig bound afterwards rests on the baked path', () => {
      const { scene, id, options } = outlined();
      const paired = { ...options, storePath: (node: { data?: unknown }, path: Path) => ({ ...(node.data as Data), outline: path }) };
      const rig = bindRig(paired);
      rig.pose(BENT);
      rig.bake();
      const { data } = scene.get(id)!;
      expect(data).toMatchObject({ fill: '#c33' });
      expect(data.path).toBeUndefined();
      bindRig(paired).pose({});
      expect(shown(scene, id)).toEqual([100, 100, 150, 150]);
    });

    it('bakes a path that draws before its first M with the points its skin weighs, however far it moved', () => {
      const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const outline: PolygonPath = {
        kind: 'polygon', commands: new Uint8Array([PATH_L, PATH_L]), coords: new Float32Array([150, 100, 200, 120]),
        fillRule: 'nonzero',
      };
      const id = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: { outline } });
      const options = {
        scene, skeleton: ARM, skins: { [id]: { upper: [1, 0], lower: [0, 1] } },
        restPath: (node: { data?: unknown }) => (node.data as Data).outline ?? null,
        storePath: (node: { data?: unknown }, path: Path) => ({ ...(node.data as Data), outline: path }),
      };
      const rig = bindRig(options);
      rig.pose({ upper: { x: 20_000 } });
      rig.bake();
      const baked = scene.get(id)!.data.outline as PolygonPath;
      expect(Array.from(baked.commands)).toEqual([PATH_L, PATH_L]);
      expect(Array.from(worldCoords(baked))).toEqual([20_150, 100, 20_200, 120]);
      // Bound again on the baked path, each point still follows its own joint.
      bindRig(options).pose({ upper: { x: -20_000 }, lower: { y: 10 } });
      const shownPath = scene.overrides.read(id)?.path as PolygonPath;
      expect(Array.from(shownPath.commands)).toEqual([PATH_L, PATH_L]);
      expect(Array.from(worldCoords(shownPath))).toEqual([150, 100, 200, 130]);
    });

    it('throws from a bake with no `storePath`, writing nothing', () => {
      const { scene, id, outline, options } = outlined();
      const rig = bindRig(options);
      rig.pose(BENT);
      expect(() => rig.bake()).toThrow(/storePath/);
      expect(scene.get(id)).toMatchObject({ pose: BOX, data: { outline, fill: '#c33' } });
    });
  });

  it('reads no weights from a skin\'s prototype, when it binds one or remaps it', () => {
    const { scene, sleeve } = sleeveScene();
    const skin: Skin = Object.assign(Object.create({ knee: [1, 1, 1, 1] }) as Skin, SLEEVE);
    bindRig({ scene, skeleton: ARM, skins: { [sleeve]: skin } }).pose(BENT);
    expect(shown(scene, sleeve)).toEqual([100, 95, 155, 150, 145, 150, 100, 105]);
    const kept = remapSkin(skin, [0, 1, 2, 3].map((i) => ({ a: i, b: i, t: 0 })));
    expect(kept).toEqual(SLEEVE);
  });

  it('throws on a skin it cannot bind', () => {
    const { scene, sleeve } = sleeveScene();
    const bare = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: {} });
    const bind = (skins: Record<string, Skin>, bindings = {}) =>
      () => bindRig({ scene, skeleton: ARM, bindings, skins });
    expect(bind({ nope: SLEEVE })).toThrow(/"nope", which the scene lacks/);
    expect(bind({ [bare]: SLEEVE })).toThrow(/has no path to skin/);
    expect(bind({ [sleeve]: { knee: [1, 1, 1, 1] } })).toThrow(/no joint "knee"/);
    expect(bind({ [sleeve]: SLEEVE }, { upper: sleeve })).toThrow(/both bound to joint "upper" and skinned/);
  });
});

describe('a node that derives from a skinned one', () => {
  it('is handed the bent path, and the rest of what it reads once the rig lets go', () => {
    const { scene, sleeve } = sleeveScene();
    /** Sits on the second point of the path its dependency shows. */
    const tag = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 2, height: 2 }, data: {},
      dependsOn: [sleeve],
      derivePose: (_node, deps) => {
        const path = deps[0]?.path;
        return path?.kind === 'polygon' ? { x: path.coords[2], y: path.coords[3], width: 2, height: 2 } : null;
      },
    });
    const at = () => effectivePose(scene, scene.get(tag)!);
    const rig = bindRig({ scene, skeleton: ARM, skins: { [sleeve]: SLEEVE } });
    rig.pose(BENT);
    expect(at()).toMatchObject({ x: 155, y: 150 });
    rig.release();
    expect(at()).toEqual({ x: 0, y: 0, width: 2, height: 2 });
  });
});
