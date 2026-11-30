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

describe("buildSceneLayer's objects path", () => {
});
