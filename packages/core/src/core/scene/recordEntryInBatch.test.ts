import { describe, expect, it, vi } from 'vitest';
import type { Op } from '@weasel-js/history';
import { createScene } from './scene';

const POSE = { x: 0, y: 0, width: 10, height: 10 };

/** A scene, and a value beside it whose ops re-read what they replace each time they apply, as a guide's do. */
function setup() {
  const scene = createScene<object, 'main'>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} });
  scene.history.clear();
  const beside = { at: 80 };
  const move = (to: number): Op => {
    let held = beside.at;
    return {
      label: 'Move Guide',
      apply: () => { held = beside.at; beside.at = to; },
      invert: () => move(held),
    };
  };
  const applied = (to: number): Op => {
    const op = move(to);
    op.apply(undefined);
    return op;
  };
  const pose = (x: number): Op => {
    let held = POSE;
    return {
      apply: () => { held = scene.get(id)!.pose; scene.setPose(id, { ...POSE, x }); },
      invert: () => pose(held.x),
    };
  };
  return { scene, id, beside, applied, move, pose, x: () => scene.get(id)!.pose.x };
}

describe('scene.history.recordEntry inside scene.batch', () => {
  it('joins the batch as one step, applying nothing again', () => {
    const { scene, id, beside, applied, x } = setup();
    scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 5 });
      scene.history.recordEntry([applied(140)], 'Move Guide');
      scene.setPose(id, { ...POSE, x: 9 });
    });
    expect(scene.historyEntries().map((e) => e.label)).toEqual(['Edit']);
    scene.undo();
    expect([beside.at, x()]).toEqual([80, 0]);
    scene.redo();
    expect([beside.at, x()]).toEqual([140, 9]);
  });

  it('tells subscribers of a batch that records and writes nothing itself', () => {
    const { scene, applied } = setup();
    const heard = vi.fn();
    scene.subscribe(heard);
    scene.batch('Edit', () => scene.history.recordEntry([applied(140)], 'Move Guide'));
    expect(heard).toHaveBeenCalledTimes(1);
    expect(scene.canUndo()).toBe(true);
  });

  it('is taken back with the batch when it throws', () => {
    const { scene, id, beside, applied, x } = setup();
    expect(() => scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 5 });
      scene.history.recordEntry([applied(140)], 'Move Guide');
      throw new Error('refused');
    })).toThrow('refused');
    expect([beside.at, x()]).toEqual([80, 0]);
    expect(scene.canUndo()).toBe(false);
  });

  it.each(['history', 'journal'] as const)('joins the batch on an open journal, recorded through the %s', (through) => {
    const { scene, id, beside, applied, x } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 5 });
      (through === 'history' ? scene.history : journal).recordEntry([applied(140)], 'Move Guide');
    });
    expect(journal.entries().undo.map((e) => e.label)).toEqual(['Edit']);
    journal.undo();
    expect([beside.at, x()]).toEqual([80, 0]);
  });
});

describe.each(['apply', 'applyOps', 'journal'] as const)('scene.history ops applied inside scene.batch, through %s', (through) => {
  function open() {
    const s = setup();
    const journal = through === 'journal' ? s.scene.history.beginJournal({ label: 'session' }) : null;
    const apply = (ops: Op[]) => {
      if (through === 'apply') for (const op of ops) s.scene.history.apply(op, 'Ops');
      else (journal ?? s.scene.history).applyOps(ops, 'Ops');
    };
    return { ...s, stack: journal ?? s.scene.history, apply };
  }

  it('join the batch as one step', () => {
    const { scene, id, beside, stack, apply, move, pose, x } = open();
    scene.batch('Edit', () => {
      apply([pose(5), move(140)]);
      scene.setPose(id, { ...POSE, x: 9 });
    });
    expect(stack.entries().undo.map((e) => e.label)).toEqual(['Edit']);
    stack.undo();
    expect([beside.at, x()]).toEqual([80, 0]);
    stack.redo();
    expect([beside.at, x()]).toEqual([140, 9]);
  });

  it('are taken back, writes and entry, when the batch throws', () => {
    const { scene, beside, stack, apply, move, pose, x } = open();
    expect(() => scene.batch('Edit', () => {
      apply([pose(5), move(140)]);
      throw new Error('refused');
    })).toThrow('refused');
    expect([beside.at, x()]).toEqual([80, 0]);
    expect(stack.canUndo()).toBe(false);
  });
});

describe('recordEntry inside scene.untracked', () => {
  it('is refused on the facade, in a batch or not, recording nothing', () => {
    const { scene, applied } = setup();
    expect(() => scene.untracked(() => scene.history.recordEntry([applied(1)], 'Move'))).toThrow(/untracked/);
    expect(() => scene.batch('Edit', () => scene.untracked(() => scene.history.recordEntry([applied(2)], 'Move'))))
      .toThrow(/untracked/);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('is refused on a journal, in a batch or not, recording nothing', () => {
    const { scene, applied } = setup();
    const journal = scene.history.beginJournal({ label: 'Mode' });
    expect(() => scene.untracked(() => journal.recordEntry([applied(1)], 'Move'))).toThrow(/untracked/);
    expect(() => scene.batch('Edit', () => scene.untracked(() => journal.recordEntry([applied(2)], 'Move'))))
      .toThrow(/untracked/);
    expect(journal.entries().undo).toHaveLength(0);
    expect(scene.history.undoDepth()).toBe(0);
  });
});

describe('stepping a stack or a journal inside scene.batch', () => {
  it('takes back a journal applyOps with the batch that throws, pose and entry alone', () => {
    const { scene, pose, x } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    expect(() => scene.batch('Edit', () => {
      journal.applyOps([pose(5)], 'Nudge');
      throw new Error('refused');
    })).toThrow('refused');
    expect(x()).toBe(0);
    expect(journal.entries().undo).toHaveLength(0);
  });

  it('refuses to cancel a journal, leaving the batch to record what the document holds', () => {
    const { scene, id, x } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setPose(id, { ...POSE, x: 1 });
    scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 2 });
      expect(() => journal.cancel()).toThrow(/batch/);
      expect(() => journal.commit()).toThrow(/batch/);
      expect(() => journal.suspend()).toThrow(/batch/);
      expect(() => journal.undo()).toThrow(/batch/);
      expect(() => journal.redo()).toThrow(/batch/);
      expect(() => journal.beginJournal({ label: 'inner' })).toThrow(/batch/);
    });
    expect(x()).toBe(2);
    expect(journal.isActive()).toBe(true);
    journal.undo();
    expect(x()).toBe(1);
  });

  it('refuses to open or resume a journal, so a cancel later takes back only what it opened over', () => {
    const { scene, id, x } = setup();
    const suspended = scene.history.beginJournal({ label: 'earlier' });
    suspended.suspend();
    scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 3 });
      expect(() => scene.history.beginJournal({ label: 'session' })).toThrow(/batch/);
      expect(() => scene.history.resumeJournal(suspended)).toThrow(/batch/);
    });
    expect(scene.history.undoDepth()).toBe(1);
    expect(x()).toBe(3);
  });

  it('refuses undo, redo and a history jump, through the scene and through history, untracked too', () => {
    const { scene, id } = setup();
    scene.setPose(id, { ...POSE, x: 1 });
    scene.setPose(id, { ...POSE, x: 2 });
    scene.undo();
    const depth = scene.history.undoDepth();
    scene.batch('Edit', () => {
      for (const step of [
        () => scene.undo(), () => scene.redo(), () => scene.jumpToHistoryIndex(0),
        () => scene.history.undo(), () => scene.history.redo(), () => scene.history.goto(0),
        () => scene.untracked(() => scene.undo()),
      ]) expect(step).toThrow(/batch/);
      scene.setPose(id, { ...POSE, x: 7 });
    });
    expect(scene.history.undoDepth()).toBe(depth + 1);
  });
});

describe('changing a stack inside scene.batch', () => {
  it('refuses every verb that changes a stack, so a batch that throws leaves redo and branches as they were', () => {
    const { scene, id } = setup();
    scene.setPose(id, { ...POSE, x: 1 });
    scene.setPose(id, { ...POSE, x: 2 });
    scene.undo();
    const saved = scene.serializeHistory();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setPose(id, { ...POSE, x: 3 });
    journal.undo();
    expect(() => scene.batch('Edit', () => {
      scene.setPose(id, { ...POSE, x: 7 });
      for (const step of [
        () => journal.dropRedo(), () => scene.history.dropRedo(), () => scene.history.clear(),
        () => scene.history.prune(0), () => scene.history.switchBranch(0), () => scene.history.dropBranch?.(0),
        () => scene.history.restore(saved), () => scene.restoreHistory(saved),
      ]) expect(step).toThrow(/batch/);
      throw new Error('refused');
    })).toThrow('refused');
    expect(journal.canRedo()).toBe(true);
    journal.cancel();
    expect(scene.canRedo()).toBe(true);
    expect(scene.history.undoDepth()).toBe(1);
  });
});

it('rolls back an outside attachment while its newly added node still exists', () => {
  const { scene } = setup();
  const attachments = new Set<string>();
  expect(() => scene.batch('Attach', () => {
    const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: {} });
    const attach: Op = {
      apply: () => { attachments.add(id); },
      invert: () => ({
        apply: () => {
          if (!scene.get(id)) throw new Error('attachment lost its node');
          attachments.delete(id);
        },
        invert: () => attach,
      }),
    };
    attach.apply(undefined);
    scene.history.recordEntry([attach], 'Attach');
    throw new Error('failed edit');
  })).toThrow('failed edit');
  expect(attachments.size).toBe(0);
  expect(scene.roots).toHaveLength(1);
});
