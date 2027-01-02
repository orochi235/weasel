import { expect, it } from 'vitest';
import { adapterPickSource } from '../picking/adapterPickSource';
import { createReachTree } from '../reach/reachTree';
import { BOX_ALL, type ReachSource } from '../reach/reachTypes';
import { buildSceneTree } from './buildSceneTree';

const depth = 15_000;
const ids = Array.from({ length: depth }, (_, i) => String(i));
const childLists = ids.map((_, i) => i + 1 < depth ? [ids[i + 1]!] : []);
const getChildren = (id: string | null) => id === null ? [ids[0]!] : childLists[Number(id)]!;
const adapter = {
  getLayers: () => [{ id: 'main', visible: true }],
  getNode: (id: string) => ({ id, layer: 'main', kind: 'group' }),
  getPose: () => 0,
  getChildren,
};
const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

it('paints a valid deep tree in parent-first order', () => {
  const painted: string[] = [];
  buildSceneTree(adapter, (node) => { painted.push(node.id); return []; }, view);
  expect(painted).toEqual(ids);
});

it('reads a valid deep adapter tree for picking', () => {
  expect(adapterPickSource(adapter).order().map(({ id }) => id)).toEqual(ids);
});

it('indexes and visits a valid deep reach tree', () => {
  const source: ReachSource = {
    dim: 2,
    changesSince: () => ({ token: 0, ids: 'unknown', parents: new Set(), structural: true }),
    childrenOf: getChildren,
    parentOf: (id) => id === '0' ? null : String(Number(id) - 1),
    ownBox: () => BOX_ALL,
    tagsOf: () => 1,
  };
  const tree = createReachTree(source);
  tree.ensure();
  const visited: string[] = [];
  tree.collect({ wanted: 1, regions: [] }, (id) => { visited.push(id); });
  expect(visited).toEqual(ids);
});
