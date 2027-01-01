import { describe, expect, it } from 'vitest';
import { createLongPressStore, type HeldPress, type LongPressStore } from '@weasel-js/gestures';
import type { PointerDispatchCore } from '../dispatchCore';
import { holdPublisher } from './holdPublisher';

const core = {
  dispatcherNow: () => ({ resolveOnly: () => null }),
  ctxNow: () => ({}),
  toCanvasLocal: (x: number, y: number) => ({ x, y }),
  target: () => ({ id: null }),
} as unknown as PointerDispatchCore;

const held: HeldPress = {
  pointerId: 1, pointerType: 'pen', startedAt: 0, duration: 500,
  press: { target: null, clientX: 0, clientY: 0, world: { x: 0, y: 0 }, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false },
};

describe('holdPublisher', () => {
  it('ends a press in the store it was published to after the options name another store, or none', () => {
    for (const next of [createLongPressStore(), undefined]) {
      const first = createLongPressStore();
      let store: LongPressStore | undefined = first;
      const publish = holdPublisher(core, () => (store ? { state: store } : undefined));
      publish(held);
      expect(first.get()).not.toBeNull();
      store = next;
      publish(null);
      expect(first.get()).toBeNull();
    }
  });
});
