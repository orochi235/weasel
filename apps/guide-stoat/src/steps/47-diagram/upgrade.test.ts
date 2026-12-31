import { afterEach, expect, it, vi } from 'vitest';
import { encodeSceneDocument, followerHome } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { diagramEdgeOf } from '@weasel-js/diagram';
import { ID as EARLIER_ID, createFirstScene as createChapter46Scene } from '../46-chart/document';
import { LINK_STROKE, linkPath, linkPose } from '../36-large/link';
import { createFirstScene } from './document';
import { openFromFile } from './file';
import { largeBoxId } from './large';
import { withDiagramParts } from './upgrade';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(), pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));

afterEach(() => {
  disk.picks = [];
});

type Chapter46Scene = ReturnType<typeof createChapter46Scene>;

/** Chapter 46's Connect: a link between two boxes, kept where the kit keeps a follower. */
function link(scene: Chapter46Scene, from: NodeId, to: NodeId): NodeId {
  const dependsOn = [from, to];
  return scene.add({
    kind: 'mark', layer: 'boxes', parent: followerHome(scene, { dependsOn }), dependsOn,
    derivePath: linkPath, derivePose: linkPose, pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { role: 'link', stroke: LINK_STROKE },
  });
}

/** Opens a file holding `saved`'s document in a Chapter 47 scene. */
async function open(saved: Parameters<typeof encodeSceneDocument>[0]) {
  disk.picks.push({ name: 'earlier.json', text: () => Promise.resolve(JSON.stringify(encodeSceneDocument(saved))) });
  const scene = createFirstScene();
  const opened = await openFromFile(scene);
  return { scene, opened };
}

const traitOf = (scene: ReturnType<typeof createFirstScene>, id: NodeId) => (
  (scene.get(id)?.data as { diagram?: unknown } | undefined)?.diagram
);

it('opens an untouched Chapter 46 document with its boxes ready to connect', async () => {
  const { scene, opened } = await open(createChapter46Scene());
  expect(opened?.loaded).toBe(true);
  for (const id of [EARLIER_ID.start, EARLIER_ID.work, EARLIER_ID.done, EARLIER_ID.later]) {
    expect(traitOf(scene, id)).toEqual({});
  }
});

it.each([
  ['between two boxes on a page', EARLIER_ID.start, EARLIER_ID.work],
  ['between boxes on two pages', EARLIER_ID.start, EARLIER_ID.later],
])('opens a Chapter 46 link %s as a connector between the same boxes', async (_, from, to) => {
  const saved = createChapter46Scene();
  let id = '' as NodeId;
  saved.batch('Connect', () => { id = link(saved, from, to); });
  const parent = saved.get(id)!.parent;
  const { scene, opened } = await open(saved);
  expect(opened?.loaded).toBe(true);
  const connector = scene.get(id)!;
  expect(connector.parent).toBe(parent);
  expect(connector.dependsOn).toEqual([from, to]);
  expect(connector.derivePose).toBeUndefined();
  expect(diagramEdgeOf(connector)).toMatchObject({ from: {}, to: {}, router: 'avoid' });
  expect((connector.data as { stroke?: unknown }).stroke).toEqual(LINK_STROKE);
});

it("leaves a saved large document's boxes without the trait, and gives one to any other box", () => {
  const box = { role: 'box', fill: {}, stroke: { width: 1 } };
  const saved = { nodes: [{ id: largeBoxId(1, 0, 0), data: box }, { id: 'drawn', data: box }] };
  const [large, drawn] = withDiagramParts(saved).nodes;
  expect((large!.data as { diagram?: unknown }).diagram).toBeUndefined();
  expect((drawn!.data as { diagram?: unknown }).diagram).toEqual({});
});
