/**
 * What a replay skipped, and which node an op put there, hold across a save and reload of the history and across
 * coalescing: undo then redo changes nothing the untracked edit did.
 */
import { describe, expect, it } from 'vitest';
import type { SerializedHistory, SerializedHistoryEntry, SerializedOp } from '@weasel-js/history';
import { createScene } from './scene';
import { asNodeId, type Scene } from './types';

const POSE = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');
const G = asNodeId('g');
const H = asNodeId('h');
const J = asNodeId('j');

type S = Scene<{ label: string }, 'default'>;

function empty(coalesceWindowMs = 0): S {
  return createScene<{ label: string }, 'default'>({ systemLayers: [{ id: 'default' }], coalesceWindowMs }) as S;
}

const spec = (id: string, label = id, kind: 'mark' | 'group' = 'mark') =>
  ({ id: asNodeId(id), kind, layer: 'default' as const, pose: { ...POSE }, data: { label } });

/** `scene` and its history through JSON, into a new scene. */
function reopened(scene: S, through: (h: SerializedHistory) => SerializedHistory = (h) => h): S {
  const doc = JSON.parse(JSON.stringify(scene.toJSON())) as ReturnType<S['toJSON']>;
  const history = JSON.parse(JSON.stringify(scene.serializeHistory())) as SerializedHistory;
  const next = empty();
  next.loadState(doc);
  next.restoreHistory(through(history));
  return next;
}

/** A snapshot as one saved before ops carried any state. */
function stateless(h: SerializedHistory): SerializedHistory {
  const bare = (op: SerializedOp): SerializedOp => ({ name: op.name, args: op.args });
  const entry = (e: SerializedHistoryEntry) => ({ ...e, forwardOps: e.forwardOps.map(bare), baseOps: e.baseOps.map(bare) });
  return { ...h, undoStack: h.undoStack.map(entry), redoStack: h.redoStack.map(entry) };
}

const label = (scene: S) => scene.get(A)?.data.label;
const replace = (scene: S, as = 'replacement') => scene.untracked(() => {
  if (scene.get(A)) scene.remove(A);
  scene.add(spec('a', as));
});

describe('a skipped undo', () => {
  function movedOut(scene: S): void {
    scene.add(spec('g', 'g', 'group'));
    scene.add(spec('h', 'h', 'group'));
    scene.add(spec('j', 'j', 'group'));
    scene.add({ ...spec('a'), parent: G });
  }
  const takeG = (scene: S) => scene.untracked(() => { scene.move(A, null); scene.remove(G); });

  it('skips its redo in a reopened scene', () => {
    const scene = empty();
    movedOut(scene);
    scene.move(A, H);
    takeG(scene);
    scene.undo();
    expect(scene.get(A)!.parent).toBeNull();

    const next = reopened(scene);
    expect(next.redo()).toBe(true);
    expect(next.get(A)!.parent).toBeNull();
  });

  function legacyCoalescedMoves(): S {
    const scene = empty(60_000);
    movedOut(scene);
    scene.history.seal();
    scene.move(A, H);
    scene.move(A, J);
    return reopened(scene, (history) => {
      const { undoStack } = history;
      const [first, last] = undoStack.slice(-2);
      return {
        ...history,
        undoStack: [...undoStack.slice(0, -2), {
          ...last!,
          baseOps: first!.baseOps,
          pushes: 2,
          runs: [{ forward: 1, base: 1, pairs: [0] }],
        }],
      };
    });
  }

  it('skips redo when a legacy coalesced move has different payloads in its two halves', () => {
    const scene = legacyCoalescedMoves();
    const depth = scene.history.undoDepth();
    takeG(scene);
    for (let i = 0; i < 2; i++) {
      scene.undo();
      expect(scene.history.undoDepth()).toBe(depth - 1);
      expect(scene.get(A)!.parent).toBeNull();
      scene.redo();
      expect(scene.get(A)!.parent).toBeNull();
    }
    const next = reopened(scene);
    next.undo();
    next.redo();
    expect(next.get(A)!.parent).toBeNull();
  });

  it('replays both halves of a legacy coalesced move while their parents exist', () => {
    const scene = legacyCoalescedMoves();
    scene.undo();
    expect(scene.get(A)!.parent).toBe(G);
    scene.redo();
    expect(scene.get(A)!.parent).toBe(J);
    scene.undo();
    expect(scene.get(A)!.parent).toBe(G);
  });
});

describe('an add a redo skipped', () => {
  it('is skipped by the undo in a reopened scene', () => {
    const scene = empty();
    scene.add(spec('a'));
    scene.undo();
    replace(scene);
    scene.redo();
    expect(label(scene)).toBe('replacement');

    const next = reopened(scene);
    expect(next.undo()).toBe(true);
    expect(label(next)).toBe('replacement');
  });
});

describe('undoing an add whose node was replaced', () => {
  it('leaves the replacement', () => {
    const scene = empty();
    scene.add(spec('a'));
    replace(scene);
    expect(scene.undo()).toBe(true);
    expect(label(scene)).toBe('replacement');
    scene.redo();
    expect(label(scene)).toBe('replacement');
  });

  it('leaves a replacement made before the save, and one made after', () => {
    const scene = empty();
    scene.add(spec('a'));
    const after = reopened(scene);
    replace(after);
    after.undo();
    expect(label(after)).toBe('replacement');

    replace(scene);
    const before = reopened(scene);
    before.undo();
    expect(label(before)).toBe('replacement');
  });

  it('leaves a replacement of a node the history also removed', () => {
    for (const open of [(s: S) => s, (s: S) => reopened(s)]) {
      const first = empty();
      first.batch('add', () => { first.add(spec('a')); });
      first.remove(A);
      const scene = open(first);
      replace(scene);
      scene.undo();
      scene.undo();
      expect(label(scene)).toBe('replacement');
    }
  });

  it('takes out the node itself, brought back by undo and redo, in this scene and a reopened one', () => {
    for (const open of [(s: S) => s, (s: S) => reopened(s), (s: S) => reopened(s, stateless)]) {
      const first = empty();
      first.add(spec('a'));
      first.setPose(A, { ...POSE, x: 5 });
      first.remove(A);
      first.undo();
      const scene = open(first);
      scene.redo();
      scene.undo();
      scene.undo();
      scene.undo();
      expect(scene.get(A)).toBeUndefined();
      expect(scene.canUndo()).toBe(false);
      scene.redo();
      scene.redo();
      expect(scene.get(A)!.pose.x).toBe(5);
    }
  });

  it('takes each of two nodes added in turn under one id, with a third there when saved', () => {
    const first = empty();
    first.add(spec('a', 'one'));
    first.remove(A);
    first.add(spec('a', 'two'));
    replace(first, 'three');
    const scene = reopened(first);
    scene.undo();
    expect(label(scene)).toBe('three');
    scene.untracked(() => scene.remove(A));
    scene.undo();
    expect(label(scene)).toBe('one');
    scene.undo();
    expect(scene.get(A)).toBeUndefined();
  });

  it('takes out a node another scene removed and brought back', () => {
    const scene = empty();
    scene.add(spec('a'));
    const peer = empty();
    peer.add(spec('a'));
    const wire: SerializedOp[][] = [];
    peer.history.observe((step) => {
      wire.push(step.entries.flatMap((e) => e.applied.map((op) => JSON.parse(JSON.stringify({ name: op.name, args: op.args })) as SerializedOp)));
    });
    peer.remove(A);
    peer.undo();
    for (const ops of wire) scene.replay(ops);
    expect(label(scene)).toBe('a');
    scene.undo();
    expect(scene.get(A)).toBeUndefined();
  });

  it('takes out a node a refused edit removed', () => {
    const scene = empty();
    scene.add(spec('a'));
    expect(() => scene.batch('refused', () => {
      scene.remove(A);
      throw new Error('no');
    })).toThrow('no');
    scene.undo();
    expect(scene.get(A)).toBeUndefined();
  });
});

describe('two nodes that held one id in turn, saved while it is vacant', () => {
  it('undoes the second one\'s removal without the first one\'s add then taking it, in this scene and a reopened one', () => {
    for (const open of [(s: S) => s, (s: S) => reopened(s)]) {
      const first = empty();
      first.add(spec('a', 'one'));
      replace(first, 'two');
      first.remove(A);
      const scene = open(first);
      scene.undo();
      expect(label(scene)).toBe('two');
      scene.undo();
      expect(label(scene)).toBe('two');
    }
  });

  it('saves each under a number of its own when only recorded adds put them there', () => {
    const scene = empty();
    scene.add(spec('a', 'one'));
    scene.untracked(() => scene.remove(A));
    scene.add(spec('a', 'two'));
    scene.remove(A);
    const saved = scene.serializeHistory();
    const numbers = saved.undoStack.flatMap((e) => e.forwardOps)
      .filter((op) => op.name === 'kit:add')
      .map((op) => (op as { state?: { others?: [string, number][] } }).state?.others?.[0]?.[1]);
    expect(numbers).toHaveLength(2);
    expect(numbers[0]).toBeDefined();
    expect(numbers[0]).not.toBe(numbers[1]);
  });
});

describe('redoing a removal whose node was replaced', () => {
  it('leaves the replacement, in this scene and a reopened one', () => {
    for (const open of [(s: S) => s, (s: S) => reopened(s)]) {
      const first = empty();
      first.untracked(() => first.add(spec('a')));
      first.remove(A);
      first.undo();
      replace(first);
      const scene = open(first);
      scene.redo();
      expect(label(scene)).toBe('replacement');
    }
  });
});

describe('a history saved without op state', () => {
  it('takes the node under each id as its own, and leaves one put there after', () => {
    const scene = empty();
    scene.add(spec('a'));
    const own = reopened(scene, stateless);
    own.undo();
    expect(own.get(A)).toBeUndefined();

    const replaced = reopened(scene, stateless);
    replace(replaced);
    replaced.undo();
    expect(label(replaced)).toBe('replacement');
  });

  it('is what an ordinary history saves, so nothing is added to one no untracked edit touched', () => {
    const scene = empty();
    scene.add(spec('a'));
    scene.setPose(A, { ...POSE, x: 5 });
    scene.remove(A);
    scene.undo();
    const saved = scene.serializeHistory();
    for (const e of [...saved.undoStack, ...saved.redoStack]) for (const op of e.forwardOps) expect('state' in op).toBe(false);
  });
});
