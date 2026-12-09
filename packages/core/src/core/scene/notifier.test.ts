import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNotifier } from './notifier';
import { createSceneSelection } from './sceneSelection';

afterEach(() => vi.restoreAllMocks());

describe('createNotifier', () => {
  it('starts at version 1 and counts each change', () => {
    const notifier = createNotifier();
    expect(notifier.version()).toBe(1);
    notifier.notify();
    expect(notifier.version()).toBe(2);
  });

  it('still tells the subscribers after one that throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const notifier = createNotifier();
    const heard = vi.fn();
    notifier.subscribe(() => { throw new Error('boom'); });
    notifier.subscribe(heard);
    expect(() => notifier.notify()).not.toThrow();
    expect(() => notifier.deferred(() => notifier.notify())).not.toThrow();
    expect(heard).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledTimes(2);
  });

  it('still runs the settled callbacks queued after one that throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const notifier = createNotifier();
    const second = vi.fn();
    notifier.deferred(() => {
      notifier.whenSettled(() => { throw new Error('boom'); });
      notifier.whenSettled(second);
    });
    expect(second).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('leaves a subscriber added during a pass for the next one', () => {
    const notifier = createNotifier();
    const late = vi.fn();
    let added = false;
    notifier.subscribe(() => {
      if (added) return;
      added = true;
      notifier.subscribe(late);
    });
    notifier.notify();
    expect(late).not.toHaveBeenCalled();
    notifier.notify();
    expect(late).toHaveBeenCalledTimes(1);
  });
});

describe('createNotifier — muted', () => {
  it('runs a notice settled under it after the subscribers its caller notifies', () => {
    const notifier = createNotifier();
    const order: string[] = [];
    notifier.subscribe(() => order.push('subscriber'));
    notifier.muted(() => {
      notifier.notify();
      notifier.whenSettled(() => order.push('settled'));
    });
    notifier.notify();
    expect(order).toEqual(['subscriber', 'settled']);
  });

  it('still runs a settled notice when what it holds throws', () => {
    const notifier = createNotifier();
    const settled = vi.fn();
    expect(() => notifier.muted(() => {
      notifier.whenSettled(settled);
      throw new Error('boom');
    })).toThrow('boom');
    expect(settled).toHaveBeenCalledTimes(1);
  });
});

describe('createSceneSelection', () => {
  it('still tells the subscribers after one that throws', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const selection = createSceneSelection((ids) => ids, () => null);
    const heard = vi.fn();
    selection.subscribe(() => { throw new Error('boom'); });
    selection.subscribe(heard);
    expect(() => selection.set(['a' as never])).not.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
  });
});
