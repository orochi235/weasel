import { expect, it } from 'vitest';
import { asNodeId } from '@weasel-js/core';
import { createRoutingScene as create34, routeLinksWith as write34 } from '../34-lab-pages/routingScene';
import { DEFAULTS } from './route';
import { createRoutingScene as create33, routeLinksWith as write33 } from './routingScene';

it.each([
  ['step 33', create33, write33],
  ['step 34', create34, write34],
])('%s: writes the settings on every link, a copy and a locked one included', (_name, create, write) => {
  const scene = create(DEFAULTS);
  const { kind, layer, pose, data, dependsOn, derivePath, derivePose } = scene.get(asNodeId('a-b'))!;
  scene.add({ kind, layer, pose, data, dependsOn, derivePath, derivePose });
  scene.setLocked(asNodeId('b-c'), true);
  write(scene, { ...DEFAULTS, style: 'straight' });
  const styles = scene.renderOrderNodes().flatMap((n) => (n.data.role === 'link' ? [n.data.route.style] : []));
  expect(styles).toEqual(['straight', 'straight', 'straight']);
  expect(scene.isLocked(asNodeId('b-c'))).toBe(true);
});
