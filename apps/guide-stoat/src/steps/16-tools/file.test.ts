import { afterEach, expect, it, vi } from 'vitest';
import { createScene, encodeSceneDocument, type RectPose } from '@weasel-js/core';
import type { StoatData } from './drawBox';
import { openFromFile } from './file';
import type { StoatLayer } from './Stoat';

const picked = vi.hoisted(() => ({ file: null as File | null }));
vi.mock('@weasel-js/storage', () => ({ pickFile: () => Promise.resolve(picked.file), downloadBlob: () => {} }));

afterEach(() => {
  picked.file = null;
});

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;

it('reports a document that loaded with a history it could not restore as opened', async () => {
  const saved = sceneOf();
  const id = saved.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  saved.remove(id);
  const doc = JSON.parse(JSON.stringify(encodeSceneDocument(saved))) as {
    history: { history: { undoStack: { baseOps: { args?: unknown }[] }[] } };
  };
  delete doc.history.history.undoStack[0].baseOps[0].args;
  picked.file = new File([JSON.stringify(doc)], 'broken-history.json');
  const scene = sceneOf();
  scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  const status = await openFromFile(scene);
  expect(scene.renderOrderNodes()).toHaveLength(0);
  expect(status).toMatch(/^Opened broken-history\.json, without its history: /);
});
