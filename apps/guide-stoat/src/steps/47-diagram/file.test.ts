import { afterEach, expect, it, vi } from 'vitest';
import { encodeSceneDocument } from '@weasel-js/core';
import { ID, createFirstScene, loadFirstDocument } from './document';
import { dropOpens, openFromFile } from './file';

/** The pickers opened, in order: each settles with a file, or nothing, when the test says. */
const disk = vi.hoisted(() => ({ pickers: [] as ((file: unknown) => void)[] }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: () => new Promise((resolve) => { disk.pickers.push(resolve); }),
}));

afterEach(() => {
  disk.pickers = [];
});

/** A file of the opening document with Start moved to `x`, whose text arrives when `read` is called. */
function fileOf(name: string, x: number) {
  let read = () => {};
  const saved = createFirstScene();
  saved.batch('Move', () => saved.setPose(ID.start, { ...saved.get(ID.start)!.pose, x }));
  const text = new Promise<string>((resolve) => { read = () => resolve(JSON.stringify(encodeSceneDocument(saved))); });
  return { file: { name, text: () => text }, read };
}

const startX = (scene: ReturnType<typeof createFirstScene>) => scene.get(ID.start)!.pose.x;
/** Lets the promises queued so far settle. */
const settle = () => new Promise((done) => setTimeout(done, 0));

/** Stoat's New: drop the Opens still waiting, then load the opening document. */
const newDocument = (scene: ReturnType<typeof createFirstScene>) => { dropOpens(scene); loadFirstDocument(scene); };

it('gives way to New run while its picker is still open', async () => {
  const scene = createFirstScene();
  const open = openFromFile(scene);
  newDocument(scene);
  const chosen = fileOf('late.json', 300);
  disk.pickers[0]!(chosen.file);
  chosen.read();
  expect(await open).toBeNull();
  expect(startX(scene)).toBe(40);
});

it('gives way to a document put in place while its file is being read', async () => {
  const scene = createFirstScene();
  const open = openFromFile(scene);
  const chosen = fileOf('late.json', 300);
  disk.pickers[0]!(chosen.file);
  await settle();
  // Open large document drops the Opens the same way New does.
  newDocument(scene);
  chosen.read();
  expect(await open).toBeNull();
  expect(startX(scene)).toBe(40);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = createFirstScene();
  const first = openFromFile(scene);
  const second = openFromFile(scene);
  disk.pickers[1]!(null);
  expect(await second).toEqual({ loaded: false, status: 'Nothing opened' });
  const chosen = fileOf('first.json', 300);
  disk.pickers[0]!(chosen.file);
  chosen.read();
  expect((await first)?.loaded).toBe(true);
  expect(startX(scene)).toBe(300);
});

it('gives way to a second Open that loaded while its picker was still open', async () => {
  const scene = createFirstScene();
  const first = openFromFile(scene);
  const second = openFromFile(scene);
  const later = fileOf('second.json', 200);
  disk.pickers[1]!(later.file);
  later.read();
  expect((await second)?.loaded).toBe(true);
  const earlier = fileOf('first.json', 300);
  disk.pickers[0]!(earlier.file);
  earlier.read();
  expect(await first).toBeNull();
  expect(startX(scene)).toBe(200);
});
