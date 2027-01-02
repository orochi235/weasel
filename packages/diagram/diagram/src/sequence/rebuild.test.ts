import { createScene, worldPoses, type NodeId, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { groupAction } from '@weasel-js/editing';
import { withDiagramRegistry } from '../edge';
import { applyDiagramTheme } from '../theme/applyTheme';
import { DIAGRAM_THEMES } from '../theme/themes';
import { insertMessage, insertNote, removeSection, removeStep, removeStepAt, setMessageArrow } from './authorSteps';
import { commitSequence } from './commit';
import { moveParticipant, moveStep, setSequenceText } from './edit';
import { SEQ_FIXTURE as data } from './fixture';
import { sequencePartNodeOf } from './select';
import { partNodesOf } from './parts';
import { sequenceRootOf } from './trait';
import { sequenceSpecs } from './specs';
import type { SequenceData } from './types';

const sceneOf = (seq: SequenceData = data) => createScene<unknown, 'main' | 'over', RectPose>({
  systemLayers: [{ id: 'main' }, { id: 'over' }], initial: sequenceSpecs(seq, { id: 'seq' }) as never, registry: withDiagramRegistry(),
});
type Scene = ReturnType<typeof sceneOf>;

const top = (index: number) => ({ parent: null, index });
const hidden = (scene: Scene, id: string) => scene.isHidden(id as never);
const children = (scene: Scene) => scene.childrenOf('seq' as never) as readonly string[];
const drawn = (seq: SequenceData) => sequenceSpecs(seq, { id: 'seq' }).slice(1).map((s) => s.id as string);
const follower = (scene: Scene, dep: string, extra: { parent?: string; locked?: boolean } = {}) => scene.add({
  kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {}, dependsOn: [dep], ...extra,
} as never) as string;

/** Bars opened by marks: `a`'s, then `b`'s, drawn as `act:0` and `act:1`. */
const bars: SequenceData = {
  ...data, steps: [
    { kind: 'activate', participant: 'a' }, { kind: 'deactivate', participant: 'a' },
    { kind: 'activate', participant: 'b' }, { kind: 'deactivate', participant: 'b' },
  ],
};

describe('what an edit leaves on the parts that stay', () => {
  it('keeps a hidden part hidden, and one moved to another layer there, through an edit, a theme, undo, and redo', () => {
    const scene = sceneOf();
    scene.setHidden('seq/msg:m1' as never, true);
    scene.setLayer('seq/note:n1' as never, 'over');
    commitSequence(scene as never, 'seq', moveStep(data, 'm5', top(0)), 'Move step');
    applyDiagramTheme(scene as never, DIAGRAM_THEMES.paper!);
    expect(hidden(scene, 'seq/msg:m1')).toBe(true);
    expect(hidden(scene, 'seq/msg:m5')).toBe(false);
    expect(scene.get('seq/note:n1' as never)!.layer).toBe('over');
    scene.undo();
    scene.undo();
    expect(hidden(scene, 'seq/msg:m1')).toBe(true);
    scene.redo();
    expect(hidden(scene, 'seq/msg:m1')).toBe(true);
  });

  it('keeps a bar and what depends on it when its part key changes', () => {
    const scene = sceneOf(bars);
    scene.setHidden('seq/act:1' as never, true);
    const [onFirst, onSecond] = [follower(scene, 'seq/act:0'), follower(scene, 'seq/act:1')];
    commitSequence(scene as never, 'seq', removeStepAt(removeStepAt(bars, top(1)), top(0)), 'Remove bar');
    expect(partNodesOf(scene, 'seq').get('act:0')).toBe('seq/act:1');
    expect(hidden(scene, 'seq/act:1')).toBe(true);
    expect(scene.get(onFirst as never)).toBeUndefined();
    expect(scene.get(onSecond as never)!.dependsOn).toEqual(['seq/act:1']);
    scene.undo();
    expect([hidden(scene, 'seq/act:0'), hidden(scene, 'seq/act:1')]).toEqual([false, true]);
    expect(scene.get(onFirst as never)!.dependsOn).toEqual(['seq/act:0']);
    expect(scene.get(onSecond as never)!.dependsOn).toEqual(['seq/act:1']);
  });

  it('keeps a node outside the sequence that depends on a part which stays, locked or not', () => {
    const scene = sceneOf();
    const kept = follower(scene, 'seq/head:b');
    const locked = follower(scene, 'seq/msg:m1', { locked: true });
    commitSequence(scene as never, 'seq', setSequenceText(data, { participant: 'b' }, 'Robert'), 'Edit text');
    expect(scene.get(kept as never)).toBeDefined();
    expect(scene.get(locked as never)).toBeDefined();
    expect((scene.get('seq/head:b/text' as never)!.data as { text: string }).text).toBe('Robert');
  });

  it('leaves the sequence as it stands, with no undo entry, where a part that goes would take a locked node', () => {
    const scene = sceneOf();
    const locked = follower(scene, 'seq/msg:m1', { locked: true });
    const [before, was] = [scene.historyIndex(), children(scene)];
    commitSequence(scene as never, 'seq', removeStep(data, 'm1'), 'Delete');
    expect(scene.historyIndex()).toBe(before);
    expect(children(scene)).toEqual(was);
    scene.setLocked(locked as never, false);
    commitSequence(scene as never, 'seq', removeStep(data, 'm1'), 'Delete');
    expect(scene.get('seq/msg:m1' as never)).toBeUndefined();
    expect(scene.get(locked as never)).toBeUndefined();
  });

  it('draws the parts in the order they are laid out in, and leaves a child that is no part where it stood', () => {
    const scene = sceneOf();
    const over = follower(scene, 'nothing', { parent: 'seq' });
    const under = follower(scene, 'nothing', { parent: 'seq' });
    scene.reorder(under as never, 0);
    const edits = [moveStep(data, 'm5', top(0)), setMessageArrow(data, 'm2', 'lost'), removeStep(data, 'f1'), data];
    for (const next of edits) {
      commitSequence(scene as never, 'seq', next, 'Edit');
      expect(children(scene)).toEqual([under, ...drawn(next), over]);
    }
    const last = children(scene);
    scene.undo();
    expect(children(scene)).toEqual([under, ...drawn(edits[2]!), over]);
    scene.redo();
    expect(children(scene)).toEqual(last);
  });
});

it('keeps the parts of a turned or mirrored sequence where they are when an edit makes it larger', () => {
  const turns = [{ rotation: Math.PI / 2 }, { rotation: 0.7 }, { rotation: 0.4, transform: [-1, 0, 0, 1] }];
  for (const turn of turns) {
    const scene = sceneOf();
    scene.setPose('seq' as never, { ...scene.get('seq' as never)!.pose, ...turn } as never);
    const center = () => {
      const p = worldPoses(scene as never)('seq/head:a' as never) as RectPose;
      return [p.x + p.width / 2, p.y + p.height / 2];
    };
    const was = center();
    commitSequence(scene as never, 'seq', insertNote(data, { over: ['a'], at: top(99), text: 'one\ntwo\nthree' }), 'Add note');
    center().forEach((v, i) => expect(v).toBeCloseTo(was[i]!, 6));
  }
});

describe('message ids that spell another message\'s part', () => {
  const spelled = insertMessage({ ...data, steps: [] }, { from: 'a', to: 'b', at: top(0), id: 'm1/cross', text: 'old' });

  it('draws a fresh message beside one, and text beside a given one', () => {
    const scene = sceneOf(spelled);
    const lost = insertMessage(spelled, { from: 'a', to: 'b', at: top(0), arrow: 'lost', text: 'new' });
    commitSequence(scene, 'seq', insertMessage(lost, { from: 'b', to: 'a', at: top(0), id: 'm1/text' }), 'Add messages');
    expect(children(scene)).toEqual(expect.arrayContaining([
      'seq/msg:m1', 'seq/msg:m1/cross', 'seq/msg:m1/text', 'seq/msg:m1%2Fcross', 'seq/msg:m1%2Fcross/text', 'seq/msg:m1%2Ftext',
    ]));
  });

  it('finds and keeps the parts of a scene saved with unescaped part ids', () => {
    const initial = sequenceSpecs(spelled, { id: 'seq' }).map((s) => ({ ...s, id: (s.id as string).replace('%2F', '/') }));
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: initial as never, registry: withDiagramRegistry(),
    });
    expect(sequencePartNodeOf(scene, { root: 'seq', part: 'step', id: 'm1/cross' })).toBe('seq/msg:m1/cross');
    scene.setHidden('seq/msg:m1/cross' as never, true);
    commitSequence(scene, 'seq', insertMessage(spelled, { from: 'a', to: 'b', at: top(0), arrow: 'lost' }), 'Add message');
    const nodes = partNodesOf(scene, 'seq');
    expect(scene.isHidden(nodes.get('msg:m1%2Fcross') as never)).toBe(true);
    expect(scene.isHidden(nodes.get('msg:m1/cross') as never)).toBe(false);
    scene.undo();
    expect(scene.isHidden('seq/msg:m1/cross' as never)).toBe(true);
  });
});

it.each([1, 2])('reorders lifelines around %i locked annotations and undoes the edit', (count) => {
  const empty = { ...data, participants: data.participants.slice(0, 2), steps: [], boxes: [] };
  const scene = sceneOf(empty);
  const annotations = Array.from({ length: count }, () => {
    const id = follower(scene, 'nothing', { parent: 'seq' });
    scene.reorder(id as never, children(scene).indexOf('seq/life:b') + 1);
    scene.setLocked(id as never, true);
    return id;
  }).reverse();
  const before = [...children(scene)];
  commitSequence(scene, 'seq', { ...empty, participants: [...empty.participants].reverse() }, 'Move participant');
  expect(children(scene).slice(0, count + 2)).toEqual(['seq/life:b', ...annotations, 'seq/life:a']);
  scene.undo();
  expect(children(scene)).toEqual(before);
});

it('keeps a surviving bar and its scene relationships when an earlier bar is removed', () => {
  const scene = sceneOf(bars);
  const bar = 'seq/act:1';
  const child = follower(scene, bar, { parent: bar, locked: true });
  const support = follower(scene, 'seq/head:b');
  scene.setDependsOn(bar as never, [support] as never);
  commitSequence(scene, 'seq', removeStepAt(removeStepAt(bars, top(1)), top(0)), 'Remove bar');
  expect(scene.get(child as never)?.parent).toBe(bar);
  expect(scene.get(bar as never)?.dependsOn).toEqual([support]);
  expect(scene.get('seq/act:0' as never)).toBeUndefined();
});

it('creates a part alongside a foreign node with its preferred ID', () => {
  const empty = { ...data, steps: [] };
  const scene = sceneOf(empty);
  const foreign = 'seq/msg:request';
  scene.add({ id: foreign, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} } as never);
  commitSequence(scene, 'seq', insertMessage(empty, { id: 'request', from: 'a', to: 'b', at: top(0) }), 'Add message');
  expect(scene.get(foreign as never)?.data).toEqual({});
  expect(sequencePartNodeOf(scene, { root: 'seq', part: 'step', id: 'request' })).not.toBeNull();
});

it('keeps the activation of an unchanged mark in copied data', () => {
  const scene = sceneOf(bars);
  scene.setHidden('seq/act:0' as never, true);
  const attached = follower(scene, 'seq/act:0');
  commitSequence(scene, 'seq', setSequenceText(structuredClone(bars), { participant: 'a' }, 'Alice'), 'Edit text');
  expect(hidden(scene, 'seq/act:0')).toBe(true);
  expect(scene.get(attached as never)?.dependsOn).toEqual(['seq/act:0']);
});

it.each([false, true])('keeps a surviving section label when copying data is %s', (copy) => {
  const seq: SequenceData = { ...data, steps: [{ kind: 'fragment', id: 'alt', type: 'alt', sections: [
    { id: '0', label: 'Success', steps: [] }, { id: '1', label: 'Failure', steps: [] },
  ] }] };
  const scene = sceneOf(seq);
  scene.setHidden('seq/frag:alt/label:0' as never, true);
  const attached = follower(scene, 'seq/frag:alt/label:1');
  const next = removeSection(seq, 'alt', 0);
  commitSequence(scene, 'seq', copy ? structuredClone(next) : next, 'Remove section');
  expect(scene.get('seq/frag:alt/label:0' as never)).toBeUndefined();
  const label = partNodesOf(scene, 'seq').get('frag:alt/label:1');
  expect(label).toBe('seq/frag:alt/label:1');
  expect(scene.isHidden(label as never)).toBe(false);
  expect(scene.get(attached as never)?.dependsOn).toEqual([label]);
  scene.undo();
  expect(scene.get('seq/frag:alt/label:0' as never)).toBeDefined();
  expect(scene.get('seq/frag:alt/label:1' as never)).toBeDefined();
});

it('preserves grouped sequence parts and their world poses through a rebuild', () => {
  const scene = sceneOf();
  const message = 'seq/msg:m1' as NodeId;
  const note = 'seq/note:n1' as NodeId;
  let selected = [message, note];
  const group = groupAction.invoker;
  if (group?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  group.run({ scene, operands: { get: () => selected, set: (ids: NodeId[]) => { selected = ids; } } } as never, {});
  const parent = scene.get(message)!.parent;
  expect(parent).toBe(selected[0]);
  expect(parent).not.toBe('seq');

  const next = moveStep(data, 'm1', top(data.steps.length));
  const reference = sceneOf(next);
  commitSequence(scene, 'seq', next, 'Move message');
  expect(scene.get(message)!.parent).toBe(parent);
  expect(scene.get(note)!.parent).toBe(parent);
  expect(worldPoses(scene)(message)).toEqual(worldPoses(reference)(message));
  scene.undo();
  expect(scene.get(message)!.parent).toBe(parent);
});

it('stores the drawn participant order so a head move uses the displayed columns', () => {
  const seq: SequenceData = {
    ...data, steps: [], boxes: [{ id: 'pair', members: ['a', 'c'] }, { id: 'other', members: ['b', 'c'] }],
  };
  const scene = sceneOf(seq);
  const root = () => sequenceRootOf(scene.get('seq' as never)!)!;
  expect(root().sequence.participants.map(({ id }) => id)).toEqual(['a', 'c', 'b']);
  commitSequence(scene, 'seq', moveParticipant(root().sequence, 'b', 0), 'Move participant');
  expect(root().sequence.participants.map(({ id }) => id)).toEqual(['b', 'a', 'c']);
  expect(root().geometry.heads.map(({ id }) => id)).toEqual(['b', 'a', 'c']);
});
