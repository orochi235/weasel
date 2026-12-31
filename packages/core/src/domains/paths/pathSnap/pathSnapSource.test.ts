import { createScene } from 'core/scene/scene';
import { booleanGroupFields } from 'core/scene/derived/booleanGroup';
import type { RectPose } from 'core/geometry/rectPose';
import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { asNodeId, type Scene } from 'core/scene/types';
import type { SnapBegin, SnapMods } from 'interactions/actions/depTypes/snapDep';
import { createSnapOutcomeStore } from 'domains/snap/outcomeStore';
import { createSnapReach2d } from 'domains/snap/reach';
import { createSession2d } from 'domains/snap/session2d';
import type { SnapCollect, SnapSource } from 'domains/snap/types';
import { ownGeometryAt, pathSnapSource, type PathSnapSourceOptions } from './pathSnapSource';
import { createSceneSnapIndexer } from './sceneIndex';
import { registerNodeShape } from 'canvas/shapeTrait/NodeShape';
import { rectPath } from '@weasel-js/geom';

const FREE: SnapMods = { suspend: false, constrain: false };
const ONE = { x: 1, y: 1 };
const NO_OVERRIDES = { ids: () => [], read: () => undefined, getGeneration: () => 0 };

function sceneOf(paths: Record<string, string>) {
  const nodes = new Map(Object.entries(paths).map(([id, d]) => [
    asNodeId(id), { id: asNodeId(id), kind: 'mark' as const, layer: 'default', parent: null, pose: pathFromD(d), data: {} },
  ]));
  return { nodes, layers: [{ id: 'default' }], getVersion: () => 1, overrides: NO_OVERRIDES } as unknown as Scene<unknown, string, unknown>;
}

function run(
  scene: Scene<unknown, string, unknown>, opts: PathSnapSourceOptions, req: Partial<SnapBegin>,
  at: { x: number; y: number }, env: { reach?: number; scale?: number | { x: number; y: number } } = {},
) {
  const press = at;
  const k = env.scale ?? 1;
  const scale = typeof k === 'number' ? { x: k, y: k } : k;
  const full: SnapBegin = { gesture: 'point', press, ...req };
  const store = createSnapOutcomeStore();
  const s = createSession2d({
    req: full,
    sources: [pathSnapSource(opts)],
    probes: [{ id: 'pointer', at: press, role: 'pointer' }],
    view: () => ({ x: 0, y: 0, scale }),
    reachPx: env.reach ?? 8,
    scene,
    store,
  });
  return s.at(at, FREE);
}

const cross = sceneOf({ a: 'M0 0 L100 100', b: 'M0 100 L100 0' });

describe('pathSnapSource', () => {
  it('lands on an intersection in range and marks it with its kind and label', () => {
    const out = run(cross, {}, {}, { x: 51, y: 50 });
    expect(out.point).toEqual({ x: expect.closeTo(50, 9), y: expect.closeTo(50, 9) });
    expect(out.held).toBe(true);
    expect(out.marks).toContainEqual({ kind: 'point', at: { x: 50, y: 50 }, glyph: 'intersection', label: 'intersection' });
  });

  it('offers the nearest point of a stroke where the view scales an axis apart and an anchor is out of reach on it', () => {
    // The anchor at the origin is 24 px away across and the stroke 3 px below.
    const out = run(sceneOf({ a: 'M0 0 L100 0' }), {}, {}, { x: 6, y: 3 }, { scale: { x: 4, y: 1 } });
    expect(out.held).toBe(true);
    expect(out.point.x).toBeCloseTo(6, 9);
    expect(out.point.y).toBeCloseTo(0, 9);
  });

  it('measures reach in screen pixels, and takes its own reach', () => {
    const only = { kinds: { nearest: false, midpoint: false } };
    expect(run(cross, only, {}, { x: 55, y: 50 }).held).toBe(true);
    expect(run(cross, only, {}, { x: 65, y: 50 }).held).toBe(false);
    expect(run(cross, { ...only, reachPx: 20 }, {}, { x: 65, y: 50 }).held).toBe(true);
  });

  it('turns a kind off', () => {
    const out = run(cross, { kinds: { intersection: false, nearest: false, midpoint: false } }, {}, { x: 51, y: 50 });
    expect(out.held).toBe(false);
  });

  it('breaks an equal-distance tie by the order it emits: an anchor before a midpoint', () => {
    const line = sceneOf({ a: 'M0 0 L10 0' });
    const out = run(line, { reachPx: 20 }, {}, { x: 2.5, y: 0 });
    expect(out.point).toEqual({ x: expect.closeTo(0, 9), y: expect.closeTo(0, 9) });
    expect(out.marks).toEqual([{ kind: 'point', at: { x: 0, y: 0 }, glyph: 'anchor', label: 'anchor' }]);
  });

  it('offers nearest only when no other kind is in range', () => {
    const line = sceneOf({ a: 'M0 0 L100 0' });
    const near = run(line, {}, {}, { x: 30, y: 4 });
    expect(near.marks).toMatchObject([{ glyph: 'nearest' }]);
    expect(near.point.x).toBeCloseTo(30, 9);
    expect(near.point.y).toBeCloseTo(0, 9);
    expect(run(line, {}, {}, { x: 52, y: 3 }).marks).toMatchObject([{ glyph: 'midpoint' }]);
  });

  it('finds a tangent from the origin, and none without one', () => {
    const circle = sceneOf({ c: 'M-10 0 A10 10 0 1 0 10 0 A10 10 0 1 0 -10 0 Z' });
    const only = { kinds: { anchor: false, quadrant: false, extremum: false, midpoint: false, nearest: false } };
    const withOrigin = run(circle, only, { origin: { x: 30, y: 0 } }, { x: 3.4, y: 9.4 });
    expect(withOrigin.marks).toMatchObject([{ glyph: 'tangent' }]);
    expect(Math.hypot(withOrigin.point.x, withOrigin.point.y)).toBeCloseTo(10, 1);
    expect(run(circle, only, {}, { x: 3.4, y: 9.4 }).held).toBe(false);
  });

  it("takes the canvas's reach when it sets none", () => {
    const line = sceneOf({ a: 'M0 0 L100 0' });
    // The anchor is 9.9px off: out at 8px, in at 12px.
    expect(run(line, {}, {}, { x: 7, y: 7 }, { reach: 12 }).marks).toMatchObject([{ glyph: 'anchor' }]);
    expect(run(line, {}, {}, { x: 7, y: 7 }).marks).toMatchObject([{ glyph: 'nearest' }]);
  });

  it('lets an anchor out of reach leave nearest on offer', () => {
    const line = sceneOf({ a: 'M0 0 L100 0' });
    // The anchor is 6.7px off, past a 5px reach; nearest is 3px off.
    expect(run(line, {}, {}, { x: 6, y: 3 }, { reach: 5 }).marks).toMatchObject([{ glyph: 'nearest' }]);
    expect(run(line, {}, {}, { x: 6, y: 3 }).marks).toMatchObject([{ glyph: 'anchor' }]);
  });

  it('measures that reach through the view scale', () => {
    const line = sceneOf({ a: 'M0 0 L100 0' });
    // The anchor is 4.6 world units off: 4.6px at scale 1, 9.2px at scale 2.
    expect(run(line, {}, {}, { x: 4.5, y: 1 }).marks).toMatchObject([{ glyph: 'anchor' }]);
    expect(run(line, {}, {}, { x: 4.5, y: 1 }, { scale: 2 }).marks).toMatchObject([{ glyph: 'nearest' }]);
  });

  it('drops a tangent within reach of its own origin', () => {
    const circle = sceneOf({ c: 'M-10 0 A10 10 0 1 0 10 0 A10 10 0 1 0 -10 0 Z' });
    const only = { kinds: { anchor: false, quadrant: false, extremum: false, midpoint: false, nearest: false } };
    // From (12, 0) the tangent point (8.3, 5.5) is 6.6 away: inside the 8px reach.
    expect(run(circle, only, { origin: { x: 12, y: 0 } }, { x: 8.3, y: 5.5 }).held).toBe(false);
  });

  it('offers nothing from a hidden or an annotation layer, or from a hidden node under a container', () => {
    const hiddenLayer = { ...cross, layers: [{ id: 'default', visible: false }] } as unknown as Scene<unknown, string, unknown>;
    expect(run(hiddenLayer, {}, {}, { x: 51, y: 50 }).held).toBe(false);
    const notes = { ...cross, layers: [{ id: 'default', annotation: true }] } as unknown as Scene<unknown, string, unknown>;
    expect(run(notes, {}, {}, { x: 51, y: 50 }).held).toBe(false);
    const live = sceneOf({ a: 'M0 0 L100 100', b: 'M0 100 L100 0' });
    const nodes = (live as unknown as { nodes: Map<unknown, Record<string, unknown>> }).nodes;
    const b = nodes.get(asNodeId('b'))!;
    nodes.set(asNodeId('g'), { ...b, id: asNodeId('g'), kind: 'group', hidden: true });
    nodes.set(asNodeId('b'), { ...b, parent: asNodeId('g') });
    expect(run(live, { kinds: { nearest: false, midpoint: false } }, {}, { x: 51, y: 50 }).held).toBe(false);
  });

  it('offers nothing from the operands a Boolean group consumes, which it draws only through itself', () => {
    const live = sceneOf({ a: 'M0 0 L100 100', b: 'M0 100 L100 0' });
    const nodes = (live as unknown as { nodes: Map<unknown, Record<string, unknown>> }).nodes;
    const b = nodes.get(asNodeId('b'))!;
    nodes.set(asNodeId('g'), { ...b, id: asNodeId('g'), kind: 'group', consumesChildren: true });
    nodes.set(asNodeId('b'), { ...b, parent: asNodeId('g') });
    expect(run(live, { kinds: { nearest: false, midpoint: false } }, {}, { x: 51, y: 50 }).held).toBe(false);
    expect(ownGeometryAt(live, { x: 1, y: 99 }, ['g', 'b'], ONE)).toBeNull();
  });

  it('skips the nodes a gesture moves', () => {
    const skipped = run(cross, { kinds: { nearest: false, midpoint: false } }, { ids: [asNodeId('b')] }, { x: 51, y: 50 });
    expect(skipped.held).toBe(false);
    const q = (extra: Partial<SnapCollect>) => {
      const src: SnapSource = pathSnapSource({ kinds: { nearest: false, anchor: false, intersection: false } });
      const base: SnapCollect = {
        gesture: 'point', probes: [{ id: 'pointer', at: { x: 50, y: 51 }, role: 'pointer' }],
        delta0: { x: 0, y: 0 }, exclude: [], ...createSnapReach2d(8), scene: cross, ...extra,
      };
      return [...src.collect(base)];
    };
    expect(q({})).toHaveLength(2);
    expect(q({ exclude: ['a'] })).toHaveLength(1);
    expect(q({ scene: undefined as never })).toHaveLength(0);
  });

  it('offers the geometry of its own `also` paths', () => {
    const out = run(sceneOf({}), { kinds: { nearest: false } }, { also: { anchors: [{ x: 40, y: 40 }] } }, { x: 43, y: 41 });
    expect(out.point).toEqual({ x: expect.closeTo(40, 9), y: expect.closeTo(40, 9) });
  });
});

describe('snapping to drawn instances', () => {
  const pose = { x: 0, y: 0, width: 20, height: 20 };
  const makeScene = () => createScene<unknown, 'default', RectPose>({ systemLayers: [{ id: 'default' }] });
  const target = (scene: ReturnType<typeof makeScene>, at: { x: number; y: number }, exclude: readonly string[] = []) => [
    ...pathSnapSource({ kinds: { nearest: false } }).collect({
      gesture: 'point', probes: [{ id: 'pointer', at, role: 'pointer' }], delta0: { x: 0, y: 0 },
      exclude, ...createSnapReach2d(1), scene: scene as unknown as Scene<unknown, string, unknown>,
    }),
  ];

  it('uses overridden visibility for a group and its children', () => {
    const scene = makeScene();
    const g = scene.add({ kind: 'group', layer: 'default', pose, data: null });
    scene.add({ kind: 'mark', layer: 'default', pose, data: { fill: { paint: { color: '#000' } } }, parent: g });
    expect(target(scene, { x: 0, y: 0 })).not.toHaveLength(0);
    scene.overrides.set(g, { hidden: true });
    expect(target(scene, { x: 0, y: 0 })).toHaveLength(0);
  });

  it('finds a computed Boolean group and excludes it when an operand moves', () => {
    const scene = makeScene();
    const group = scene.add({
      ...booleanGroupFields<RectPose>(), layer: 'default', pose, data: { fill: { paint: { color: '#000' } } },
    });
    const a = scene.add({ kind: 'mark', layer: 'default', pose, data: {}, parent: group });
    scene.add({ kind: 'mark', layer: 'default', pose: { ...pose, x: 10 }, data: {}, parent: group });
    expect(target(scene, { x: 0, y: 0 })).not.toHaveLength(0);
    expect(target(scene, { x: 0, y: 0 }, [a])).toHaveLength(0);
  });

  it('offers a painted group box and leaves a structural group out', () => {
    const scene = makeScene();
    const group = scene.add({ kind: 'group', layer: 'default', pose, data: {} });
    expect(target(scene, { x: 0, y: 0 })).toHaveLength(0);
    scene.update(group, { data: { background: { paint: { color: '#000' } } } });
    expect(target(scene, { x: 0, y: 0 })).not.toHaveLength(0);
  });

  it('finds a shown path override instead of the stored pose outline', () => {
    const scene = makeScene();
    const id = scene.add({ kind: 'mark', layer: 'default', pose, data: { path: rectPath(0, 0, 20, 20) } });
    scene.overrides.set(id, { path: pathFromD('M5 2 L15 2'), pose });
    expect(target(scene, { x: 5, y: 2 })).not.toHaveLength(0);
    expect(target(scene, { x: 0, y: 0 })).toHaveLength(0);
  });

  it('keeps ancestor clips in their copied frames and preserves the owner of a copy', () => {
    const scene = makeScene();
    const outer = scene.add({
      kind: 'group', layer: 'default', pose, data: null,
      clipFromPose: () => rectPath(-1, -1, 104, 23),
    });
    const inner = scene.add({
      kind: 'group', layer: 'default', pose, data: null, parent: outer,
      clipFromPose: () => rectPath(-1, -1, 10, 23),
      copiesFromPose: () => [[1, 0, 0, 1, 100, 0]],
    });
    const id = scene.add({ kind: 'mark', layer: 'default', pose, data: {}, parent: inner });
    expect.soft(target(scene, { x: 20, y: 0 })).toHaveLength(0);
    expect.soft(target(scene, { x: 100, y: 0 })).not.toHaveLength(0);
    expect.soft(target(scene, { x: 120, y: 0 })).toHaveLength(0);
    expect(target(scene, { x: 100, y: 0 }, [id])).toHaveLength(0);
  });
});

describe('what a node offers to snap to', () => {
  const sceneWith = (pose: unknown, data: unknown) => ({
    nodes: new Map([[asNodeId('n'), { id: asNodeId('n'), kind: 'mark' as const, layer: 'default', parent: null, pose, data }]]),
    layers: [{ id: 'default' }],
    getVersion: () => 1,
    overrides: NO_OVERRIDES,
  }) as unknown as Scene<unknown, string, unknown>;

  it('gives a node whose painter snaps to its box that box: its corners and its center', () => {
    // A silhouette that is no drawn outline, as text's line boxes are not.
    const drop = registerNodeShape({
      id: 'test:boxed',
      matches: (n) => (n.data as { boxed?: boolean } | null)?.boxed === true,
      paint: () => [],
      silhouette: () => rectPath(30, 15, 5, 5),
      snapsToBox: true,
    }, { priority: 'high' });
    try {
      const boxed = sceneWith({ x: 0, y: 0, width: 100, height: 40 }, { boxed: true });
      const only = { kinds: { nearest: false, midpoint: false } };
      expect(run(boxed, only, {}, { x: 51, y: 21 }).marks).toEqual([{ kind: 'point', at: { x: 50, y: 20 }, glyph: 'center', label: 'center' }]);
      expect(run(boxed, only, {}, { x: 98, y: 2 }).marks).toEqual([{ kind: 'point', at: { x: 100, y: 0 }, glyph: 'anchor', label: 'anchor' }]);
    } finally {
      drop();
    }
  });

  it('gives a filled rectangle its drawn outline', () => {
    const rect = sceneWith({ x: 10, y: 10, width: 50, height: 30 }, { fill: { paint: { color: '#000' } } });
    const only = { kinds: { nearest: false } };
    expect(run(rect, only, {}, { x: 58, y: 38 }).point).toEqual({ x: expect.closeTo(60, 9), y: expect.closeTo(40, 9) });
    expect(run(rect, only, {}, { x: 35, y: 12 }).point).toEqual({ x: expect.closeTo(35, 9), y: expect.closeTo(10, 9) });
  });
});

describe('ownGeometryAt', () => {
  it("prefers the subject's own snap target in reach over a nearer outline point", () => {
    expect(ownGeometryAt(cross, { x: 3, y: 2 }, ['a'], ONE)).toEqual({ x: 0, y: 0 });
    expect(ownGeometryAt(cross, { x: 3, y: 2 }, ['zzz'], ONE)).toBeNull();
  });

  it('looks no farther from the press than the reach it is given', () => {
    // The anchor at 0,0 is 3.6 away; the line itself passes 0.7 away.
    expect(ownGeometryAt(cross, { x: 3, y: 2 }, ['a'], ONE, 3)).toEqual({ x: expect.closeTo(2.5, 9), y: expect.closeTo(2.5, 9) });
    expect(ownGeometryAt(cross, { x: 3, y: 2 }, ['a'], ONE, 0.5)).toBeNull();
  });

  it('takes a whole scene, since a node under a container reads the scene\'s frames', () => {
    const child = {
      id: asNodeId('c'), kind: 'mark' as const, layer: 'default', parent: asNodeId('g'),
      pose: { x: 0, y: 0, width: 4, height: 4 }, data: {},
    };
    const partial = { nodes: new Map([[child.id, child]]), layers: [{ id: 'default' }], getVersion: () => 1 };
    // @ts-expect-error -- nodes, layers and getVersion alone are not enough to place a parented node
    expect(() => ownGeometryAt(partial, { x: 0, y: 0 }, ['c'], ONE)).toThrow();
  });
});

describe('createSceneSnapIndexer', () => {
  it('reindexes paths when presentation hides or shows them', () => {
    const base = sceneOf({ a: 'M0 0L40 0', b: 'M0 10L40 10' });
    const a = asNodeId('a'), b = asNodeId('b');
    const hidden = { ...base.nodes.get(b)!, hidden: true };
    const nodes = new Map(base.nodes).set(b, hidden);
    let overridden = false;
    const overrides = {
      ...base.overrides,
      ids: () => overridden ? [a, b] : [],
      read: (id: string) => overridden ? { hidden: id === a } : undefined,
      getGeneration: () => Number(overridden),
    };
    const index = createSceneSnapIndexer({ ...base, nodes, overrides });
    expect(index().ids).toEqual([a]);
    overridden = true;
    expect(index().ids).toEqual([b]);
  });

  it("keeps a gesture's index with its own geometry while a query without any reads the scene's", () => {
    const index = createSceneSnapIndexer(cross);
    const also = { anchors: [{ x: 5, y: 5 }] };
    const withAlso = index(also);
    const bare = index();
    expect(bare).not.toBe(withAlso);
    expect(index(also)).toBe(withAlso);
    expect(index()).toBe(bare);
  });
});

describe('sceneSnapIndex', () => {
  it('reads the outline a painter registered after the first snap gives a node', () => {
    const pose = { x: 0, y: 0, width: 20, height: 20 };
    const nodes = new Map([[asNodeId('w'), { id: asNodeId('w'), kind: 'mark' as const, layer: 'default', parent: null, pose, data: { wide: true } }]]);
    const scene = { nodes, layers: [{ id: 'default' }], getVersion: () => 1, overrides: NO_OVERRIDES } as unknown as Scene<unknown, string, unknown>;
    const only = { kinds: { intersection: false, midpoint: false } };
    expect(run(scene, only, {}, { x: 150, y: 2 }).held).toBe(false);
    const drop = registerNodeShape({
      id: 'test:wide',
      matches: (n) => (n.data as { wide?: boolean } | null)?.wide === true,
      paint: () => [],
      silhouette: () => rectPath(0, 0, 200, 20),
    }, { priority: 'high' });
    try {
      expect(run(scene, only, {}, { x: 150, y: 2 }).held).toBe(true);
    } finally {
      drop();
    }
  });
});
