import { describe, expect, it } from 'vitest';
import { buildSceneLayer } from './buildSceneLayer';
import type { HierarchicalAdapter } from './buildSceneTree';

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
