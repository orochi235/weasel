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
