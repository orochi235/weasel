import { expect, it } from 'vitest';
import { composedReads } from './adapterWorldPose';

it('reads dependencies under the parent that actually lists them', () => {
  const reads = composedReads<number>({
    getNode: () => ({ parent: null }),
    getPose: (id) => id === 'group' ? 100 : 10,
    getChildren: (id) => id === null ? ['group'] : id === 'group' ? ['child'] : [],
    composePose: (parent, child) => parent + child,
  }, (id) => id === 'group' ? 100 : 10);
  expect(reads.getWorldPose?.('child')).toBe(110);
});

it.each([false, true])('keeps a fixed child out of the scroll frame (envelope: %s)', (envelope) => {
  const parents = new Map([['group', null], ['envelope', 'group'], ['child', envelope ? 'envelope' : 'group']]);
  const poseOf = (id: string) => id === 'group' ? 100 : 10;
  const reads = composedReads<number>({
    getNode: (id) => id === 'child' ? { scrollWithParent: false } : id === 'envelope'
      ? { dependsOn: 'children', derivePose: () => 10 } : {},
    getPose: poseOf,
    getChildren: (id) => [...parents].filter(([, parent]) => parent === id).map(([child]) => child),
    getParent: (id) => parents.get(id) ?? null,
    composePose: (parent, child) => parent + child,
    childFrame: (_id, world) => world - 50,
  }, poseOf);
  expect(reads.getWorldPose?.('child')).toBe(110);
});
