import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose, type SnapCollect } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boxCenters } from './centers';
import type { StoatData, StoatLayer } from '../18-picking/model';

const [NEAR, FAR] = ['near', 'far'].map(asNodeId);

/** The centers offered to a pointer at `at`, reaching 24 units, where a release would link what `boxAt` answers. */
function offered(at: { x: number; y: number }, boxAt: (at: { x: number; y: number }) => NodeId | null) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const data = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
  scene.add({ id: NEAR, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 100, height: 100 }, data });
  scene.add({ id: FAR, kind: 'mark', layer: 'boxes', pose: { x: 300, y: 0, width: 100, height: 100 }, data });
  const query = {
    gesture: 'point', probes: [{ id: 'pointer', at, role: 'pointer' }], exclude: [], scene,
    drawnBox: (id: NodeId) => scene.get(id)!.pose,
    inReach: (probe: { at: { x: number; y: number } }, to: { x: number; y: number }) => Math.hypot(probe.at.x - to.x, probe.at.y - to.y) <= 24,
  } as unknown as SnapCollect;
  return [...boxCenters(boxAt).collect!(query)].map((candidate) => (candidate as { locus: { at: unknown } }).locus.at);
}

it('offers a connect drag the center in reach, and only where a release there would link that box', () => {
  const at = { x: 60, y: 60 };
  expect(offered(at, () => NEAR)).toEqual([{ x: 50, y: 50 }]);
  // What the pick answers for a hidden or locked box, and for one whose center another box covers.
  expect(offered(at, () => null)).toEqual([]);
  expect(offered(at, () => FAR)).toEqual([]);
});
