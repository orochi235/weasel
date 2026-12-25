import { asNodeId, createScene, type RectPose, type Scene } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';

/** A scene, whatever its nodes hold. */
type AnyScene = Scene<unknown, string>;

/** What every step's `edits.ts` says of its two commands: `true`, or why not (steps 6 to 8 say only `false`). */
interface StepEdits {
  canAddBox(scene: AnyScene): boolean | string;
  addBox(scene: AnyScene): void;
  canRecolor(scene: AnyScene): boolean | string;
  recolor(scene: AnyScene): void;
}
const STEPS = Object.entries(import.meta.glob<StepEdits>('./*/edits.ts', { eager: true }))
  .map(([path, edits]): [string, StepEdits] => [path.split('/')[1]!, edits]);
/** The steps whose "Add box" puts the box in a lane. */
const LANE_STEPS = STEPS.filter(([step]) => Number(step.slice(0, 2)) >= 23);

const [PAGE, LANE, FIRST, SECOND] = ['page', 'lane', 'first', 'second'].map(asNodeId) as [never, never, never, never];
const pose: RectPose = { x: 0, y: 0, width: 120, height: 80 };
const box = (color: string) => ({ role: 'box', fill: { paint: { color } }, stroke: { paint: { color: '#000' }, width: 1 } });

/** A lane and a box in one group, and a box outside it. */
function sceneOf(): AnyScene {
  const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({ id: PAGE, kind: 'group', layer: 'boxes', pose, data: { role: 'group' } });
  scene.add({ id: LANE, parent: PAGE, kind: 'mark', layer: 'boxes', pose, data: { role: 'lane' } });
  scene.add({ id: FIRST, kind: 'mark', layer: 'boxes', pose, data: box('#111') });
  scene.add({ id: SECOND, parent: PAGE, kind: 'mark', layer: 'boxes', pose, data: box('#222') });
  return scene;
}

type Lock = [string, (scene: AnyScene) => void];
const LAYER: Lock = ['the layer', (scene) => scene.setLayerLocked('boxes', true)];

/** Runs `run` on a scene with `lock` on: `can` goes from `true` to a refusal, and nothing is edited. */
function expectRefused([, lock]: Lock, can: (scene: AnyScene) => boolean | string, run: (scene: AnyScene) => void) {
  const scene = sceneOf();
  expect(can(scene)).toBe(true);
  lock(scene);
  expect(can(scene)).not.toBe(true);
  const before = scene.historyEntries().length;
  run(scene);
  expect(scene.historyEntries()).toHaveLength(before);
}

describe.each(STEPS)('%s', (_step, { canAddBox, addBox, canRecolor, recolor }) => {
  it.each<Lock>([
    ['a box', (scene) => scene.setLocked(FIRST, true)],
    ['a box\'s group', (scene) => scene.setLocked(PAGE, true)],
    LAYER,
  ])('refuses Recolor with %s locked', (...lock) => expectRefused(lock, canRecolor, recolor));
  it('refuses Add box with the layer locked', () => expectRefused(LAYER, canAddBox, addBox));
});

describe.each(LANE_STEPS)('%s', (_step, { canAddBox, addBox }) => {
  it.each<Lock>([
    ['the lane', (scene) => scene.setLocked(LANE, true)],
    ['the group it is in', (scene) => scene.setLocked(PAGE, true)],
  ])('refuses Add box with %s locked', (...lock) => expectRefused(lock, canAddBox, addBox));
  it('refuses Add box with the lane full', () => {
    const fill: Lock = ['the lane', (scene) => { for (let i = 0; i < 4; i++) addBox(scene); }];
    expectRefused(fill, canAddBox, addBox);
  });
});
