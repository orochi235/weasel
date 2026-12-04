import { describe, expect, it } from 'vitest';
import { harness, testNode } from '../testing/graphHarness';

/** Fire every armed timer without moving the clock, as wall time passing on a stopped context does. */
const fireArmed = (timers: Map<number, () => void>): void => {
  for (const [id, cb] of [...timers]) {
    if (timers.delete(id)) cb();
  }
};

describe('createAudioGraph dispose on a clock that stops', () => {
  it('finishes tearing down when the context suspends during its fade', () => {
    const { ctx, graph, dest, timers, step } = harness();
    const a = testNode(ctx, [], true);
    graph.add('a', a.def);
    graph.connect('a', { output: true });
    graph.start();
    step();
    graph.dispose();
    ctx._setState('suspended');
    fireArmed(timers);
    expect(a.stop).toHaveBeenCalledTimes(1);
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(dest.connectedFrom).toHaveLength(0);
    expect(timers.size).toBe(0);
    expect(ctx._listenerCount()).toBe(0);
  });
});
