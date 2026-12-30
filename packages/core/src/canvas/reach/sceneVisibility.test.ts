import { describe, expect, it, vi } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { NodeId, Scene } from 'core/scene/types';
import type { DrawCommand } from '@weasel-js/renderer';
import { buildSceneViewCommands } from '../sceneViewRender';
import { defaultDrawOne, defaultPaintBounds } from '../defaultDrawOne';
import { __visibilityIndexCountForTest, __withoutSubtreeCullForTest, createLayerTags, sceneSubtreeCull } from './sceneVisibility';
import { buildSceneLayers } from '../buildSceneLayer';
import { wireSceneSlotToScene } from '../sceneSlotWiring';
import { sceneToAdapter } from '../sceneAdapter';
import { translate } from '@weasel-js/geom';
import { createLodState } from '../lod/lodState';
import { registerNodeShape } from '../NodeShape';

type Pose = { x: number; y: number; width: number; height: number; rotation?: number };
type Data = { shape?: 'rect'; stroke?: unknown; background?: unknown };
type Layer = 'a' | 'b';
type S = Scene<Data, Layer, Pose>;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STROKE = { paint: { color: '#000000' }, width: { px: 3 } };

/** Commands as JSON, with every group that holds nothing painted left out: the walk drops those for a pruned subtree. */
function painted(cmds: readonly DrawCommand[]): string {
  const strip = (c: DrawCommand): DrawCommand | null => {
    if (c.kind !== 'group') return c;
    const children = c.children.map(strip).filter((x): x is DrawCommand => x !== null);
    return children.length === 0 && !c.effects ? null : { ...c, children };
  };
  return JSON.stringify(cmds.map(strip).filter((x) => x !== null), (_k, v: unknown) => (v instanceof Float64Array || v instanceof Float32Array ? [...v] : v));
}

function frame(scene: S, view: { x: number; y: number; scale: { x: number; y: number } }) {
  const drawOne = vi.fn(defaultDrawOne) as unknown as typeof defaultDrawOne;
  const cmds = buildSceneViewCommands(scene, view, drawOne, undefined, undefined, undefined, undefined,
    { width: 400, height: 300, dpr: 1, paintBounds: defaultPaintBounds });
  const ids = (drawOne as unknown as ReturnType<typeof vi.fn>).mock.calls.map(([n]) => (n as { id: string }).id);
  return { cmds: painted(cmds), ids };
}

/** The same frame through the scene slot: one canvas layer per scene layer, each walking for its own. */
function slotFrame(scene: S, view: { x: number; y: number; scale: { x: number; y: number } }): string {
  const cfg = wireSceneSlotToScene({ drawOne: defaultDrawOne, cull: true, paintBounds: defaultPaintBounds }, scene);
  const layers = buildSceneLayers(cfg as never, sceneToAdapter(scene) as never, undefined, () => null);
  return painted(layers.flatMap(({ layer }) => layer.draw(undefined, view, { width: 400, height: 300, dpr: 1 }) as DrawCommand[]));
}

interface Variant { parallax?: boolean; copies?: boolean }

/** A random tree: wide roots, one wide group, nested groups, some painting a box, some marks stroked. */
function randomScene(rand: () => number, variant: Variant = {}): { scene: S; ids: NodeId[]; groups: NodeId[] } {
  const scene = createScene<Data, Layer, Pose>({
    systemLayers: [{ id: 'a' }, { id: 'b', ...(variant.parallax ? { parallax: { pan: 0.5, zoom: 0.8 } } : {}) }],
  });
  const ids: NodeId[] = [];
  const groups: NodeId[] = [];
  const pose = (): Pose => ({
    x: Math.round(rand() * 4000 - 2000), y: Math.round(rand() * 4000 - 2000),
    width: 5 + Math.round(rand() * 80), height: 5 + Math.round(rand() * 80),
    ...(rand() < 0.1 ? { rotation: rand() * 6 } : {}),
  });
  for (let i = 0; i < 700; i++) {
    const parent = groups.length > 0 && rand() < 0.6 ? groups[Math.floor(rand() * Math.min(groups.length, 6))] : undefined;
    // A child may not paint below its parent's layer.
    const layer = (): Layer => (rand() < 0.3 || (parent && scene.get(parent)!.layer === 'b') ? 'b' : 'a');
    if (rand() < 0.08) {
      const copied = variant.copies && rand() < 0.3 ? { copiesFromPose: () => [translate(700, -300)] } : {};
      const g = scene.add({ kind: 'group', layer: layer(), pose: pose(), data: rand() < 0.4 ? { background: { paint: { color: '#ff0000' } } } : {}, ...(parent ? { parent } : {}), ...copied });
      groups.push(g);
      ids.push(g);
    } else {
      ids.push(scene.add({ kind: 'mark', layer: layer(), pose: pose(), data: { shape: 'rect', ...(rand() < 0.3 ? { stroke: STROKE } : {}) }, ...(parent ? { parent } : {}) }));
    }
  }
  return { scene, ids, groups };
}

function randomView(rand: () => number) {
  const s = 0.05 + rand() * 3;
  return { x: rand() * 3000 - 1500, y: rand() * 3000 - 1500, scale: { x: s, y: s } };
}

function edit(scene: S, ids: NodeId[], groups: NodeId[], rand: () => number): void {
  const live = ids.filter((id) => scene.get(id) !== undefined);
  const pick = () => live[Math.floor(rand() * live.length)]!;
  const r = rand();
  if (r < 0.4) {
    const id = pick();
    const p = scene.get(id)!.pose;
    scene.setPose(id, { ...p, x: p.x + (rand() - 0.5) * 3000, y: p.y + (rand() - 0.5) * 3000 });
  } else if (r < 0.55) {
    const id = pick();
    const p = scene.get(id)!.pose;
    scene.overrides.set(id, { pose: { ...p, x: p.x + 500 } });
  } else if (r < 0.65) {
    scene.remove(pick());
  } else if (r < 0.8) {
    const parent = groups.find((g) => scene.get(g) !== undefined);
    ids.push(scene.add({ kind: 'mark', layer: 'a', pose: { x: rand() * 400, y: rand() * 300, width: 10, height: 10 }, data: { shape: 'rect' }, ...(parent && rand() < 0.5 ? { parent } : {}) }));
  } else if (r < 0.9) {
    const id = pick();
    const to = groups.find((g) => scene.get(g) !== undefined && g !== id && !scene.ancestorsOf(g).includes(id));
    scene.move(id, rand() < 0.5 || to === undefined ? null : to);
  } else if (r < 0.92) {
    scene.setLayer(pick(), rand() < 0.5 ? 'a' : 'b');
  } else if (r < 0.96) {
    const id = pick();
    scene.reorder(id, Math.floor(rand() * 40));
  } else {
    const g = groups.find((x) => scene.get(x) !== undefined);
    if (g) scene.scroll!.set(g, { x: (rand() - 0.5) * 800, y: (rand() - 0.5) * 800 });
  }
}

describe('render visibility: a pruned walk paints what the full walk paints', () => {
  const variants: [string, Variant][] = [['plain', {}], ['a parallax layer', { parallax: true }], ['copying containers', { copies: true }]];
  for (let seed = 1; seed <= 12; seed++) {
    const [name, variant] = variants[seed % variants.length]!;
    it(`seed ${seed}, ${name}, through 30 edits`, () => {
      const rand = seeded(seed);
      const { scene, ids, groups } = randomScene(rand, variant);
      for (let step = 0; step < 30; step++) {
        const view = randomView(rand);
        const pruned = frame(scene, view);
        const full = __withoutSubtreeCullForTest(() => frame(scene, view));
        expect(pruned.cmds).toBe(full.cmds);
        // The full walk also calls the painters of nodes whose paint nothing bounds and that paint nothing here.
        expect(full.ids).toEqual(expect.arrayContaining(pruned.ids));
        expect(slotFrame(scene, view)).toBe(__withoutSubtreeCullForTest(() => slotFrame(scene, view)));
        try {
          edit(scene, ids, groups, rand);
        } catch (err) {
          // An edit the scene refuses changes nothing.
          if (!/may not render below/.test(String(err))) throw err;
        }
      }
    });
  }

  it('prunes a tile bake by a tree kept at a coarser zoom, painting what the full walk paints', () => {
    const rand = seeded(41);
    const { scene, ids, groups } = randomScene(rand);
    const cfg = wireSceneSlotToScene({ drawOne: defaultDrawOne, cull: true, paintBounds: defaultPaintBounds }, scene);
    const layers = buildSceneLayers(cfg as never, sceneToAdapter(scene) as never, undefined, () => null);
    const bake = (view: { x: number; y: number; scale: { x: number; y: number } }) =>
      painted(layers.flatMap(({ layer }) => layer.draw(undefined, view, { width: 258, height: 258, dpr: 1, bake: true }) as DrawCommand[]));
    // The coarse tree: screen-sized strokes make its boxes wider than any finer view's.
    bake({ x: -2000, y: -2000, scale: { x: 0.05, y: 0.05 } });
    for (let step = 0; step < 20; step++) {
      const s = 0.1 * 2 ** (rand() * 6);
      const view = { x: rand() * 3000 - 1500, y: rand() * 3000 - 1500, scale: { x: s, y: s } };
      expect(bake(view)).toBe(__withoutSubtreeCullForTest(() => bake(view)));
      edit(scene, ids, groups, rand);
    }
  });

  it('walks only what can reach the view of a wide, flat scene', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 2000; i++) {
      scene.add({ kind: 'mark', layer: 'a', pose: { x: (i % 50) * 100, y: Math.floor(i / 50) * 100, width: 50, height: 50 }, data: { shape: 'rect' } });
    }
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const pruned = frame(scene, view);
    // 400×300 over a 100-pitch grid: 4 columns by 3 rows, and the edge ones.
    expect(pruned.ids.length).toBeLessThanOrEqual(5 * 4);
    expect(pruned.cmds).toBe(__withoutSubtreeCullForTest(() => frame(scene, view)).cmds);
  });

  it('paints a node moved, box unchanged, into a container already wide enough to index its children', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 600; i++) {
      scene.add({ kind: 'mark', layer: 'a', pose: { x: 5000 + i * 10, y: 5000, width: 5, height: 5 }, data: { shape: 'rect' } });
    }
    const g = scene.add({ kind: 'group', layer: 'a', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    for (let i = 0; i < 100; i++) {
      scene.add({ kind: 'mark', layer: 'a', parent: g, pose: { x: 3000 + i * 10, y: 3000, width: 5, height: 5 }, data: { shape: 'rect' } });
    }
    const n = scene.add({ kind: 'mark', layer: 'a', pose: { x: 50, y: 50, width: 20, height: 20 }, data: { shape: 'rect' } });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    expect(frame(scene, view).ids).toContain(n);
    scene.move(n, g);
    expect(frame(scene, view).ids).toContain(n);
  });

  it('boxes each layer at its own octave after the layers are reordered, not at the octave its place had', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 5000 + i * 10, y: 5000, width: 5, height: 5 }, data: { shape: 'rect' } });
    // Its fill is past the view's right edge; only its screen-sized stroke reaches in, and twice as far at scale 1 as at 2.
    const edge = scene.add({ kind: 'mark', layer: 'b', pose: { x: 420, y: 100, width: 50, height: 50 }, data: { shape: 'rect', stroke: { paint: { color: '#000000' }, width: { px: 40 } } } });
    const rect = { x: 0, y: 0, width: 400, height: 300 };
    const at = (scales: Record<Layer, number>) => (layer: string) => ({ x: 0, y: 0, scale: { x: scales[layer as Layer], y: scales[layer as Layer] } });
    const cull = sceneSubtreeCull(scene, defaultPaintBounds, rect)!;
    expect(cull(at({ a: 1, b: 2 }), new Set(['b']))(null, scene.roots)).not.toContain(edge);
    scene.moveLayer('b', 0);
    // The same scales in place order, now with b at 1: b's boxes must be the ones taken at 1.
    expect(cull(at({ a: 2, b: 1 }), new Set(['b']))(null, scene.roots)).toContain(edge);
  });

  it('retains the full paint reach of a leaf after it switches to none only', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }] });
    for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 5000 + i * 10, y: 5000, width: 5, height: 5 }, data: { shape: 'rect' } });
    const id = scene.add({
      kind: 'mark', layer: 'a', pose: { x: 30, y: 10, width: 12, height: 12 },
      data: { shape: 'rect' }, lod: [{ as: 'none', fromPx: 0 }],
    });
    const cull = sceneSubtreeCull(scene, defaultPaintBounds, { x: 0, y: 0, width: 400, height: 300 })!;
    expect(cull(() => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), new Set(['a']))(null, scene.roots)).toEqual([id]);
  });

  it('never prunes a node whose custom bounds follow the view origin, panned within one octave', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 5000 + i * 10, y: 5000, width: 5, height: 5 }, data: { shape: 'rect' } });
    const deco = scene.add({ kind: 'mark', layer: 'a', pose: { x: 0, y: 0, width: 5, height: 5 }, data: { shape: 'rect' } });
    const second = scene.add({ kind: 'mark', layer: 'a', pose: { x: 0, y: 0, width: 5, height: 5 }, data: { shape: 'rect' } });
    const anchors = new WeakMap<object, { x: number; y: number; width: number; height: number }>();
    const bounds: typeof defaultPaintBounds = (node, pose, view, ctx) => {
      if (node.id !== deco && node.id !== second) return defaultPaintBounds(node, pose, view, ctx);
      let anchor = anchors.get(view);
      if (anchor === undefined) {
        anchor = { x: view.x + 10, y: view.y + 10, width: 5, height: 5 };
        anchors.set(view, anchor);
      }
      return anchor;
    };
    const cull = sceneSubtreeCull(scene, bounds, { x: 0, y: 0, width: 400, height: 300 })!;
    const viewAt = (x: number) => () => ({ x, y: x, scale: { x: 1, y: 1 } });
    expect(cull(viewAt(0), new Set(['a']))(null, scene.roots)).toContain(deco);
    expect(cull(viewAt(1000), new Set(['a']))(null, scene.roots)).toContain(deco);
    expect(cull(viewAt(1000), new Set(['a']))(null, scene.roots)).toContain(second);
    // Bounds that read only the scale stay prunable: the far marks are not asked for at the origin.
    expect(cull(viewAt(0), new Set(['a']))(null, scene.roots).length).toBeLessThan(10);
  });

  it('holds a node by every rung it can show, so a rung painting past its full paint is not pruned with it', () => {
    // Full paint is the pose box; the `badge` rung, shown below 50 px, paints 300 units to its right.
    const badge = (pose: Pose) => ({ x: pose.x + 300, y: pose.y, width: 10, height: 10 });
    const box = ({ x, y, width, height }: Pose) => ({ x, y, width, height });
    const dispose = registerNodeShape<unknown, Pose>({
      id: 'test:badged',
      matches: (n) => (n.data as { badged?: boolean } | null)?.badged === true,
      paint: (_n, pose) => [{ kind: 'path', path: { kind: 'rect', ...box(pose) } }],
      bounds: (_n, pose) => box(pose),
      ladder: {
        rungs: [
          { id: 'badge', fromPx: 0, children: 'skip', paint: (_n, pose) => [{ kind: 'path', path: { kind: 'rect', ...badge(pose) } }], bounds: (_n, pose) => badge(pose) },
          { id: 'full', fromPx: 50 },
        ],
      },
    });
    // The same, but its rung declares no bounds: it is held unbounded.
    const disposeLoose = registerNodeShape<unknown, Pose>({
      id: 'test:loose',
      matches: (n) => (n.data as { loose?: boolean } | null)?.loose === true,
      paint: (_n, pose) => [{ kind: 'path', path: { kind: 'rect', ...box(pose) } }],
      bounds: (_n, pose) => box(pose),
      ladder: {
        rungs: [
          { id: 'badge', fromPx: 0, children: 'skip', paint: (_n, pose) => [{ kind: 'path', path: { kind: 'rect', ...badge(pose) } }] },
          { id: 'full', fromPx: 50 },
        ],
      },
    });
    try {
      const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
      for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 9000 + i * 10, y: 9000, width: 5, height: 5 }, data: { shape: 'rect' } });
      const small = scene.add({ kind: 'mark', layer: 'a', pose: { x: -250, y: 50, width: 20, height: 20 }, data: { badged: true } as Data });
      const loose = scene.add({ kind: 'group', layer: 'a', pose: { x: -250, y: 150, width: 20, height: 20 }, data: { loose: true } as Data });
      const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
      const pruned = frame(scene, view);
      expect(pruned.ids).toEqual(expect.arrayContaining([small, loose]));
      expect(pruned.cmds).toBe(__withoutSubtreeCullForTest(() => frame(scene, view)).cmds);
      // Far enough out that no rung reaches the view, the node is pruned again.
      const far = { x: 2000, y: 0, scale: { x: 1, y: 1 } };
      expect(frame(scene, far).ids).not.toContain(small);
      expect(frame(scene, far).ids).toContain(loose);
    } finally {
      disposeLoose();
      dispose();
    }
  });

  it('keeps paint that grows as the view zooms within the same octave', () => {
    const memo = new WeakMap<object, Pose>();
    const resize = (pose: Pose, scale: number): Pose =>
      scale < 1.5 ? pose : { ...pose, x: pose.x - 100, width: pose.width + 100 };
    const off = registerNodeShape<Data, Pose>({
      id: 'test:scale-growth',
      matches: (node) => node.data?.background === 'scale-growth',
      paint: (_node, pose, ctx) => [{ kind: 'path', path: { kind: 'rect', ...resize(pose, ctx?.scale ?? 1) } }],
      bounds: (_node, pose, ctx) => {
        if (ctx === undefined) return pose;
        const cached = memo.get(ctx);
        if (cached) return cached;
        const box = resize(pose, ctx.scale ?? 1);
        memo.set(ctx, box);
        return box;
      },
    }, { priority: 'high' });
    try {
      const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }] });
      for (let i = 0; i < 512; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 9000 + i, y: 9000, width: 5, height: 5 }, data: { shape: 'rect', stroke: STROKE } });
      const mark = scene.add({ kind: 'mark', layer: 'a', pose: { x: 420, y: 20, width: 10, height: 10 }, data: { background: 'scale-growth' } });
      const view = { x: 100, y: 0, scale: { x: 1, y: 1 } };
      frame(scene, view);
      const zoomed = { ...view, scale: { x: 1.5, y: 1.5 } };
      const indexed = frame(scene, zoomed);
      expect(indexed.ids).toEqual([mark]);
      expect(indexed.cmds).toBe(__withoutSubtreeCullForTest(() => frame(scene, zoomed)).cmds);
    } finally {
      off();
    }
  });

  it('keeps a settled full rung visible while it fades into a none-only ladder', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }] });
    for (let i = 0; i < 512; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 9000 + i, y: 9000, width: 5, height: 5 }, data: { shape: 'rect' } });
    const id = scene.add({
      kind: 'mark', layer: 'a', pose: { x: 15, y: 20, width: 50, height: 50 },
      lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 10 }], data: { shape: 'rect', stroke: STROKE },
    });
    const indexes = [createLodState(), createLodState()];
    const draw = (index: number, now: number, scale: number) => {
      const v = { x: 0, y: 0, scale: { x: scale, y: scale } };
      return painted(buildSceneViewCommands(scene, v, defaultDrawOne, undefined, undefined, undefined, undefined,
        { width: 400, height: 300, dpr: 1, paintBounds: defaultPaintBounds }, 1, v, {
          state: indexes[index]!, options: { fadeMs: 100 }, clock: { now, reducedMotion: () => false },
        }));
    };
    const compare = (now: number, scale: number) => {
      const indexed = draw(0, now, scale);
      expect(indexed).toBe(__withoutSubtreeCullForTest(() => draw(1, now, scale)));
      return indexed;
    };
    compare(0, 1);
    compare(200, 1);
    scene.setLod(id, [{ as: 'none', fromPx: 0 }]);
    compare(210, 1);
    expect(compare(250, 2)).not.toBe('[]');
    expect(compare(350, 2)).toBe('[]');
  });

  it('keeps full paint in the index when node LOD is cleared', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 512; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 9000 + i, y: 9000, width: 5, height: 5 }, data: { shape: 'rect' } });
    const mark = scene.add({ kind: 'mark', layer: 'a', pose: { x: 10, y: 10, width: 20, height: 20 }, data: { shape: 'rect', stroke: STROKE } });
    scene.setLod(mark, []);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    expect(frame(scene, view).ids).toContain(mark);
    expect(frame(scene, view).cmds).toBe(__withoutSubtreeCullForTest(() => frame(scene, view)).cmds);
  });

  it('answers each built-in rung by what it paints: the pose box for box, no area for none', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    const n = scene.add({ kind: 'mark', layer: 'a', pose: { x: 10, y: 20, width: -30, height: 40 }, data: { shape: 'rect', stroke: STROKE } });
    const node = scene.get(n)!;
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    expect(defaultPaintBounds(node, node.pose, view, { rung: 'box' })).toEqual({ x: -20, y: 20, width: 30, height: 40 });
    expect(defaultPaintBounds(node, node.pose, view, { rung: 'none' })).toMatchObject({ width: 0, height: 0 });
    expect(defaultPaintBounds(node, node.pose, view, { rung: 'full' })).toEqual(defaultPaintBounds(node, node.pose, view));
  });

  it('paints a copy a container on one plane makes of a child on another, at every camera', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b', parallax: { pan: 1, zoom: 2 } }] });
    for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: 9000 + i * 10, y: 9000, width: 5, height: 5 }, data: { shape: 'rect' } });
    const g = scene.add({ kind: 'group', layer: 'a', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {}, copiesFromPose: () => [translate(600, 0)] });
    scene.add({ kind: 'mark', layer: 'b', parent: g, pose: { x: 0, y: 0, width: 40, height: 40 }, data: { shape: 'rect' } });
    for (const x of [-1400, -600, 0, 300, 700, 1000, 1500]) {
      for (const s of [0.5, 1, 2]) {
        const view = { x, y: -50, scale: { x: s, y: s } };
        expect(frame(scene, view).cmds, `${x} @ ${s}`).toBe(__withoutSubtreeCullForTest(() => frame(scene, view)).cmds);
      }
    }
  });

  it('keeps a bounded number of indexes when each render brings a new paintBounds', () => {
    const scene = createScene<Data, Layer, Pose>({ systemLayers: [{ id: 'a' }, { id: 'b' }] });
    for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'a', pose: { x: i, y: 0, width: 5, height: 5 }, data: { shape: 'rect' } });
    const rect = { x: 0, y: 0, width: 400, height: 300 };
    for (let i = 0; i < 20; i++) sceneSubtreeCull(scene, (n, p, v) => defaultPaintBounds(n as never, p as never, v as never), rect);
    expect(__visibilityIndexCountForTest(scene)).toBeLessThanOrEqual(4);
  });
});

describe('layer tags', () => {
  it('gives the first 30 layers a bit each and every later one the shared last bit, without remembering it', () => {
    const tagOf = createLayerTags([{ id: 'first' }]);
    expect(tagOf('first')).toBe(0);
    for (let i = 1; i < 30; i++) expect(tagOf(`named${i}`)).toBe(i);
    const set = vi.spyOn(Map.prototype, 'set');
    try {
      for (let i = 0; i < 1000; i++) expect(tagOf(`passing${i}`)).toBe(30);
      expect(set).not.toHaveBeenCalled();
    } finally {
      set.mockRestore();
    }
    expect(tagOf('first')).toBe(0);
    expect(tagOf('named29')).toBe(29);
  });
});

it('keeps copies on the same plane with or without the ancestor layer in the view', () => {
  const scene = createScene<Data, Layer, Pose>({
    systemLayers: [{ id: 'a', parallax: { pan: 0 } }, { id: 'b', parallax: { pan: 0 } }],
  });
  const parent = scene.add({ kind: 'group', layer: 'a', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
    copiesFromPose: () => [[2, 0, 0, 2, 0, 0]] });
  scene.add({ kind: 'mark', layer: 'b', parent, pose: { x: 500, y: 0, width: 5, height: 5 }, data: { shape: 'rect', stroke: STROKE } });
  const view = { x: -1000, y: 0, scale: { x: 1, y: 1 } };
  const all = buildSceneViewCommands(scene, view, defaultDrawOne);
  const filtered = buildSceneViewCommands(scene, view, defaultDrawOne, undefined, undefined, { layerOrder: ['scene:b'] });
  expect(painted(filtered)).toBe(painted(all));
});
