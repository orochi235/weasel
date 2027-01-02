import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { View } from 'core/viewport/view';
import { buildSceneLayers, type WiredSceneSlot } from './buildSceneLayer';
import type { HierarchicalAdapter } from './buildSceneTree';
import { drawOne, paintBounds, xsIn } from '../sceneView/tiledView.fixture';

const view: View = { x: 256, y: 0, scale: { x: 1, y: 1 } };
const dims = { width: 64, height: 64, dpr: 1 };
const node = { id: 'node', layer: 'main', kind: 'mark' };
const pose = { x: 0, y: 0, width: 10, height: 10 };
const adapter: HierarchicalAdapter<typeof node, typeof pose> = {
  getLayers: () => [{ id: 'main', visible: true }],
  getNode: () => node,
  getChildren: (parent) => parent === null ? [node.id] : [],
  getPose: () => pose,
};

const bareCfg = { drawOne, paintBounds, tiles: { main: {} } };
const layerFor = (cfg: WiredSceneSlot<typeof node, typeof pose>) =>
  buildSceneLayers(cfg, adapter, undefined, () => null)[0]!.layer;

describe('scene tile post-processing', () => {
  const postProcess: WiredSceneSlot<typeof node, typeof pose>['postProcess'] = (children) =>
    [{ kind: 'group', transform: mat3.fromAffine([1, 0, 0, 1, 256, 0]), children }];

  it('hands all authored commands to the processor during a destination tile bake', () => {
    const layer = layerFor({ ...bareCfg, postProcess });
    expect(xsIn(layer.draw(undefined, view, { ...dims, bake: true }))).toEqual([0]);
  });

  it('uses global scene damage and skips implicit floor bounds', () => {
    const boxes = [[0, 0, 10, 10]] as const;
    const layer = layerFor({
      ...bareCfg, postProcess,
      tileSourceFor: () => ({ bounds: () => boxes[0], damage: { since: () => boxes } }),
    });
    expect(layer.tiles?.bounds?.() ?? null).toBeNull();
    expect(layer.tiles?.damage?.since()).toBe('all');
  });

  it.each([false, true])('keeps proposal coverage alongside custom regions (post-process: %s)', (process) => {
    const boxes = [[10, 10, 20, 20]] as const;
    const layer = layerFor({
      ...bareCfg, ...(process ? { postProcess } : {}),
      tiles: { main: { over: () => boxes } },
      proposed: () => ({
        has: (id) => id === node.id, crossesPlanes: () => false,
        over: (base) => base, only: () => (_parent, children) => children,
        keeping: (prune) => prune,
      }),
    });
    const overlay = layer.tiles?.over?.(view, dims);
    if (process) expect(overlay).toBe('all');
    else expect(overlay).toEqual([...boxes, [-1, -1, 11, 11]]);
  });
});

it('keys bare tiles by the painter and hidden membership', () => {
  const hidden = new Set<string>();
  const build = (cfg: typeof bareCfg) => buildSceneLayers(cfg, adapter, undefined, () => hidden)[0]!.layer;
  const layer = build(bareCfg);
  const changed = build({ ...bareCfg, drawOne: (node, pose) => drawOne(node, { ...pose, x: 10 }) });
  const deps = (current: typeof layer) => current.deps?.(undefined, view, dims);
  const before = deps(layer);
  expect(deps(changed)).not.toEqual(before);
  hidden.add(node.id);
  expect(deps(layer)).not.toEqual(before);
  hidden.clear();
  expect(deps(layer)).toEqual(before);
});
