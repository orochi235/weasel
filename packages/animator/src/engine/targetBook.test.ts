import { expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createTargetTable } from '../targetTable';

function scalar(show: () => void, publish?: () => void) {
  let value = 0;
  return createTarget({ get: () => value, set: (v: number) => { value = v; }, show, publish });
}

it('visits a target once per frame when its show replaces its tween', () => {
  const { animator, tick } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
  let visits = 0;
  let replacing = false;
  let inShow = false;
  const target = scalar(() => {
    if (!replacing || inShow) return;
    visits += 1;
    if (visits >= 3) return;
    inShow = true;
    start();
    inShow = false;
  });
  const start = () => animator.tween({ target, to: 10, ms: 100, cancelKey: 'replace' });
  start();
  replacing = true;
  tick(20);
  expect(visits).toBe(1);
});

it.each(['target', 'table'] as const)('publishes once after a %s show starts another target', (source) => {
  const { animator, tick } = createHostedAnimator({ now: () => 0, requestFrame: () => {} });
  const events: string[] = [];
  const publish = () => events.push('publish');
  const a = scalar(() => events.push('a'), publish);
  const c = scalar(() => events.push('c'), publish);
  let startNested = false;
  const show = () => {
    if (startNested) animator.tween({ target: c, to: 10, ms: 100 });
    events.push('b');
  };
  animator.tween({ target: a, to: 10, ms: 100 });
  if (source === 'target') {
    animator.tween({ target: scalar(show, publish), to: 10, ms: 100 });
  } else {
    const table = createTargetTable({ axes: 1, show });
    const row = table.add([0]);
    animator.tween({ target: table.target(row), to: [10], ms: 100 });
  }
  events.length = 0;
  startNested = true;
  tick(20);
  expect(events).toEqual(['a', 'c', 'b', 'publish']);
});
