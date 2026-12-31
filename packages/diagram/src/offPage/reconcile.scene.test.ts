import { describe, expect, it } from 'vitest';
import { derivedPose, renamePage, sceneToAdapter } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { reparent } from '@weasel-js/core/ops';
import { EDGE_DERIVE_PATH } from '../edge';
import { diagramScene } from '../fromData';
import type { DiagramEdge } from '../edgeTrait';
import { offPageOps, installOffPageMarkers } from './install';
import { offPageTargetOf } from './follow';
import { offPageTagSize } from './tag';
import { dragTo, pagedScene, PAGES, type PagedScene } from './pagedFixture';

const LOOK = { style: { fontFamily: 'sans-serif', fontSize: 10 }, fill: '#111111', background: '#ffffff' };

const box = (id: string, x: number) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y: 20, width: 40, height: 30 }, data: { diagram: {} } });

const connector = (id: string, from: string, to: string) => ({
  id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: {}, to: {} } }, dependsOn: [from as never, to as never], derivePath: EDGE_DERIVE_PATH,
});

/** `ab` from `a` on page 1 to `b` on page 2, split, with both tags. */
function split(extra: readonly unknown[] = [], layers: readonly string[] = []) {
  const scene = pagedScene([box('a', 20), box('b', 120), connector('ab', 'a', 'b'), ...extra], layers);
  installOffPageMarkers(scene, { look: () => LOOK });
  dragTo(scene, 'b', 300);
  return scene;
}

const get = (scene: PagedScene, id: string) => scene.get(id as NodeId);
const trait = (scene: PagedScene, id = 'ab') => (get(scene, id)!.data as { diagram: DiagramEdge }).diagram;
const tagsOf = (scene: PagedScene, edge: string) => scene.renderOrderNodes().filter((n) =>
  (n.data as { diagram?: { offPageTag?: unknown } } | undefined)?.diagram?.offPageTag !== undefined && n.dependsOn?.[0] === edge);

describe('off-page tags as a set', () => {
  it('never retexts or deletes a node that only sits at a tag id, and tags under a free id instead', () => {
    const stranger = { ...box('ab/offpage-from', 20), data: { text: 'mine' } };
    const scene = pagedScene([box('a', 20), box('b', 120), connector('ab', 'a', 'b'), stranger]);
    installOffPageMarkers(scene, { look: () => LOOK });
    dragTo(scene, 'b', 300);
    expect(get(scene, 'ab/offpage-from')!.data).toEqual({ text: 'mine' });
    expect(tagsOf(scene, 'ab').map((n) => n.id).sort()).toEqual(['ab/offpage-from-2', 'ab/offpage-to']);
    dragTo(scene, 'b', 120);
    expect(get(scene, 'ab/offpage-from')!.data).toEqual({ text: 'mine' });
    expect(tagsOf(scene, 'ab')).toEqual([]);
  });

  it('adopts a tag that names another connector but depends on this one, as a copy does', () => {
    const scene = split();
    const tag = get(scene, 'ab/offpage-to')!;
    scene.update(tag.id, { data: { ...(tag.data as object), diagram: { offPageTag: { edge: 'elsewhere', end: 'to' } } } });
    expect((get(scene, 'ab/offpage-to')!.data as { diagram: { offPageTag: { edge: string } } }).diagram.offPageTag.edge).toBe('ab');
    expect(tagsOf(scene, 'ab')).toHaveLength(2);
  });

  it('deletes the tags of a connector whose diagram trait is cleared', () => {
    const scene = split();
    scene.update('ab' as NodeId, { data: {} });
    expect(tagsOf(scene, 'ab')).toEqual([]);
  });

  it('joins a connector that loses an end, freeing its ref, in one undo entry', () => {
    const scene = split([box('c', 30), box('d', 320), connector('cd', 'c', 'd')]);
    const depth = scene.historyEntries().length;
    scene.batch('Retarget', () => {
      scene.setDependsOn('ab' as NodeId, ['a'] as never);
      dragTo(scene, 'd', 330);
    });
    expect(trait(scene).offPage).toBeUndefined();
    expect(tagsOf(scene, 'ab')).toEqual([]);
    expect(trait(scene, 'cd').offPage?.ref).toBe('A');
    expect(scene.historyEntries().length).toBe(depth + 1);
    scene.undo();
    expect(trait(scene).offPage?.ref).toBe('A');
    expect(tagsOf(scene, 'ab')).toHaveLength(2);
  });

  it('runs for \'all\' over a connector missing an end and a tag whose connector is gone', () => {
    const scene = split();
    scene.untracked(() => {
      scene.setDependsOn('ab' as NodeId, ['a'] as never);
      scene.add({ ...box('orphan', 20), data: { diagram: { offPageTag: { edge: 'gone', end: 'from' } } }, dependsOn: ['b'] } as never);
    });
    scene.applyBatch(offPageOps(scene, 'all', { look: () => LOOK }), 'Off-page', sceneToAdapter(scene));
    expect(trait(scene).offPage).toBeUndefined();
    expect(tagsOf(scene, 'ab')).toEqual([]);
    expect(get(scene, 'orphan')).toBeUndefined();
  });

  it('moves the tags to the connector\'s layer', () => {
    const scene = split([], ['wires']);
    scene.setLayer('ab' as NodeId, 'wires' as never);
    expect(tagsOf(scene, 'ab').map((n) => n.layer)).toEqual(['wires', 'wires']);
  });

  it('hides and shows the tags with the connector', () => {
    const scene = split();
    scene.setHidden('ab' as NodeId, true);
    expect(tagsOf(scene, 'ab').map((n) => n.hidden)).toEqual([true, true]);
    scene.setHidden('ab' as NodeId, false);
    expect(tagsOf(scene, 'ab').map((n) => n.hidden === true)).toEqual([false, false]);
  });

  it('retexts a tag on a rename without touching its paints, face, or padding', () => {
    const scene = split();
    const id = 'ab/offpage-from' as NodeId;
    const gradient = { kind: 'linear', stops: [{ at: 0, color: '#ff0000' }, { at: 1, color: '#0000ff' }] };
    const authored = { ...(get(scene, id)!.data as { style: unknown }), fill: { paint: { color: '#123456' }, opacity: 0.5 }, background: { paint: gradient }, padding: 6 };
    scene.update(id, { data: authored });
    renamePage(scene, 'p2', 'Appendix');
    const data = get(scene, id)!.data as Record<string, unknown>;
    expect(data.text).toBe('Appendix · A');
    expect(data.fill).toBe(authored.fill);
    expect(data.background).toBe(authored.background);
    expect(data.style).toBe(authored.style);
    expect(data.padding).toBe(6);
  });

  it('leaves a locked tag of an unlocked connector as it is', () => {
    const scene = split();
    scene.setLocked('ab/offpage-from' as NodeId, true);
    expect(() => renamePage(scene, 'p2', 'Appendix')).not.toThrow();
    expect((get(scene, 'ab/offpage-from')!.data as { text: string }).text).toBe('Page 2 · A');
    expect((get(scene, 'ab/offpage-to')!.data as { text: string }).text).toBe('Page 1 · A');
  });

  it('leads nowhere from a tag whose connector lost its far end', () => {
    const scene = split();
    scene.untracked(() => scene.setDependsOn('ab' as NodeId, ['a'] as never));
    expect(offPageTargetOf(scene as never, 'ab/offpage-from')).toBeNull();
    expect(offPageTargetOf(scene as never, 'ab/offpage-to')).toMatchObject({ node: 'a', page: 'p1' });
  });
});

function placeIn(scene: PagedScene, id: string, toParentId: string): void {
  scene.applyBatch([reparent({ id, fromParentId: get(scene, id)!.parent, toParentId })], 'Reparent', sceneToAdapter(scene));
}

it('splits a connector when its container unlocks', () => {
  const scene = pagedScene([
    box('a', 20), box('b', 120), { ...box('group', 0), kind: 'group' },
    { ...connector('ab', 'a', 'b'), parent: 'group' },
  ]);
  installOffPageMarkers(scene);
  scene.setLocked('group' as NodeId, true);
  placeIn(scene, 'b', 'p2');
  expect(trait(scene).offPage).toBeUndefined();
  scene.setLocked('group' as NodeId, false);
  expect(tagsOf(scene, 'ab')).toHaveLength(2);
});

it.each(['tag', 'container'])('removes a joined connector’s leftover tag when its %s unlocks', (lock) => {
  const scene = split([{ ...box('group', 0), kind: 'group' }]);
  const id = 'ab/offpage-from' as NodeId;
  const locked = lock === 'tag' ? id : 'group' as NodeId;
  if (lock === 'container') placeIn(scene, id, locked);
  scene.setLocked(locked, true);
  placeIn(scene, 'b', 'p1');
  expect(trait(scene).offPage).toBeUndefined();
  expect(get(scene, id)).toBeDefined();
  scene.setLocked(locked, false);
  expect(get(scene, id)).toBeUndefined();
});

it.each([[undefined], [[]]])('removes a tag with no connector dependency (%j)', (deps) => {
  const scene = split();
  const id = 'ab/offpage-from' as NodeId;
  scene.setDependsOn(id, deps);
  expect(get(scene, id)).toBeUndefined();
  expect(tagsOf(scene, 'ab')).toHaveLength(2);
});

it('follows a locked connector’s tag to the far shape’s current page', () => {
  const scene = split();
  scene.setLocked('ab' as NodeId, true);
  placeIn(scene, 'b', 'p1');
  expect(offPageTargetOf(scene as never, 'ab/offpage-from')).toMatchObject({ node: 'b', page: 'p1' });
});

it('hides and shows unlocked tags when a locked connector’s container changes visibility', () => {
  const scene = pagedScene([
    box('a', 20), box('b', 120), { ...box('group', 0), kind: 'group' },
    { ...connector('ab', 'a', 'b'), parent: 'group' },
  ]);
  installOffPageMarkers(scene);
  placeIn(scene, 'b', 'p2');
  const data = get(scene, 'ab')!.data;
  scene.setLocked('ab' as NodeId, true);
  scene.setLocked('ab/offpage-to' as NodeId, true);
  expect(get(scene, 'ab')!.parent).toBe('group');
  scene.setHidden('group' as NodeId, true);
  expect(get(scene, 'ab/offpage-from')!.hidden).toBe(true);
  expect(get(scene, 'ab/offpage-to')!.hidden).not.toBe(true);
  scene.setHidden('group' as NodeId, false);
  expect(get(scene, 'ab/offpage-from')!.hidden).not.toBe(true);
  expect(get(scene, 'ab')!.data).toBe(data);
});

it.each(['from', 'to'])('keeps a leftover %s tag at its authored pose', (end) => {
  const scene = split();
  const id = `ab/offpage-${end}` as NodeId;
  scene.setLocked(id, true);
  const authored = get(scene, id)!.pose;
  placeIn(scene, 'b', 'p1');
  expect(derivedPose(scene, get(scene, id)!) ?? authored).toEqual(authored);
});

it('remeasures a renamed tag with the same text measurer used to build the diagram', () => {
  const measure = (text: string) => ({ width: text.length * 17, height: 24 });
  const specs = diagramScene({
    pages: PAGES,
    nodes: [
      { id: 'a', at: { x: 20, y: 20 }, width: 40, height: 30 },
      { id: 'b', at: { x: 300, y: 20 }, width: 40, height: 30 },
    ],
    edges: [{ id: 'ab', from: 'a', to: 'b' }],
  }, { layout: 'none', measure });
  const scene = pagedScene(specs);
  installOffPageMarkers(scene, { measure });
  renamePage(scene, 'p2', 'Appendix');
  const tag = get(scene, 'ab/offpage-from')!;
  const { style, padding } = tag.data as typeof LOOK & { padding: number };
  expect(tag.data).toMatchObject({ text: 'Appendix · A' });
  expect(tag.pose).toMatchObject(offPageTagSize('Appendix · A', { style, padding, measure }));
});
