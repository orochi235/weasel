import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { PATH_EDIT } from '@weasel-js/modes';
import { expect, it } from 'vitest';
import { INITIAL, type PathData } from './document';
import { entryTargetFor } from './modeDefs';

it('enters path edit on one selected path, and on no group', () => {
  const scene = createScene<PathData, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  // The kit's group action gives a group empty data when the canvas makes none for it.
  const group = scene.add({ kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} as PathData });
  const target = (...ids: string[]) => entryTargetFor(PATH_EDIT.id, ids.flatMap((id) => scene.get(asNodeId(id)) ?? []));
  for (const { id } of INITIAL) expect(target(id)).toBe(id);
  expect(target(group)).toBeUndefined();
  expect(target('start', 'end')).toBeUndefined();
  expect(target()).toBeUndefined();
});
