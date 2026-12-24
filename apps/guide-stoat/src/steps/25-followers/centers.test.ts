import { expect, it } from 'vitest';
import { createScene, type SnapCollect } from '@weasel-js/core';
import { BOX_CENTERS } from './centers';
import { ID, STOAT_SCENE } from './document';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;

/** The boxes whose centers a connect drag is offered, every box in reach. */
function offered(scene: StoatScene): string[] {
  const asked: string[] = [];
  const q = {
    gesture: 'point', probes: [{ id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' }], exclude: [], scene,
    drawnBox: (id: string) => {
      asked.push(id);
      return { x: 0, y: 0, width: 10, height: 10 };
    },
    inReach: () => true,
  } as unknown as SnapCollect;
  const count = [...BOX_CENTERS.collect!(q)].length;
  expect(count).toBe(asked.length);
  return asked;
}

it.each<[string, (scene: StoatScene) => void, string[]]>([
  ['every box', () => {}, ['start', 'work', 'done', 'later']],
  ['no hidden box', (scene) => scene.setHidden(ID.work, true), ['start', 'done', 'later']],
  ['no locked box', (scene) => scene.setLocked(ID.work, true), ['start', 'done', 'later']],
  ['no box in a hidden group', (scene) => scene.setHidden(ID.group, true), ['start', 'later']],
  ['no box in a locked group', (scene) => scene.setLocked(ID.group, true), ['start', 'later']],
  ['no box on a hidden layer', (scene) => scene.setLayerVisible('boxes', false), []],
])('offers a connect drag the center of %s', (_name, change, want) => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  change(scene);
  expect(offered(scene)).toEqual(want);
});
