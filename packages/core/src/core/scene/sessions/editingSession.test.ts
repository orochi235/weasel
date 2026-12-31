import { describe, it, expect, vi } from 'vitest';
import { createScene } from '../scene';
import { createEditingSession, documentScene, isEditingSession, readingWith } from './editingSession';
import { documentOf } from '../saving/documentOf';
import { effectivePose } from '../posing/effectivePose';
import { unionOfChildren } from '../nodeFields/kitRegistry';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const box = (x: number, y: number, w = 10, h = 10): RectPose => ({ x, y, width: w, height: h });

function makeScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const add = (x = 0) => scene.add({ kind: 'mark', layer: 'main', pose: box(x, 0), data: {} });
  return { scene, add };
}

describe('createEditingSession — what a session owns', () => {
  it('selects apart from the scene and from another session', () => {
    const { scene, add } = makeScene();
    const [a, b, c] = [add(), add(10), add(20)];
    const one = createEditingSession(scene);
    const two = createEditingSession(scene);

    scene.setSelection([a]);
    one.setSelection([b]);
    two.setSelection([c]);

    expect(scene.getSelection()).toEqual([a]);
    expect(one.getSelection()).toEqual([b]);
    expect(two.getSelection()).toEqual([c]);
  });

  it('previews and scrolls apart, over the document they share', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    const two = createEditingSession(scene);

    one.overrides.set(a, { pose: box(50, 0) });
    one.scroll.set(a, { x: 5, y: 0 });

    expect(effectivePose(one, one.get(a)!)).toEqual(box(50, 0));
    expect(effectivePose(two, two.get(a)!)).toEqual(box(0, 0));
    expect(effectivePose(scene, scene.get(a)!)).toEqual(box(0, 0));
    expect(two.scroll.get(a)).toBeUndefined();
    expect(scene.scroll.get(a)).toBeUndefined();

    two.setPose(a, box(30, 0));
    expect(one.get(a)!.pose).toEqual(box(30, 0));
    expect(scene.get(a)!.pose).toEqual(box(30, 0));
    expect(documentOf(one).overrides.has(a)).toBe(false);
  });

  it('derives a container from the previews of the session reading it', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({ kind: 'group', layer: 'main', pose: box(0, 0, 0, 0), data: {}, dependsOn: 'children', derivePose: unionOfChildren });
    const m = scene.add({ kind: 'mark', parent: g, layer: 'main', pose: box(0, 0), data: {} });
    const one = createEditingSession(scene);
    const two = createEditingSession(scene);

    one.overrides.set(m, { pose: box(90, 0) });
    expect(effectivePose(one, one.get(g)!)).toEqual(box(90, 0));
    expect(effectivePose(two, two.get(g)!)).toEqual(box(0, 0));
    expect(effectivePose(one, one.get(g)!)).toEqual(box(90, 0));
  });

  it('drops a removed node from every session, and loadState clears every session', () => {
    const { scene, add } = makeScene();
    const [a, b] = [add(), add(10)];
    const one = createEditingSession(scene);
    one.setSelection([a, b]);
    one.overrides.set(b, { pose: box(5, 5) });
    scene.setSelection([a]);

    scene.remove(a);
    expect(one.getSelection()).toEqual([b]);
    expect(scene.getSelection()).toEqual([]);

    one.scroll.set(b, { x: 1, y: 1 });
    scene.loadState(scene.toJSON());
    expect(one.overrides.ids()).toEqual([]);
    expect([...one.scroll.ids()]).toEqual([]);
    expect(one.getSelection()).toEqual([b]);
  });

  it('tells a session\'s subscribers when loadState drops ids it had selected', () => {
    const { scene, add } = makeScene();
    const empty = scene.toJSON();
    const a = add();
    const one = createEditingSession(scene);
    one.setSelection([a]);
    const heard = vi.fn();
    one.subscribe(heard);
    const before = one.getVersion();

    scene.loadState(empty);
    expect(one.getSelection()).toEqual([]);
    expect(heard).toHaveBeenCalled();
    expect(one.getVersion()).toBeGreaterThan(before);
  });

  it('keeps a node\'s previews and scroll when the edit removing it throws and is reverted', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    one.overrides.set(a, { pose: box(5, 5) });
    one.scroll.set(a, { x: 0, y: 200 });
    scene.scroll.set(a, { x: 0, y: 50 });
    expect(() => scene.batch('remove', () => { scene.remove(a); throw new Error('later step'); })).toThrow('later step');
    expect(scene.get(a)).toBeDefined();
    expect(one.overrides.ids()).toEqual([a]);
    expect(one.scroll.get(a)).toEqual({ x: 0, y: 200 });
    expect(scene.scroll.get(a)).toEqual({ x: 0, y: 50 });
    scene.remove(a);
    expect(one.overrides.ids()).toEqual([]);
    expect(one.scroll.get(a)).toBeUndefined();
  });

  it('tells its subscribers of its own selection and of document edits, and the scene of neither selection', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    const heardOne = vi.fn();
    const heardScene = vi.fn();
    one.subscribe(heardOne);
    scene.subscribe(heardScene);

    const before = one.getVersion();
    one.setSelection([a]);
    expect(heardOne).toHaveBeenCalledTimes(1);
    expect(heardScene).not.toHaveBeenCalled();
    expect(one.getVersion()).toBeGreaterThan(before);
    expect(one.getContentVersion()).toBe(scene.getContentVersion());

    scene.setPose(a, box(1, 0));
    expect(heardOne).toHaveBeenCalledTimes(2);
    expect(heardScene).toHaveBeenCalledTimes(1);
  });

  it("does not tell a session's subscribers of the scene's own selection", () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    const heardOne = vi.fn();
    one.subscribe(heardOne);
    const before = one.getVersion();
    scene.setSelection([a]);
    expect(heardOne).not.toHaveBeenCalled();
    expect(one.getVersion()).toBe(before);
    scene.setPose(a, box(1, 0));
    expect(heardOne).toHaveBeenCalledTimes(1);
  });

  it('opens over a session’s document, and refuses a document reading', () => {
    const { scene } = makeScene();
    const one = createEditingSession(scene);
    expect(createEditingSession(one).document).toBe(scene);
    expect(isEditingSession(one)).toBe(true);
    expect(isEditingSession(scene)).toBe(false);
    expect(() => createEditingSession(documentOf(scene))).toThrow(/documentOf/);
  });
});

describe('createEditingSession — one history, and whose selection it restores', () => {
  it('records the selection of the session an edit is made through', () => {
    const { scene, add } = makeScene();
    const [a, b] = [add(), add(10)];
    const one = createEditingSession(scene);
    scene.setSelection([a]);
    one.setSelection([b]);

    one.setPose(b, box(40, 0));
    one.setSelection([]);
    expect(scene.canUndo()).toBe(true);

    one.undo();
    expect(one.getSelection()).toEqual([b]);
    expect(scene.getSelection()).toEqual([a]);
    expect(scene.get(b)!.pose).toEqual(box(10, 0));
  });

  it('restores the selection into the session that steps history, whichever made the edit', () => {
    const { scene, add } = makeScene();
    const [a, b] = [add(), add(10)];
    const one = createEditingSession(scene);
    const two = createEditingSession(scene);
    one.setSelection([a]);
    one.setPose(a, box(40, 0));
    two.setSelection([b]);

    two.undo();
    expect(two.getSelection()).toEqual([a]);
    expect(one.getSelection()).toEqual([a]);
    expect(scene.getSelection()).toEqual([]);

    // A redo restores what the last session to undo the entry held when it undid, into the session redoing.
    two.setSelection([]);
    scene.redo();
    expect(scene.getSelection()).toEqual([b]);
    expect(two.getSelection()).toEqual([]);
    expect(scene.get(a)!.pose).toEqual(box(40, 0));
  });

  it('steps through its history dep as itself', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    one.setSelection([a]);
    one.setPose(a, box(40, 0));
    one.setSelection([]);

    one.history.undo();
    expect(one.getSelection()).toEqual([a]);
    expect(scene.getSelection()).toEqual([]);
  });

  it('steps a journal its history dep opened, and one opened inside it, as itself', () => {
    const { scene, add } = makeScene();
    const [a, b] = [add(), add(10)];
    const one = createEditingSession(scene);
    scene.setSelection([a]);
    const mode = one.history.beginJournal({ label: 'mode' });
    const stroke = mode.beginJournal({ label: 'stroke' });
    one.setSelection([b]);
    one.setPose(b, box(40, 0));
    one.setSelection([]);

    stroke.undo();
    expect(one.getSelection()).toEqual([b]);
    expect(scene.getSelection()).toEqual([a]);
    stroke.commit('Stroke');
    expect(one.history.activeJournal?.()).toBe(mode);
    mode.suspend();
    one.history.resumeJournal(mode);
    expect(one.history.activeJournal?.()).toBe(mode);
    mode.cancel();
  });

  it.each(['another session', 'the scene'])('resumes a journal it opened, and one inside it, through %s', (through) => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    const other = through === 'the scene' ? scene : createEditingSession(scene);
    const mode = one.history.beginJournal({ label: 'mode' });
    const stroke = mode.beginJournal({ label: 'stroke' });
    stroke.suspend();
    other.history.resumeJournal(stroke);
    expect(stroke.isActive()).toBe(true);
    stroke.commit();
    mode.suspend();
    other.history.resumeJournal(mode);
    other.setPose(a, box(40, 0));
    expect(mode.canUndo()).toBe(true);
    mode.cancel();
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
  });

  it('refuses a journal opened on another scene', () => {
    const journal = createEditingSession(makeScene().scene).history.beginJournal({ label: 'mode' });
    journal.suspend();
    expect(() => createEditingSession(makeScene().scene).history.resumeJournal(journal)).toThrow(/another history/);
    expect(journal.isActive()).toBe(false);
  });

  it('puts back another session’s selection when a removal it narrowed is reverted', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    one.setSelection([a]);
    expect(() => scene.batch('remove', () => { scene.remove(a); throw new Error('later step'); })).toThrow('later step');
    expect(scene.get(a)).toBeDefined();
    expect(one.getSelection()).toEqual([a]);
  });

  it('puts back the acting session’s selection when a batch is refused', () => {
    const { scene, add } = makeScene();
    const a = add();
    const one = createEditingSession(scene);
    one.setSelection([a]);
    expect(() => one.batch('fail', () => {
      one.setSelection([]);
      one.setPose(a, box(9, 9));
      throw new Error('refused');
    })).toThrow('refused');
    expect(one.getSelection()).toEqual([a]);
    expect(scene.get(a)!.pose).toEqual(box(0, 0));
  });

  it('shares the one history: an edit through either is undone through the other', () => {
    const { scene, add } = makeScene();
    const a: NodeId = add();
    const one = createEditingSession(scene);
    const before = scene.historyEntries().length;
    one.setPose(a, box(40, 0));
    expect(scene.historyEntries()).toHaveLength(before + 1);
    expect(one.historyEntries()).toEqual(scene.historyEntries());
    scene.undo();
    expect(one.get(a)!.pose).toEqual(box(0, 0));
  });
});

describe('readingWith', () => {
  it('reads through its overrides and answers its scene as the document, under a session and a documentOf too', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const overrides = { ...scene.overrides };
    const reading = readingWith(scene, overrides);
    expect(reading.overrides).toBe(overrides);
    expect(reading.layers).toBe(scene.layers);
    expect(documentScene(reading)).toBe(scene);
    expect(documentScene(readingWith(documentOf(scene), overrides))).toBe(scene);
    expect(documentScene(readingWith(createEditingSession(scene), overrides))).toBe(scene);
  });
});

it.each([false, true])('attributes document value edits to the editing session (batch: %s)', (batch) => {
  const { scene, add } = makeScene();
  const a = add();
  const b = add(10);
  const session = createEditingSession(scene);
  scene.setSelection([a]);
  session.setSelection([b]);
  const edit = () => session.doc.set('app:theme', 'dark');
  if (batch) session.batch('theme', edit);
  else edit();
  session.setSelection([]);
  session.history.undo();
  expect(session.getSelection()).toEqual([b]);
  expect(scene.doc.get('app:theme')).toBeUndefined();
});

it('delivers journal lifecycle edits outside the session that opened the journal', () => {
  const { scene, add } = makeScene();
  const a = add();
  const b = add(10);
  const session = createEditingSession(scene);
  scene.setSelection([a]);
  session.setSelection([b]);
  const heard = vi.fn(() => scene.setPose(a, box(20, 0)));
  const off = scene.history.observeJournal!(heard);
  const journal = session.history.beginJournal({ label: 'edit' });
  off();
  session.setSelection([]);
  session.history.undo();
  expect(session.getSelection()).toEqual([a]);
  journal.cancel();
  expect(heard).toHaveBeenCalledTimes(1);
});
