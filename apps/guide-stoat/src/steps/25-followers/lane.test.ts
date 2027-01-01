import { expect, it } from 'vitest';
import { asNodeId, childVerdict, copyRefusal, createScene, defaultCommitAdapter, swappable } from '@weasel-js/core';
import { swapOps } from '@weasel-js/editing';
import { STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { addBox } from './edits';
import { LANE_FULL, LANE_SLOTS, laneCanDropInto } from './lane';

const LANE = asNodeId('lane');
const START = asNodeId('start');

/** Stoat's opening document with its lane filled by Add box. */
function fullLane() {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  for (let i = 0; i < LANE_SLOTS; i++) addBox(scene);
  scene.history.clear();
  return scene;
}

it('refuses a box that is not in the scene yet, and takes one while it has room', () => {
  const scene = fullLane();
  const canDropInto = laneCanDropInto(scene as never);
  const inLane = scene.childrenOf(LANE)[1]!;
  expect(copyRefusal(scene as never, [inLane], canDropInto)).toEqual({ container: LANE, reason: LANE_FULL });
  expect(canDropInto(LANE, [], [], [{}])).toEqual({ refuse: LANE_FULL });
  scene.remove(scene.childrenOf(LANE)[0]!);
  expect(copyRefusal(scene as never, [inLane], canDropInto)).toBeNull();
  expect(canDropInto(LANE, [], [], [{ kind: 'group', data: { role: 'group' } }])).toBe(false);
});

it('swaps a box in a full lane for one of its size on the page, as one undo', () => {
  const scene = fullLane();
  const canDropInto = laneCanDropInto(scene as never);
  const inLane = scene.childrenOf(LANE)[1]!;
  expect(childVerdict(scene as never, LANE, [START], canDropInto)).toEqual({ refuse: LANE_FULL });
  expect(swappable(scene as never, inLane, START, { canDropInto })).toBe(true);
  const ops = swapOps(scene as never, inLane, START, { canDropInto } as never);
  expect(ops).not.toBeNull();
  scene.applyBatch(ops!, 'Swap', defaultCommitAdapter(scene as never));
  expect(scene.get(START)?.parent).toBe(LANE);
  expect(scene.get(inLane)?.parent).toBe(asNodeId('page-1'));
  expect(scene.childrenOf(LANE)).toHaveLength(LANE_SLOTS);
  expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Swap']);
  scene.undo();
  expect(scene.get(START)?.parent).toBe(asNodeId('page-1'));
  expect(scene.get(inLane)?.parent).toBe(LANE);
});
