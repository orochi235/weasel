import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNotifier } from './notifier';
import { createSceneSelection } from '../sessions/sceneSelection';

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

describe('createNotifier — settling inside a pass', () => {
  const nestedEdit = (notifier: ReturnType<typeof createNotifier>, order: string[]) => {
    let once = false;
    notifier.subscribe(() => {
      order.push('first');
      if (once) return;
      once = true;
      notifier.deferred(() => {
        notifier.whenSettled(() => order.push('nested settled'));
        notifier.notify();
      });
    });
    notifier.subscribe(() => order.push('second'));
  };

  it('waits for a notify pass to reach every subscriber, through a nested edit', () => {
    const notifier = createNotifier();
    const order: string[] = [];
    nestedEdit(notifier, order);
    notifier.muted(() => notifier.whenSettled(() => order.push('outer settled')));
    notifier.notify();
    expect(order).toEqual(['first', 'first', 'second', 'second', 'outer settled', 'nested settled']);
  });

  it('waits for a deferred pass to reach every subscriber, through a nested edit', () => {
    const notifier = createNotifier();
    const order: string[] = [];
    nestedEdit(notifier, order);
    notifier.deferred(() => {
      notifier.whenSettled(() => order.push('outer settled'));
      notifier.notify();
    });
    expect(order).toEqual(['first', 'first', 'second', 'second', 'outer settled', 'nested settled']);
  });

  it('logs a callback that throws with nothing held, rather than throwing to its caller', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const notifier = createNotifier();
    expect(() => notifier.whenSettled(() => { throw new Error('boom'); })).not.toThrow();
    expect(logged).toHaveBeenCalledTimes(1);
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

describe('createNotifier — muted, when what it holds throws', () => {
  it('tells the subscribers once of what it held, before what it queued', () => {
    const notifier = createNotifier();
    const order: string[] = [];
    notifier.subscribe(() => order.push('subscriber'));
    expect(() => notifier.muted(() => {
      notifier.notify();
      notifier.whenSettled(() => order.push('settled'));
      notifier.notify();
      throw new Error('boom');
    })).toThrow('boom');
    expect(order).toEqual(['subscriber', 'settled']);
  });
});

it('settles callbacks after every subscriber in the active pass', () => {
  const notifier = createNotifier();
  const order: string[] = [];
  notifier.subscribe(() => notifier.whenSettled(() => order.push('settled')));
  notifier.subscribe(() => order.push('subscriber'));
  notifier.notify();
  expect(order).toEqual(['subscriber', 'settled']);
});

it('holds notices from writes made while settling an edit', () => {
  const notifier = createNotifier();
  const order: string[] = [];
  notifier.subscribe(() => order.push('subscriber'));
  notifier.deferred(() => notifier.notify(), () => {
    order.push('first report');
    notifier.notify();
    order.push('second report');
  });
  expect(order).toEqual(['first report', 'second report', 'subscriber']);
});
