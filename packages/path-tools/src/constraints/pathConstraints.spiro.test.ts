import { expect, it } from 'vitest';
import type { PathConstraint } from '@weasel-js/geom';
import { asNodeId, createScene, IDENTITY_POSE_COMPOSITION } from '@weasel-js/core';
import { spiroExtension } from '../spiro/spiroRepresentation';
import { spiroNodeData } from '../spiro/spiroShape';
import { constraintConflictsOf } from './pathConstraints';

it('judges a spiro\'s constraints on the control points path edit numbers them by', () => {
  const { path, representation } = spiroNodeData([{
    points: [{ x: 0, y: 0, kind: 'smooth' }, { x: 60, y: 40, kind: 'smooth' }, { x: 120, y: 0, kind: 'smooth' }],
    closed: false,
  }]);
  // The first and last control points are level; the drawn curve's anchor 2 is not its last.
  const constraints: PathConstraint[] = [{ kind: 'horizontal', segment: [0, 2] }];
  const scene = createScene<object, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const id = asNodeId('spiro');
  scene.add({ id, kind: 'mark', layer: 'main', pose: path, data: { representation, constraints } });
  expect(constraintConflictsOf(scene.get(id) as never, [spiroExtension])).toEqual([]);
});
