import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose, type SnapCollect } from '@weasel-js/core';
import { BOX_CENTERS } from './centers';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

const LOOSE = asNodeId('loose');
const GROUP = asNodeId('group');
const MEMBER = asNodeId('member');

/** A box on its own, and one in a group. */
function sceneOf() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const data = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
  scene.add({ id: LOOSE, kind: 'mark', layer: 'boxes', pose, data });
  scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose, data: { role: 'group' } });
  scene.add({ id: MEMBER, parent: GROUP, kind: 'mark', layer: 'boxes', pose, data });
  return scene;
}

/** The boxes whose centers a connect drag is offered, with every box in reach. */
function offered(scene: ReturnType<typeof sceneOf>): string[] {
  const measured: string[] = [];
  const query = {
    gesture: 'point', probes: [{ id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' }], exclude: [], scene,
    drawnBox: (id: string) => {
      measured.push(id);
      return { x: 0, y: 0, width: 10, height: 10 };
    },
    inReach: () => true,
  } as unknown as SnapCollect;
  expect([...BOX_CENTERS.collect!(query)]).toHaveLength(measured.length);
  return measured;
}

it.each<[string, (scene: ReturnType<typeof sceneOf>) => void, string[]]>([
  ['every box', () => {}, [LOOSE, MEMBER]],
  ['no hidden box', (scene) => scene.setHidden(LOOSE, true), [MEMBER]],
  ['no locked box', (scene) => scene.setLocked(LOOSE, true), [MEMBER]],
  ['no box in a hidden group', (scene) => scene.setHidden(GROUP, true), [LOOSE]],
  ['no box in a locked group', (scene) => scene.setLocked(GROUP, true), [LOOSE]],
  ['no box on a locked layer', (scene) => scene.setLayerLocked('boxes', true), []],
])('offers a connect drag the center of %s', (_name, change, want) => {
  const scene = sceneOf();
  change(scene);
  expect(offered(scene)).toEqual(want);
});
