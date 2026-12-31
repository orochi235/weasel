import { describe, expect, it } from 'vitest';
import { buildSceneLayer, buildSceneLayers } from './buildSceneLayer';
import type { HierarchicalAdapter } from './buildSceneTree';
import { createScene } from 'core/scene/scene';
import { linePath } from '@weasel-js/geom';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { wireSceneSlotToScene } from './sceneSlotWiring';
import { createNodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { createDebugSink } from '../../debug/createDebugSink';
import { drawOneLayer } from 'core/layers/render';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };
type Pose = { x: number; y: number; width: number; height: number };
type N = { id: string; kind: string; layer: string; parent: string | null };

/** A two-node adapter, a frame at (50, 0) holding `child`, its methods on the prototype. */
class ClassAdapter implements HierarchicalAdapter<N, Pose> {
  private readonly nodes: Record<string, N> = {
    frame: { id: 'frame', kind: 'group', layer: 'main', parent: null },
    child: { id: 'child', kind: 'mark', layer: 'main', parent: 'frame' },
  };
  getLayers() { return [{ id: 'main', visible: true }]; }
  getNode(id: string) { return this.nodes[id]; }
  getChildren(id: string | null) { return id === null ? ['frame'] : id === 'frame' ? ['child'] : []; }
  getPose(id: string): Pose { return id === 'frame' ? { x: 50, y: 0, width: 10, height: 10 } : { x: 0, y: 0, width: 10, height: 10 }; }
  composePose(parent: Pose, child: Pose): Pose { return { ...child, x: parent.x + child.x, y: parent.y + child.y }; }
}

describe('buildSceneLayer over a class-based adapter', () => {
  it('walks and composes it with a toPose as without one', () => {
    const seen = (toPose?: (n: N) => Pose) => {
      const out: Record<string, Pose> = {};
      const layer = buildSceneLayer<N, Pose>(
        { ...(toPose ? { toPose } : {}), drawOne: (n, pose) => { out[n.id] = pose; return []; } },
        new ClassAdapter(), undefined, () => null,
      );
      layer.draw(null, VIEW, DIMS);
      return out;
    };
    const a = new ClassAdapter();
    expect(seen((n) => a.getPose(n.id))).toEqual(seen());
    expect(seen().child).toMatchObject({ x: 50, y: 0 });
  });
});

describe('buildSceneLayer with a toPose over a class with private state', () => {
  class PrivateAdapter implements HierarchicalAdapter<N, Pose> {
    readonly #node: N = { id: 'only', kind: 'mark', layer: 'main', parent: null };
    asked = 0;
    getLayers() { return [{ id: 'main', visible: true }]; }
    getNode(id: string) { this.asked++; return id === 'only' ? this.#node : undefined; }
    getChildren(id: string | null) { return id === null ? ['only'] : []; }
    getPose(): Pose { return { x: 0, y: 0, width: 10, height: 10 }; }
  }

  it('calls its methods on the adapter itself', () => {
    const adapter = new PrivateAdapter();
    const painted: string[] = [];
    const layer = buildSceneLayer<N, Pose>(
      { toPose: () => ({ x: 5, y: 0, width: 10, height: 10 }), drawOne: (n) => { painted.push(n.id); return []; } },
      adapter, undefined, () => null,
    );
    expect(() => layer.draw(null, VIEW, DIMS)).not.toThrow();
    expect(painted).toEqual(['only']);
    expect(adapter.asked).toBeGreaterThan(0);
  });
});

describe('buildSceneLayer resolving a derived path off a bare adapter', () => {
  /** A frame at (50, 0) holding `child`, and a root `edge` whose path starts at its dependency. */
  function composingAdapter(): HierarchicalAdapter<N, Pose> {
    const nodes: Record<string, N & { dependsOn?: string[]; derivePath?: unknown }> = {
      frame: { id: 'frame', kind: 'group', layer: 'main', parent: null },
      child: { id: 'child', kind: 'mark', layer: 'main', parent: 'frame' },
      edge: {
        id: 'edge', kind: 'mark', layer: 'main', parent: null, dependsOn: ['child'],
        derivePath: (_n: unknown, deps: readonly ({ pose: Pose } | undefined)[]) =>
          ({ kind: 'polyline', points: [{ x: deps[0]!.pose.x, y: deps[0]!.pose.y }, { x: 0, y: 0 }] }),
      },
    };
    return {
      getLayers: () => [{ id: 'main', visible: true }],
      getNode: (id) => nodes[id],
      getChildren: (id) => (id === null ? ['frame', 'edge'] : id === 'frame' ? ['child'] : []),
      getPose: (id) => (id === 'frame' ? { x: 50, y: 0, width: 10, height: 10 } : { x: 0, y: 0, width: 10, height: 10 }),
      composePose: (parent, child) => ({ ...child, x: parent.x + child.x, y: parent.y + child.y }),
    };
  }

  const derivedFor = (adapter: HierarchicalAdapter<N, Pose>, toPose?: (n: N) => Pose) => {
    let path: unknown;
    const layer = buildSceneLayer<N, Pose>(
      { ...(toPose ? { toPose } : {}), drawOne: (n, _pose, _v, ctx) => { if (n.id === 'edge') path = ctx?.derivedPath; return []; } },
      adapter, undefined, () => null,
    );
    layer.draw(null, VIEW, DIMS);
    return path;
  };

  it('reads a dependency where a composing adapter draws it, with or without a toPose', () => {
    const adapter = composingAdapter();
    const bare = derivedFor(adapter);
    expect(bare).toMatchObject({ points: [{ x: 50, y: 0 }, { x: 0, y: 0 }] });
    expect(bare).toEqual(derivedFor(adapter, (n) => adapter.getPose(n.id)));
  });

  it('reads a dependency where it is drawn when nodes carry no parent and the adapter has no getParent', () => {
    const adapter = composingAdapter();
    const unparented: HierarchicalAdapter<N, Pose> = {
      ...adapter,
      getNode: (id) => {
        const n = adapter.getNode(id);
        if (n === undefined) return undefined;
        const { parent: _parent, ...rest } = n;
        return rest as N;
      },
    };
    expect(derivedFor(unparented, (n) => adapter.getPose(n.id))).toMatchObject({ points: [{ x: 50, y: 0 }, { x: 0, y: 0 }] });
  });
});

describe('buildSceneLayer under a rotated container', () => {
  it('hands a derived child the path the scene-wired slot does', () => {
    type P = { x: number; y: number; width: number; height: number; rotation?: number };
    const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: { x: 100, y: 0, width: 10, height: 10 }, data: {} });
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 200, height: 200, rotation: Math.PI / 2 }, data: {} });
    const edge = scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {}, parent: box,
      dependsOn: [a, b],
      derivePath: (_n: unknown, deps: readonly ({ pose: P } | undefined)[]) =>
        linePath({ x: deps[0]!.pose.x, y: deps[0]!.pose.y }, { x: deps[1]!.pose.x, y: deps[1]!.pose.y }),
    });
    const pathVia = (wire: boolean) => {
      let path: unknown;
      const drawOne = (n: { id: string }, _p: P, _v: unknown, ctx?: { derivedPath?: unknown }) => {
        if (n.id === edge) path = ctx?.derivedPath;
        return [];
      };
      const cfg = wire ? wireSceneSlotToScene({ drawOne: drawOne as never }, scene) : { drawOne: drawOne as never };
      buildSceneLayer(cfg as never, sceneToAdapter(scene) as never, undefined, () => null).draw(null, VIEW, DIMS);
      return path;
    };
    const wired = pathVia(true);
    expect(wired).toBeDefined();
    expect(pathVia(false)).toEqual(wired);
  });
});

describe('buildSceneLayer painting a node', () => {
  type M = { id: string; kind: string; layer: string; lod?: readonly { as: string; fromPx: number }[] };
  const node = (id: string, extra: Partial<M> = {}): M => ({ id, kind: 'mark', layer: 'main', ...extra });
  const flat = (nodes: M[]): HierarchicalAdapter<M, Pose> => ({
    getLayers: () => [{ id: 'main', visible: true }],
    getNode: (id) => nodes.find((n) => n.id === id),
    getChildren: (id) => (id === null ? nodes.map((n) => n.id) : []),
    getPose: (id) => ({ x: id === 'far' ? 5000 : 0, y: 0, width: 10, height: 10 }),
  });

  it.each([['the tree', false], ['an objects list', true]] as const)('hands %s\'s painters the slot\'s shapes', (_name, listed) => {
    const shapes = createNodeShapes();
    const seen: unknown[] = [];
    const nodes = [node('a')];
    buildSceneLayer<M, Pose>(
      { shapes, ...(listed ? { objects: nodes } : {}), drawOne: (_n, _p, _v, ctx) => { seen.push(ctx?.shapes); return []; } },
      flat(nodes), undefined, () => null,
    ).draw(null, VIEW, DIMS);
    expect(seen).toEqual([shapes]);
  });

  it.each([['the tree', false], ['an objects list', true]] as const)('in %s, picks a rung by size on screen', (_name, listed) => {
    const rungs: unknown[] = [];
    const nodes = [node('a', { lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 100 }] }), node('b', { lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 100 }] })];
    buildSceneLayer<M, Pose>(
      { ...(listed ? { objects: nodes } : {}), drawOne: (n, _p, _v, ctx) => { rungs.push([n.id, ctx?.rung]); return []; } },
      flat(nodes), undefined, () => null,
    ).draw(null, VIEW, DIMS);
    expect(rungs).toEqual([['a', 'box']]);
  });

  it.each([['the tree', false], ['an objects list', true]] as const)('in %s, records debug boxes for what it paints, at the drawn pose', (_name, listed) => {
    const bounds: string[] = [];
    const origins: Record<string, unknown> = {};
    const sink = { recordBounds: (id: string) => bounds.push(id), recordOrigin: (id: string, at: unknown) => { origins[id] = at; } };
    const nodes = [node('a'), node('far')];
    buildSceneLayer<M, Pose>(
      {
        ...(listed ? { objects: nodes } : {}), cull: true,
        paintBounds: (_n, pose) => ({ x: pose.x, y: pose.y, width: pose.width, height: pose.height }),
        drawnPose: (_n, pose) => ({ ...pose, x: pose.x + 1 }),
        drawOne: () => [],
      },
      flat(nodes), () => ({ x: 0, y: 0, width: 10, height: 10 }), () => null,
    ).draw({ getDebug: () => sink }, VIEW, DIMS);
    expect(bounds).toEqual(['a']);
    expect(origins).toEqual({ a: { x: 1, y: 0 } });
  });
});

describe('buildSceneLayers with a tiled layer', () => {
  it('asks a class-based tile source for its bounds as itself', () => {
    class Source {
      private readonly box = { x: 0, y: 0, width: 64, height: 64 } as never;
      readonly damage = { subscribe: () => () => {} } as never;
      bounds() { return this.box; }
    }
    const adapter: HierarchicalAdapter<N, Pose> = {
      getLayers: () => [{ id: 'main', visible: true }],
      getNode: () => undefined,
      getChildren: () => [],
      getPose: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    };
    const [{ layer }] = buildSceneLayers<N, Pose>(
      { drawOne: () => [], tiles: { main: {} }, tileSourceFor: () => new Source() } as never,
      adapter, undefined, () => null,
    );
    expect(layer.tiles?.bounds?.()).toEqual({ x: 0, y: 0, width: 64, height: 64 });
  });
});

describe('a tiled scene layer under a debug sink', () => {
  const adapter = new ClassAdapter();
  const tiled = () => buildSceneLayers<N, Pose>(
    { drawOne: () => [], tiles: { main: {} } } as never, adapter, () => ({ x: 0, y: 0, width: 10, height: 10 }), () => null,
  )[0]!.layer;
  /** A tile host that counts its frames and draws nothing from tiles. */
  const host = () => {
    const frames: number[] = [];
    return { frames, tiles: { layerFrame: () => { frames.push(1); return []; } } };
  };

  it('draws live on each of two unchanged paints while bounds are on, recording its nodes each time', () => {
    const sink = createDebugSink({ bounds: true });
    const layer = tiled();
    const { frames, tiles } = host();
    for (let i = 0; i < 2; i++) {
      sink.beginFrame();
      drawOneLayer(layer, { getDebug: () => sink }, VIEW, DIMS, undefined, undefined, tiles);
      expect(sink.snapshot().bounds.map((b) => b.id)).toContain('child');
      sink.endFrame!();
    }
    expect(frames).toHaveLength(0);
  });

  it('draws live with only a highlight on, and from its tiles with only fps on or no sink', () => {
    const layer = tiled();
    const highlight = createDebugSink({ highlight: ['child'] });
    expect(layer.tiles!.live!({ getDebug: () => highlight })).toBe(true);
    const fps = createDebugSink({ fps: true, layers: true, viewport: true });
    expect(layer.tiles!.live!({ getDebug: () => fps })).toBe(false);
    expect(layer.tiles!.live!({ getDebug: () => null })).toBe(false);
    const { frames, tiles } = host();
    drawOneLayer(layer, { getDebug: () => fps }, VIEW, DIMS, undefined, undefined, tiles);
    expect(frames).toHaveLength(1);
  });

  it('records nothing from a tile bake', () => {
    const sink = createDebugSink({ bounds: true, origins: true });
    sink.beginFrame();
    tiled().draw({ getDebug: () => sink }, VIEW, { ...DIMS, bake: true });
    expect(sink.snapshot().bounds).toHaveLength(0);
    expect(sink.snapshot().origins).toHaveLength(0);
  });
});
