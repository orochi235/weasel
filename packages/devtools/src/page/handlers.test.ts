/** What `answer` hands back for records that are plain data by contract: every item, however many. */
import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { answer } from './handlers';
import type { DevtoolsNodeSummary } from './protocol';
import type { DevtoolsRoot } from './root';

const many = (n: number) => Array.from({ length: n }, (_, i) => ({ actionId: `a${i}`, routes: [], specificity: [0, 0, 0, 0] }));

function rootWith(record: unknown, frame: unknown): DevtoolsRoot {
  const ring = { since: () => ({ entries: [record], cursor: 1 }), live: () => null };
  return { source: { trace: ring, coords: ring, frame: () => frame } } as unknown as DevtoolsRoot;
}

it('hands back every candidate of a trace record, past the serializer default cap', () => {
  const root = rootWith({ matched: many(150) }, null);
  const slice = answer(root, { type: 'get-trace', cursor: 0 } as never, () => {}) as { entries: { matched: unknown[] }[] };
  expect(slice.entries[0]!.matched).toHaveLength(150);
  expect(slice.entries[0]!.matched.at(-1)).toMatchObject({ actionId: 'a149' });
});

it('hands back every render layer of a frame', () => {
  const layers = Array.from({ length: 120 }, (_, i) => ({ id: `l${i}`, drawCalls: 1, ms: 0.1 }));
  const frame = answer(rootWith(null, { paintMs: 1, drawCalls: 120, layers }), { type: 'get-frame' } as never, () => {});
  expect((frame as { layers: unknown[] }).layers).toHaveLength(120);
});

it('reports a node hidden or locked through an ancestor or its layer, its pickability as its own', () => {
  const scene = createScene<unknown, string>({
    systemLayers: [{ id: 'main' }, { id: 'off', visible: false }, { id: 'held' }],
  });
  const pose = { x: 0, y: 0, width: 1, height: 1 };
  const node = (layer: string, parent?: string) =>
    scene.add({ kind: 'mark', layer, pose, data: {}, ...(parent ? { parent } : {}) } as never);
  const hiddenGroup = scene.add({ kind: 'group', layer: 'main', pose, data: {}, children: [] } as never);
  const lockedGroup = scene.add({ kind: 'group', layer: 'main', pose, data: {}, children: [] } as never);
  const underHidden = node('main', hiddenGroup), underLocked = node('main', lockedGroup);
  const onOff = node('off'), onHeld = node('held');
  scene.setHidden(hiddenGroup as never, true);
  scene.setLocked(lockedGroup as never, true);
  scene.setLayerLocked('held', true);
  const root = { source: { scene: () => scene } } as unknown as DevtoolsRoot;
  const read = (id: string) => answer(root, { type: 'get-node', nodeId: id } as never, () => {}) as DevtoolsNodeSummary;
  expect(read(underHidden)).toMatchObject({ hidden: true, locked: false, pickable: true });
  expect(read(underLocked)).toMatchObject({ hidden: false, locked: true });
  expect(read(onOff)).toMatchObject({ hidden: true, locked: false });
  expect(read(onHeld)).toMatchObject({ hidden: false, locked: true });
  const rows = answer(root, { type: 'get-children', nodeId: hiddenGroup } as never, () => {}) as DevtoolsNodeSummary[];
  expect(rows[0]).toMatchObject({ id: underHidden, hidden: true });
});
