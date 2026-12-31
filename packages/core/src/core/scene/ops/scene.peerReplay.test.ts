import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
/**
 * Another scene's op that does not fit this one is refused whole, whichever kind it is and whichever way it runs, by
 * the check undo and redo skip a stale op with.
 */
import { describe, expect, it } from 'vitest';
import type { HistoryStep, SerializedOp } from '@weasel-js/history';
import { revertName } from './opTable';
import { createScene } from '../scene';
import { SceneMembershipError } from '../undo/staleReplay';
import { asNodeId } from '../types';
import type { Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

type L = 'base' | 'ink' | 'notes' | 'gone';
const pose = { x: 0, y: 0, width: 5, height: 5 };
const id = asNodeId;
const make = () => createScene<null, L>({ systemLayers: [{ id: 'base' }, { id: 'ink' }] });
type S = ReturnType<typeof make>;

const put = (s: Scene<null, L>, name: string, layer: L = 'base', parent: string | null = null, dependsOn?: NodeId[]) =>
  s.add({ kind: 'group', id: id(name), layer, pose, data: null, parent: parent === null ? null : id(parent), ...(dependsOn ? { dependsOn } : {}) });
const node = (name: string, layer: L = 'base', parent: string | null = null) => ({ kind: 'group', id: name, layer, pose, data: null, parent });
const removal = (name: string, layer: L = 'base', parent: string | null = null) =>
  ({ nodes: [node(name, layer, parent)], detached: [{ id: name, parent, index: 0 }] });
const move = (name: string, fromParent: string | null, toParent: string | null) => ({ id: name, fromParent, fromIndex: 0, toParent, toIndex: 0 });
const record = (layer: L) => ({ kind: 'user', id: layer, name: layer, visible: true, locked: false });

/** The kind and its payload, what the peer holds, and why it refuses. */
type Case = readonly [name: string, kind: string, args: unknown, hold: (s: S) => void, why: RegExp, membership?: true];

const forward: Case[] = [
  ['an add onto a missing layer', 'kit:add', { ...node('n', 'gone'), index: 0 }, () => {}, /unknown layer "gone"/],
  ['an add below its parent', 'kit:add', { ...node('n', 'base', 'p'), index: 0 }, (s) => put(s, 'p', 'ink'), /below its parent/],
  ['an add under a missing parent', 'kit:add', { ...node('n', 'base', 'p'), index: 0 }, () => {}, /unknown node id "p"/, true],
  ['an add of a held id', 'kit:add', { ...node('n'), index: 0 }, (s) => put(s, 'n'), /collision on "n"/, true],
  ['a removal leaving a child', 'kit:remove', removal('g'), (s) => { put(s, 'g'); put(s, 'c', 'base', 'g'); }, /leave its child "c"/],
  ['a removal leaving a dependent', 'kit:remove', removal('g'), (s) => { put(s, 'g'); put(s, 'd', 'base', null, [id('g')]); }, /"d" depends on it/],
  ['a move into its own descendant', 'kit:move', move('b', null, 'a'), (s) => { put(s, 'b'); put(s, 'a', 'base', 'b'); }, /own descendant/],
  ['a move under a higher parent', 'kit:move', move('b', null, 'a'), (s) => { put(s, 'b'); put(s, 'a', 'ink'); }, /below its parent/],
  ['a relayer below the parent', 'kit:setLayer', { id: 'c', from: 'ink', to: 'base' }, (s) => { put(s, 'p', 'ink'); put(s, 'c', 'ink', 'p'); }, /below its parent/],
  ['a relayer above a child', 'kit:setLayer', { id: 'p', from: 'base', to: 'ink' }, (s) => { put(s, 'p'); put(s, 'c', 'base', 'p'); }, /below its parent/],
  ['a relayer onto a missing layer', 'kit:setLayer', { id: 'p', from: 'base', to: 'gone' }, (s) => put(s, 'p'), /unknown layer "gone"/],
  ['a field write on a missing node', 'kit:setPose', { id: 'n', from: pose, to: pose }, () => {}, /unknown node id "n"/, true],
  ['the removal of a system layer', 'kit:removeLayer', { record: record('ink'), index: 1 }, () => {}, /cannot remove system layer "ink"/],
  ['the rename of a system layer', 'kit:renameLayer', { layer: 'ink', from: 'a', to: 'b' }, () => {}, /cannot rename system layer "ink"/],
];

const backward: Case[] = [
  ['the undo of an add with a child since', 'kit:add', { ...node('g'), index: 0 }, (s) => { put(s, 'g'); put(s, 'c', 'base', 'g'); }, /leave its child "c"/],
  ['the undo of an add with a dependent since', 'kit:add', { ...node('g'), index: 0 }, (s) => { put(s, 'g'); put(s, 'd', 'base', null, [id('g')]); }, /"d" depends on it/],
  ['the undo of a removal from a missing layer', 'kit:remove', removal('n', 'gone'), () => {}, /unknown layer "gone"/],
  ['the undo of a removal below its parent', 'kit:remove', removal('n', 'base', 'p'), (s) => put(s, 'p', 'ink'), /below its parent/],
  ['the undo of a move into its own descendant', 'kit:move', move('b', 'a', null), (s) => { put(s, 'b'); put(s, 'a', 'base', 'b'); }, /own descendant/],
  ['the undo of a relayer below the parent', 'kit:setLayer', { id: 'c', from: 'base', to: 'ink' }, (s) => { put(s, 'p', 'ink'); put(s, 'c', 'ink', 'p'); }, /below its parent/],
  ['the undo of a field write on a missing node', 'kit:setData', { id: 'n', from: null, to: null }, () => {}, /unknown node id "n"/, true],
  ['the undo of adding what is a system layer here', 'kit:addLayer', { record: record('ink'), index: 1 }, () => {}, /cannot remove system layer "ink"/],
  ['the undo of renaming a system layer', 'kit:renameLayer', { layer: 'ink', from: 'a', to: 'b' }, () => {}, /cannot rename system layer "ink"/],
];

describe('a peer op that does not fit', () => {
  const cases = [...forward.map((c) => [c[0], c] as const), ...backward.map((c) => [c[0], [c[0], revertName(c[1]), ...c.slice(2)] as unknown as Case] as const)];
  it.each(cases)('%s throws and changes nothing', (_name, [, name, args, hold, why, membership]) => {
    const s = make();
    hold(s);
    const before = s.toJSON();
    // An op that fits, ahead of it, is taken back with it.
    const fits = { name: 'kit:add', args: { ...node('first'), index: 0 } };
    let thrown: unknown;
    try { s.replay([fits, { name, args }]); } catch (err) { thrown = err; }
    expect(String(thrown)).toMatch(why);
    expect(thrown instanceof SceneMembershipError).toBe(membership === true);
    expect(s.toJSON()).toEqual(before);
    expect(s.canUndo()).toBe(before.nodes.length > 0);
  });

  it('is refused again when it is sent again', () => {
    const s = make();
    const op = { name: 'kit:add', args: { ...node('n', 'gone'), index: 0 } };
    expect(() => s.replay([op])).toThrow(/unknown layer/);
    expect(() => s.replay([op])).toThrow(/unknown layer/);
  });
});

describe('two scenes that agree', () => {
  it('stay equal through tree, layer, and history edits', () => {
    const a = make();
    const b = make();
    const wire = (step: HistoryStep): SerializedOp[] =>
      JSON.parse(JSON.stringify(step.entries.flatMap((e) => e.applied).map((op) => ({ name: op.name!, args: op.args }))));
    a.history.observe((step) => b.replay(wire(step)));
    const same = () => expect(b.toJSON()).toEqual(a.toJSON());

    a.addLayer({ id: 'notes', name: 'Notes' });
    put(a, 'g');
    put(a, 'h', 'base', 'g');
    put(a, 'c', 'ink', 'h');
    put(a, 'd', 'base', null, [id('c')]);
    a.setLayer(id('g'), 'notes');
    a.setLayer(id('g'), 'base');
    a.move(id('h'), null);
    a.move(id('g'), id('h'));
    a.renameLayer('notes', 'Remarks');
    put(a, 'n', 'notes');
    a.moveLayer('notes', 0);
    a.removeLayer('notes');
    a.remove(id('h'));
    same();
    const depth = a.history.undoDepth();
    for (let i = depth; i > 0; i--) { a.undo(); same(); }
    for (let i = 0; i < depth; i++) { a.redo(); same(); }
  });
});

it('restores the original node lineage when a peer deletes two incarnations of one id', () => {
  const sender = make();
  const receiver = make();
  const n = put(receiver, 'reused');
  put(sender, 'reused');
  sender.history.clear();
  sender.history.observe((step) => receiver.replay(JSON.parse(JSON.stringify(
    step.entries.flatMap((entry) => entry.applied.map((op) => ({ name: op.name, args: op.args }))),
  ))));
  sender.remove(n);
  put(sender, 'reused');
  sender.remove(n);
  sender.undo();
  sender.undo();
  sender.undo();
  expect(receiver.get(n)).toBeDefined();
  receiver.undo();
  expect(receiver.get(n)).toBeUndefined();
});

it('releases intermediate peer-restored nodes while keeping the original undo lineage', async () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const scene = make();
  const n = put(scene, 'reused');
  const args = removal(n);
  const deletes = [{ name: 'kit:remove', args }];
  const restores = [{ name: revertName('kit:remove'), args }];
  const intermediate = (): WeakRef<object> => {
    for (let i = 0; i < 20; i++) {
      scene.replay(deletes);
      scene.replay(restores);
    }
    const ref = new WeakRef(scene.get(n)!);
    scene.replay(deletes);
    return ref;
  };
  const ref = intermediate();
  for (let i = 0; i < 10 && ref.deref(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    gc();
  }
  expect(ref.deref()).toBeUndefined();
  scene.replay(restores);
  scene.undo();
  expect(scene.get(n)).toBeUndefined();
});

it('keeps a peer departure available when the replay restoring it rolls back', () => {
  const scene = make();
  const n = put(scene, 'reused');
  const args = removal(n);
  const restore = { name: revertName('kit:remove'), args };
  scene.replay([{ name: 'kit:remove', args }]);
  const invalid = { name: 'kit:setPose', args: { id: 'missing', from: pose, to: pose } };
  expect(() => scene.replay([restore, invalid])).toThrow(/unknown node id/);
  expect(scene.get(n)).toBeUndefined();
  scene.replay([restore]);
  scene.undo();
  expect(scene.get(n)).toBeUndefined();
});
