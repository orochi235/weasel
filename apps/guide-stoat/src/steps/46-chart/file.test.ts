import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createScene, encodeSceneDocument, pageRunOf, type RectPose } from '@weasel-js/core';
import { ID, createFirstScene } from './document';
import { openFromFile } from './file';
import { LINK_KEY, LINK_STROKE } from '../36-large/link';
import { STOAT_SCENE as CHAPTER_23_SCENE } from '../23-containers/document';
import type { StoatData as Chapter23Data, StoatLayer as Chapter23Layer } from '../23-containers/model';

const disk = vi.hoisted(() => ({ picks: [] as (() => Promise<unknown>)[] }));
vi.mock('@weasel-js/storage', () => ({
  pickFile: () => (disk.picks.shift() ?? (() => Promise.resolve(null)))(),
  downloadBlob: () => {},
}));

afterEach(() => {
  disk.picks = [];
});

it("opens a Chapter 23 save with its links drawn as this chapter's, and drops one to a box the file lacks", async () => {
  const earlier = createScene<Chapter23Data, Chapter23Layer, RectPose>(CHAPTER_23_SCENE);
  // Chapter 23 puts a link at the top of the tree, with the two boxes it joins and a line across its pose.
  const link = (id: string, from: string, to: string) => earlier.add({
    id: asNodeId(id), kind: 'mark', layer: 'boxes', index: 0, pose: { x: 0, y: 0, width: 50, height: 50 },
    data: { role: 'link', from: asNodeId(from), to: asNodeId(to), rising: false },
  });
  link('near', ID.start, ID.work);
  link('across', ID.start, ID.later);
  link('broken', ID.start, 'gone');
  const file = new File([JSON.stringify(encodeSceneDocument(earlier))], 'chapter-23.json');
  disk.picks.push(() => Promise.resolve(file));
  const scene = createFirstScene();
  expect(await openFromFile(scene)).toEqual({ loaded: true, status: 'Opened chapter-23.json, history mismatched' });
  const upgraded = { data: { role: 'link', stroke: LINK_STROKE } };
  expect(scene.get(asNodeId('near'))).toMatchObject({ ...upgraded, parent: ID.page1, dependsOn: [ID.start, ID.work] });
  expect(scene.get(asNodeId('across'))).toMatchObject({ ...upgraded, parent: pageRunOf(scene), dependsOn: [ID.start, ID.later] });
  expect(scene.toJSON().nodes.find((node) => node.id === 'near')).toMatchObject({ derivePathKey: LINK_KEY, derivePoseKey: LINK_KEY });
  expect(scene.get(asNodeId('broken'))).toBeUndefined();
  // Drawn from its boxes: the path runs between them, wherever the link's saved pose was.
  expect(scene.get(asNodeId('near'))?.derivePath).toBeTypeOf('function');
});
