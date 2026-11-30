import { describe, expect, it } from 'vitest';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { pagedSceneForTests as pagedScene, PAGE_AForTests as PAGE_A, ON_PAGEForTests as ON_PAGE } from '@weasel-js/core/test-seams';
import type { NodeId } from '@weasel-js/core';
import { groupAction } from './group';
import { makeBooleanGroupAction } from '../pathfinder/booleanGroupAction';

function pageAndTwoShapes() {
  const { scene } = pagedScene();
  const other = scene.add({ kind: 'mark', layer: 'ink', parent: PAGE_A, pose: { x: 10, y: 10, width: 20, height: 10 }, data: {} });
  let current: NodeId[] = [PAGE_A, ON_PAGE, other];
  const operands = { get: () => [...current], set: (next: NodeId[]) => { current = [...next]; } };
  const pageParent = scene.get(PAGE_A)!.parent ?? null;
  return { scene, other, pageParent, deps: { scene, operands, applyOps: undefined } as never, made: () => current[0]! };
}

describe('grouping a selection that holds a page and shapes on it', () => {
  for (const action of [groupAction, makeBooleanGroupAction]) {
    it(`${action.id} groups the shapes and leaves the page where it is`, () => {
      const rig = pageAndTwoShapes();
      expect(action.enabled!(rig.deps)).toBe(true);
      (action.invoker as ImmediateInvoker).run(rig.deps, undefined as never);
      const made = rig.made();
      expect(made).not.toBe(PAGE_A);
      expect([...rig.scene.childrenOf(made)].sort()).toEqual([ON_PAGE, rig.other].sort());
      expect(rig.scene.get(PAGE_A)!.parent ?? null).toBe(rig.pageParent);
    });
  }
});
