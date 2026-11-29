import { describe, expect, it } from 'vitest';
import { buildSceneLayer } from './buildSceneLayer';
import type { HierarchicalAdapter } from './buildSceneTree';
import { createScene } from 'core/scene/scene';
import { linePath } from '@weasel-js/geom';
import { sceneToAdapter } from './sceneAdapter';
import { wireSceneSlotToScene } from './sceneSlotWiring';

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
