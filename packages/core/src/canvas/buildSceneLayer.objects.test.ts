import { describe, expect, it } from 'vitest';
import { buildSceneLayer } from './buildSceneLayer';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 100, height: 100, dpr: 1 };
type Pose = { x: number; y: number; width: number; height: number };
type O = { id: string; hidden?: boolean; lod?: readonly { as: string; fromPx: number }[] };
const BOX: Pose = { x: 0, y: 0, width: 10, height: 10 };

/** The rung each object of `objects` was painted at, by id. */
function paintedRungs(objects: O[], extra: Record<string, unknown> = {}): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  const layer = buildSceneLayer<O, Pose>(
    { objects, toPose: () => BOX, drawOne: (o, _p, _v, ctx) => { out[o.id] = ctx?.rung; return []; }, ...extra },
    undefined, undefined, () => null,
  );
  layer.draw(null, VIEW, DIMS);
  return out;
}

const LADDER = [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 50 }];

describe("buildSceneLayer's objects path", () => {
  it('paints no object flagged hidden', () => {
    expect(Object.keys(paintedRungs([{ id: 'shown' }, { id: 'gone', hidden: true }]))).toEqual(['shown']);
  });

  it('picks a rung from the pose it draws at, as the tree walk does', () => {
    const drawnPose = (_o: O, p: Pose) => ({ ...p, width: p.width * 10, height: p.height * 10 });
    expect(paintedRungs([{ id: 'n', lod: LADDER }], { drawnPose })).toEqual({ n: 'full' });
  });

  it('keeps a coarser rung its full paint would cull', () => {
    const paintBounds = () => ({ x: 1000, y: 1000, width: 1, height: 1 });
    expect(paintedRungs([{ id: 'n', lod: LADDER }], { cull: true, paintBounds })).toEqual({ n: 'box' });
  });

  it('records a node with no pose to a debug sink without throwing', () => {
    const origins: unknown[] = [];
    const sink = { recordBounds: () => {}, recordOrigin: (_id: string, o: unknown) => origins.push(o) };
    const layer = buildSceneLayer<O, Pose>(
      { objects: [{ id: 'n' }], toPose: () => undefined as never, drawOne: () => [] },
      undefined, undefined, () => null,
    );
    expect(() => layer.draw({ getDebug: () => sink }, VIEW, DIMS)).not.toThrow();
    expect(origins).toEqual([{ x: 0, y: 0 }]);
  });
});
