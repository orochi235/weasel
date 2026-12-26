import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createScene, encodeSceneDocument, pageRunOf, type RectPose } from '@weasel-js/core';
import { ID, createBlankScene, createFirstScene } from './document';
import { dropOpens, openFromFile } from './file';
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

/** Queues a picker for the next Open: it hands back a file once `choose` is called, or nothing on `cancel`. The
 *  file's text, a save of a blank scene with `boxes` boxes, arrives when `read` is called. */
function queuePicker(name: string, boxes: number) {
  let choose = () => {};
  let cancel = () => {};
  let read = () => {};
  const text = new Promise<string>((resolve) => {
    const saved = createBlankScene();
    for (let i = 0; i < boxes; i++) {
      saved.add({
        id: asNodeId(`${name}-${i}`), kind: 'mark', layer: 'boxes', pose: { x: i * 10, y: 0, width: 10, height: 10 },
        data: { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } },
      });
    }
    read = () => resolve(JSON.stringify(encodeSceneDocument(saved)));
  });
  const picked = new Promise<unknown>((resolve) => {
    choose = () => resolve({ name, text: () => text });
    cancel = () => resolve(null);
  });
  disk.picks.push(() => picked);
  return { choose, cancel, read };
}

const holds = (scene: ReturnType<typeof createFirstScene>, name: string) => scene.get(asNodeId(`${name}-0`)) !== undefined;
const flush = () => new Promise((done) => setTimeout(done, 0));

it('gives up on an Open whose picker was still up when New ran', async () => {
  const scene = createFirstScene();
  const picker = queuePicker('old', 1);
  const open = openFromFile(scene);
  dropOpens(scene);
  picker.choose();
  picker.read();
  expect(await open).toBeNull();
  expect(holds(scene, 'old')).toBe(false);
});

it('gives up on an Open whose file was still being read when New ran', async () => {
  const scene = createFirstScene();
  const picker = queuePicker('old', 1);
  const open = openFromFile(scene);
  picker.choose();
  await flush();
  dropOpens(scene);
  picker.read();
  expect(await open).toBeNull();
  expect(holds(scene, 'old')).toBe(false);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = createFirstScene();
  const first = queuePicker('first', 1);
  const second = queuePicker('second', 1);
  const opening = openFromFile(scene);
  const other = openFromFile(scene);
  second.cancel();
  expect(await other).toEqual({ loaded: false, status: 'Nothing opened' });
  first.choose();
  first.read();
  expect(await opening).toMatchObject({ loaded: true });
  expect(holds(scene, 'first')).toBe(true);
});

it('gives up on an Open whose picker was still up when a second Open chose its file and loaded', async () => {
  const scene = createFirstScene();
  const first = queuePicker('first', 1);
  const second = queuePicker('second', 1);
  const opening = openFromFile(scene);
  const other = openFromFile(scene);
  second.choose();
  second.read();
  expect(await other).toMatchObject({ loaded: true });
  first.choose();
  first.read();
  expect(await opening).toBeNull();
  expect(holds(scene, 'second')).toBe(true);
  expect(holds(scene, 'first')).toBe(false);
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
