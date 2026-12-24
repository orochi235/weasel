import { expect, it } from 'vitest';
import { HOME_VIEW, type SceneCanvasApi, type View } from '@weasel-js/core';
import { ID, createFirstScene } from '../47-diagram/document';
import { baselineOf, restoreBaseline, type ReplayTarget } from './baseline';

/** A target over Stoat's first document, whose canvas is only a camera and a list of who waits for a paint. */
function setUp() {
  const scene = createFirstScene();
  const waiting = new Set<() => void>();
  let view: View = HOME_VIEW;
  let tool: string | null = null;
  const canvas = {
    getView: () => view,
    setView: (next: View) => { view = next; },
    requestRedraw: () => {},
    subscribeFrame: (listener: () => void) => {
      waiting.add(listener);
      return () => waiting.delete(listener);
    },
  } as unknown as SceneCanvasApi;
  const target: ReplayTarget = { scene, canvas, tool: () => tool, setTool: (id) => { tool = id; } };
  const lift = () => {
    const { pose } = scene.get(ID.start)!;
    scene.setPose(ID.start, { ...pose, y: pose.y - 10 });
  };
  return { target, scene, waiting, lift, paint: () => { for (const heard of [...waiting]) heard(); } };
}

it('puts back everything the recorded input is read against, from the JSON a recording is saved as', async () => {
  const { target, scene, lift, paint } = setUp();
  const opened = scene.get(ID.start)!.pose;
  lift();
  const lifted = scene.get(ID.start)!.pose;
  scene.setSelection([ID.start]);
  target.setTool('select');
  const baseline = JSON.parse(JSON.stringify(baselineOf(target)));

  scene.undo();
  scene.setSelection([ID.later]);
  target.setTool('hand');
  target.canvas.setView({ ...HOME_VIEW, x: 50 });
  const restored = restoreBaseline(target, baseline);
  paint();
  await restored;
  expect(scene.get(ID.start)!.pose).toEqual(lifted);
  expect(scene.getSelection()).toEqual([ID.start]);
  expect(target.tool()).toBe('select');
  expect(target.canvas.getView()).toEqual(HOME_VIEW);
  // The history from before the recording is back, so a recorded Undo has its entry.
  scene.undo();
  expect(scene.get(ID.start)!.pose).toEqual(opened);
});

it('restores an empty selection and no active tool as such', async () => {
  const { target, scene, paint } = setUp();
  const baseline = baselineOf(target);
  scene.setSelection([ID.start]);
  target.setTool('hand');
  const restored = restoreBaseline(target, baseline);
  paint();
  await restored;
  expect(scene.getSelection()).toEqual([]);
  expect(target.tool()).toBeNull();
});

it('stops waiting for a paint when the replay is stopped', async () => {
  const { target, waiting } = setUp();
  const stop = new AbortController();
  const restored = restoreBaseline(target, baselineOf(target), stop.signal);
  expect(waiting.size).toBe(1);
  stop.abort();
  await restored;
  expect(waiting.size).toBe(0);
});
