import { describe, it, expect } from 'vitest';
import { createEditingSession } from './editingSession';
import { createScene } from '../scene';
import { asNodeId } from '../types';
import { createSetPoseOp } from 'core/ops/setPose';
import { createHistory } from 'core/ops/createHistory';

const POSE = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');

function makeScene() {
  const scene = createScene<{ label: string }, 'default'>({ systemLayers: [{ id: 'default' }] });
  scene.add({ id: A, kind: 'mark', layer: 'default', pose: { ...POSE }, data: { label: 'a' } });
  scene.history.clear();
  const adapter = { setPose: (id: string, pose: unknown) => { scene.setPose(asNodeId(id), pose as typeof POSE); } };
  const move = (from: number, to: number) =>
    scene.applyBatch([createSetPoseOp({ id: A, from: { ...POSE, x: from }, to: { ...POSE, x: to } })], 'move', adapter);
  const x = () => scene.get(A)!.pose.x;
  return { scene, move, x };
}

describe('Scene — openJournals', () => {
  it('reports child journal lifecycle changes through the parent journal', () => {
    const { scene } = makeScene();
    const parent = scene.history.beginJournal({ label: 'parent' });
    let changes = 0;
    const off = parent.observeJournal!(() => { changes++; });
    const child = parent.beginJournal({ label: 'child' });
    child.suspend();
    parent.resumeJournal(child);
    expect(changes).toBe(3);
    off();
    child.cancel();
    expect(changes).toBe(3);
    parent.cancel();
  });

  it('answers the journals loadState refuses for: suspended ones, and the accessor\'s', () => {
    const { scene } = makeScene();
    const saved = scene.toJSON();
    const own = scene.history.beginJournal({ label: 'session' });
    own.suspend();
    expect(scene.history.activeJournal?.()).toBeNull();
    expect(scene.history.openJournals()).toEqual([own]);
    expect(() => scene.loadState(saved)).toThrow(/journal is open/);
    const other = createHistory(undefined).beginJournal({ label: 'other' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    expect(scene.history.openJournals()).toEqual([own, scene.history.activeJournal!()]);
    scene.history.resumeJournal(own);
    own.commit();
    other.cancel();
    expect(scene.history.openJournals()).toEqual([]);
    expect(() => scene.loadState(saved)).not.toThrow();
  });
});

describe('Scene — resuming a journal opened under an accessor journal', () => {
  it('resumes one opened inside a journal of a separate history, and edits land in it again', () => {
    const { scene, move, x } = makeScene();
    const other = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    const child = scene.history.beginJournal({ label: 'session' });
    child.suspend();
    expect(() => scene.history.resumeJournal(child)).not.toThrow();
    expect(child.isActive()).toBe(true);
    move(0, 5);
    expect(x()).toBe(5);
    expect(child.entries().undo).toHaveLength(1);
    child.commit();
    expect(other.entries().undo).toHaveLength(1);
  });

  it('resumes one an editing session opened and suspended', () => {
    const { scene } = makeScene();
    const other = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    const session = createEditingSession(scene);
    const child = session.history.beginJournal({ label: 'session' });
    child.suspend();
    session.history.resumeJournal(child);
    expect(child.isActive()).toBe(true);
    const grandchild = child.beginJournal({ label: 'inner' });
    grandchild.suspend();
    child.resumeJournal(grandchild);
    expect(grandchild.isActive()).toBe(true);
  });

  it('still resumes one whose parent was opened on scene.history', () => {
    const { scene } = makeScene();
    const outer = scene.history.beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (outer.isActive() ? outer : null));
    const child = scene.history.beginJournal({ label: 'session' });
    child.suspend();
    scene.history.resumeJournal(child);
    expect(child.isActive()).toBe(true);
  });
});

describe('Scene — applyBatch under a journal opened on scene.history', () => {
  it('applies adapter-driven ops against the call-site adapter', () => {
    const { scene, move, x } = makeScene();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));

    move(0, 5);
    expect(x()).toBe(5);
    expect(scene.history.undoDepth()).toBe(0);
    expect(journal.entries().undo).toHaveLength(1);
  });

  it('undoes and redoes inside the session, then as one step once committed', () => {
    const { scene, move, x } = makeScene();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));

    move(0, 5);
    move(5, 9);
    journal.undo();
    expect(x()).toBe(5);
    journal.redo();
    expect(x()).toBe(9);

    journal.commit('Move');
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
    scene.redo();
    expect(x()).toBe(9);
  });

  it('cancel rewinds the session', () => {
    const { scene, move, x } = makeScene();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));

    move(0, 5);
    move(5, 9);
    journal.cancel();
    expect(x()).toBe(0);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('undo and redo step the open journal, and the scene history once it closes', () => {
    const { scene, move, x } = makeScene();
    move(0, 2);
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));

    move(2, 5);
    move(5, 9);
    expect(scene.canUndo()).toBe(true);
    scene.undo();
    expect(x()).toBe(5);
    scene.history.undo();
    expect(x()).toBe(2);
    // The session is empty; the move before it is not the session's to take back.
    expect(scene.canUndo()).toBe(false);
    expect(scene.undo()).toBe(false);
    expect(x()).toBe(2);
    scene.redo();
    expect(x()).toBe(5);
    expect(scene.history.undoDepth()).toBe(1);

    journal.suspend();
    expect(scene.canUndo()).toBe(true);
    scene.undo();
    expect(x()).toBe(0);
  });
});

describe('Scene — a journal opened on scene.history with no accessor', () => {
  it('takes the edits made while it is open', () => {
    const { scene, move, x } = makeScene();
    const journal = scene.history.beginJournal({ label: 'stroke' });
    move(0, 5);
    expect(scene.history.undoDepth()).toBe(0);
    journal.commit('Stroke');
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(x()).toBe(0);
  });

  it('opens inside the one already open, landing there as one entry', () => {
    const { scene, move, x } = makeScene();
    const mode = scene.history.beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (mode.isActive() ? mode : null));
    move(0, 2);
    const stroke = scene.history.beginJournal({ label: 'stroke' });
    move(2, 5);
    move(5, 9);
    stroke.commit('Stroke');
    expect(mode.entries().undo.map((e) => e.label)).toEqual(['move', 'Stroke']);
    scene.undo();
    expect(x()).toBe(2);
    mode.commit('Mode');
    expect(scene.history.undoDepth()).toBe(1);
  });

  it('canceled inside another, leaves the outer one as it was', () => {
    const { scene, move, x } = makeScene();
    const mode = scene.history.beginJournal({ label: 'mode' });
    move(0, 2);
    const stroke = scene.history.beginJournal({ label: 'stroke' });
    move(2, 7);
    stroke.cancel();
    expect(x()).toBe(2);
    move(2, 3);
    expect(mode.entries().undo).toHaveLength(2);
  });
});

describe('Scene — a journal the accessor installs from another history', () => {
  it('undoes and redoes through scene.undo with recording held off and subscribers told', () => {
    const { scene, move, x } = makeScene();
    const journal = createHistory(undefined).beginJournal({ label: 'session' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));
    move(0, 5);
    let heard = 0;
    scene.subscribe(() => { heard++; });
    expect(scene.undo()).toBe(true);
    expect(x()).toBe(0);
    expect(journal.entries().undo).toHaveLength(0);
    expect(journal.canRedo()).toBe(true);
    expect(heard).toBeGreaterThan(0);
    expect(scene.redo()).toBe(true);
    expect(x()).toBe(5);
    expect(journal.entries().undo).toHaveLength(1);
  });
});

describe('Scene — journal state its subscribers hear', () => {
  it('notifies when opening, suspending or resuming a journal changes what canUndo answers', () => {
    const { scene, move } = makeScene();
    move(0, 5);
    let heard = 0;
    scene.subscribe(() => { heard++; });
    const seen: boolean[] = [];
    const note = (fn: () => void) => { const before = heard; fn(); expect(heard).toBeGreaterThan(before); seen.push(scene.canUndo()); };
    let journal!: ReturnType<typeof scene.history.beginJournal>;
    note(() => { journal = scene.history.beginJournal({ label: 'session' }); });
    note(() => journal.suspend());
    note(() => scene.history.resumeJournal(journal));
    expect(seen).toEqual([false, true, false]);
  });
});

describe('Scene — history.goto holds to the History contract', () => {
  it('throws a RangeError for a depth outside the entries or not whole, and while a journal is open', () => {
    const { scene, move, x } = makeScene();
    move(0, 5);
    move(5, 9);
    for (const n of [-1, 3, 1.5, NaN, Infinity]) expect(() => scene.history.goto(n), String(n)).toThrow(RangeError);
    expect(x()).toBe(9);
    scene.history.goto(1);
    expect(x()).toBe(5);
    const journal = scene.history.beginJournal({ label: 'session' });
    expect(() => scene.history.goto(0)).toThrow(/journal/);
    journal.cancel();
    expect(x()).toBe(5);
  });
});

describe('Scene — loadState with a journal open', () => {
  it('throws and leaves the document and the journal as they were', () => {
    const { scene, x } = makeScene();
    const json = scene.toJSON();
    const journal = scene.history.beginJournal({ label: 'session' });
    scene.setPose(A, { ...POSE, x: 7 });
    expect(() => scene.loadState(json)).toThrow(/journal/);
    expect(x()).toBe(7);
    journal.cancel();
    expect(x()).toBe(0);
    scene.loadState(json);
  });

  it('throws while a suspended journal is open too', () => {
    const { scene } = makeScene();
    const json = scene.toJSON();
    scene.history.beginJournal({ label: 'session' }).suspend();
    expect(() => scene.loadState(json)).toThrow(/journal/);
  });
});

describe('Scene — a journal opened inside one the accessor installs', () => {
  it('closes with that journal, so loadState is accepted after it', () => {
    const { scene } = makeScene();
    const json = scene.toJSON();
    for (const suspend of [false, true]) {
      const mode = createHistory(undefined).beginJournal({ label: 'mode' });
      scene.setActiveJournalAccessor(() => (mode.isActive() ? mode : null));
      const stroke = scene.history.beginJournal({ label: 'stroke' });
      if (suspend) stroke.suspend();
      mode.cancel();
      scene.setActiveJournalAccessor(() => null);
      expect(() => scene.loadState(json), `suspended: ${suspend}`).not.toThrow();
    }
  });
});

describe('Scene — a batch over an accessor journal', () => {
  it('lands on the journal edits went to when it opened, though the accessor is cleared before it closes', () => {
    const { scene, x } = makeScene();
    const other = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    scene.batch('Edit', () => {
      scene.setPose(A, { ...POSE, x: 5 });
      scene.setActiveJournalAccessor(null);
    });
    expect(other.entries().undo).toHaveLength(1);
    expect(scene.history.undoDepth()).toBe(0);
    other.cancel();
    expect(x()).toBe(0);
  });
});

describe('Scene — a journal the accessor answers is tracked until it closes', () => {
  it('counts one suspended through its own history as unclosed, so loadState refuses until it closes', () => {
    const { scene, move } = makeScene();
    const saved = scene.toJSON();
    const other = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    move(0, 5);
    const adopted = scene.history.activeJournal!();
    other.suspend();
    expect(scene.history.activeJournal?.()).toBeNull();
    expect(scene.history.openJournals()).toEqual([adopted]);
    expect(() => scene.loadState(saved)).toThrow(/journal is open/);
  });

  it('forgets one that closed, and loadState is accepted after it', () => {
    const { scene, move } = makeScene();
    const saved = scene.toJSON();
    const history = createHistory(undefined);
    const other = history.beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    move(0, 5);
    other.suspend();
    history.resumeJournal(other);
    other.cancel();
    expect(scene.history.openJournals()).toEqual([]);
    expect(() => scene.loadState(saved)).not.toThrow();
  });

  it('tells the scene subscribers when closing it directly closes a journal opened inside it', () => {
    const { scene, move } = makeScene();
    move(0, 5);
    const other = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (other.isActive() ? other : null));
    scene.history.beginJournal({ label: 'session' });
    expect(scene.canUndo()).toBe(false);
    const heard: boolean[] = [];
    scene.subscribe(() => heard.push(scene.canUndo()));
    other.cancel();
    expect(scene.canUndo()).toBe(true);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.at(-1)).toBe(true);
    expect(scene.history.openJournals()).toEqual([]);
  });

  it('tells the scene subscribers once for a suspend made through its own wrapper', () => {
    const { scene } = makeScene();
    const own = scene.history.beginJournal({ label: 'session' });
    let heard = 0;
    scene.subscribe(() => { heard++; });
    own.suspend();
    expect(heard).toBe(1);
    scene.history.resumeJournal(own);
    expect(heard).toBe(2);
    own.commit();
    expect(heard).toBe(3);
  });
});

describe('Scene — a history listener that writes while a step replays', () => {
  const B = asNodeId('b');
  const setup = () => {
    const made = makeScene();
    made.scene.add({ id: B, kind: 'mark', layer: 'default', pose: { ...POSE }, data: { label: 'b' } });
    made.scene.history.clear();
    const bx = () => made.scene.get(B)!.pose.x;
    /** A listener that writes `b` the first time it is called once armed. */
    const writer = () => {
      const state = { armed: false, wrote: false };
      const listen = () => {
        if (!state.armed || state.wrote) return;
        state.wrote = true;
        made.scene.setPose(B, { ...POSE, x: 7 });
      };
      return { state, listen };
    };
    return { ...made, bx, writer };
  };

  it.each(['apply', 'bare', 'registered'] as const)('delivers the %s edit before its observer’s edit', (kind) => {
    const { scene, x, bx, writer } = setup();
    const w = writer();
    w.state.armed = true;
    scene.history.observe(w.listen);
    const heard: string[] = [];
    scene.history.observe((step) => {
      for (const entry of step.entries) for (const op of entry.applied) {
        heard.push((op.args as { id?: string } | null)?.id ?? op.name ?? '');
      }
    });
    const pose = { ...POSE, x: 5 };
    const label = kind === 'registered' ? 'app:move' : 'Move';
    if (kind === 'apply') {
      scene.history.apply({ apply: () => { scene.setPose(A, pose); }, invert: () => ({ apply: () => {}, invert: () => { throw new Error('unused'); } }) }, label);
    } else if (kind === 'bare') {
      scene.setPose(A, pose);
    } else {
      scene.registerOp('app:move', { apply: () => { scene.setPose(A, pose); }, revert: () => { scene.setPose(A, POSE); } });
      scene.recordOp({ kind: 'app:move', payload: null });
    }
    expect(heard).toEqual([kind === 'registered' ? 'app:move' : A, B]);
    expect(scene.history.undoDepth()).toBe(2);
    scene.undo();
    expect([x(), bx()]).toEqual([5, 0]);
  });

  it('a journal cancel: the write is one undoable entry on the stack current after it', () => {
    const { scene, move, x, bx, writer } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    move(0, 5);
    const w = writer();
    journal.subscribe(w.listen);
    w.state.armed = true;
    journal.cancel();
    expect([x(), bx()]).toEqual([0, 7]);
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(bx()).toBe(0);
  });

  it('a journal undo: the write is one undoable entry on the journal', () => {
    const { scene, move, x, bx, writer } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    move(0, 5);
    const w = writer();
    journal.subscribe(w.listen);
    w.state.armed = true;
    journal.undo();
    expect([x(), bx()]).toEqual([0, 7]);
    expect(journal.entries().undo).toHaveLength(1);
    journal.undo();
    expect(bx()).toBe(0);
  });

  it.each(['undo', 'jumpToHistoryIndex'] as const)('scene.%s: the write is one undoable entry on the scene history', (verb) => {
    const { scene, move, x, bx, writer } = setup();
    move(0, 5);
    const w = writer();
    scene.history.subscribe(w.listen);
    w.state.armed = true;
    if (verb === 'undo') scene.undo();
    else scene.jumpToHistoryIndex(0);
    expect([x(), bx()]).toEqual([0, 7]);
    expect(scene.history.undoDepth()).toBe(1);
    scene.undo();
    expect(bx()).toBe(0);
  });

  it('hears each notice once, in order, after the step', () => {
    const { scene, move } = setup();
    move(0, 5);
    move(5, 6);
    const heard: number[] = [];
    scene.history.observe((step) => heard.push(step.entries.length));
    scene.jumpToHistoryIndex(0);
    expect(heard).toEqual([2]);
  });
});

it.each([false, true])('captures writes through an accessor journal once (session: %s)', (session) => {
  const { scene, x } = makeScene();
  const raw = createHistory(undefined).beginJournal({ label: 'outer' });
  scene.setActiveJournalAccessor(() => raw.isActive() ? raw : null);
  const writer = session ? createEditingSession(scene) : scene;
  const journal = writer.history.activeJournal!()!;
  const pose = (from: number, to: number) => ({
    apply: () => { writer.setPose(A, { ...POSE, x: to }); },
    invert: () => pose(to, from),
  });
  journal.applyOps([pose(0, 7)], 'move');
  expect(x()).toBe(7);
  expect(raw.entries().undo).toHaveLength(1);
  journal.undo();
  expect(x()).toBe(0);
  expect(raw.entries().undo).toHaveLength(0);
  journal.redo();
  expect(x()).toBe(7);
  expect(raw.entries().undo).toHaveLength(1);
});
