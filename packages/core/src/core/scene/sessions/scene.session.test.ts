import { describe, it, expect } from 'vitest';
import { createEditingSession } from './editingSession';
import { createScene } from '../scene';
import { asNodeId } from '../types';

const POSE = { x: 0, y: 0, width: 10, height: 10 };
const A = asNodeId('a');

function makeScene() {
  const scene = createScene<{ label: string }, 'default'>({ systemLayers: [{ id: 'default' }] });
  scene.add({ id: A, kind: 'mark', layer: 'default', pose: { ...POSE }, data: { label: 'a' } });
  scene.history.clear();
  const x = () => scene.get(A)!.pose.x;
  return { scene, x };
}

describe('scene.history.beginSession', () => {
  it('takes back the scene\'s own edits made since, and its subscribers hear the discard once', () => {
    const { scene, x } = makeScene();
    const session = scene.history.beginSession();
    scene.setPose(A, { ...POSE, x: 5 });
    scene.setPose(A, { ...POSE, x: 9 });
    let heard = 0;
    scene.subscribe(() => { heard++; });
    session.discard();
    expect(x()).toBe(0);
    expect(heard).toBe(1);
    expect(scene.history.undoDepth()).toBe(0);
    expect(session.isOpen()).toBe(false);
  });

  it('refuses inside a batch, and while a journal is open', () => {
    const { scene } = makeScene();
    const journal = scene.history.beginJournal({ label: 'j' });
    expect(() => scene.history.beginSession()).toThrow(/journal/);
    journal.cancel();
    const session = scene.history.beginSession();
    scene.setPose(A, { ...POSE, x: 5 });
    expect(() => scene.batch('b', () => session.discard())).toThrow();
    expect(session.isOpen()).toBe(true);
  });

  it('refuses to begin in a read-only editing session', () => {
    const { scene } = makeScene();
    const viewer = createEditingSession(scene, { readOnly: true });
    expect(() => viewer.history.beginSession()).toThrow(/read-only/);
  });
});
