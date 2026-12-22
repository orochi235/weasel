import { expect, it, vi } from 'vitest';
import { d3Bind } from './bind';
import { makeAnimator, makeScene } from './pbt.fixture';
import { settled } from './transitionRig.fixture';

it.each(['interrupt', 'start'] as const)('drops the old node as lost when the replacement calls %s', async (operation) => {
  const scene = makeScene();
  const clock = makeAnimator();
  const bind = () => d3Bind(scene, ['a'], { key: (d) => d, animator: clock.animator }).pose(() => ({ x: 0, y: 0, width: 10, height: 10 })).join();
  const original = bind();
  const end = vi.fn();
  const interrupt = vi.fn();
  const done = original.transition().delay(Infinity).on('end', end).on('interrupt', interrupt).end();
  scene.remove(original.ids[0]);
  const replacement = bind();
  if (operation === 'interrupt') replacement.interrupt();
  else void replacement.transition().end();
  expect(await settled(done)).toBe(true);
  expect(end).toHaveBeenCalledOnce();
  expect(interrupt).not.toHaveBeenCalled();
  clock.dispose();
});

it('remembers an interrupt on a finished transition when chaining later', async () => {
  const scene = makeScene();
  const clock = makeAnimator();
  const selection = d3Bind(scene, ['a'], { key: (d) => d, animator: clock.animator }).pose(() => ({ x: 0, y: 0, width: 10, height: 10 })).join();
  const parent = selection.transition().duration(0);
  const done = parent.end();
  clock.advance(0);
  await done;
  parent.interrupt();
  const start = vi.fn();
  const child = parent.transition().duration(0).on('start', start).end();
  clock.advance(0);
  expect(await settled(child)).toBe(true);
  expect(start).not.toHaveBeenCalled();
  clock.dispose();
});

it.each([500, Infinity])('settles a delay of %s when the animator is disposed', async (delay) => {
  const scene = makeScene();
  const clock = makeAnimator();
  const selection = d3Bind(scene, ['a'], { key: (d) => d, animator: clock.animator })
    .pose(() => ({ x: 0, y: 0, width: 10, height: 10 })).join();
  const start = vi.fn();
  const interrupt = vi.fn();
  const end = selection.transition().delay(delay).on('start', start).on('interrupt', interrupt).end();
  clock.dispose();
  clock.advance(1000);
  expect(await settled(end)).toBe(true);
  expect(start).not.toHaveBeenCalled();
  expect(interrupt).toHaveBeenCalledOnce();
});

it('waits on the paused and scaled animator clock', async () => {
  const scene = makeScene();
  const clock = makeAnimator();
  const selection = d3Bind(scene, ['a'], { key: (d) => d, animator: clock.animator })
    .pose(() => ({ x: 0, y: 0, width: 10, height: 10 })).join();
  const start = vi.fn();
  const end = selection.transition().delay(100).duration(0).on('start', start).end();
  clock.animator.pause();
  clock.advance(1000);
  expect(start).not.toHaveBeenCalled();
  clock.animator.setTimeScale(0.5);
  clock.animator.resume();
  clock.advance(100);
  expect(start).not.toHaveBeenCalled();
  clock.advance(100);
  expect(start).toHaveBeenCalledOnce();
  clock.advance(16);
  await end;
  clock.dispose();
});
