import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createClock } from './clock';
import { createClockRegistry } from './registry';

describe('createClockRegistry', () => {
  it('reflects each id with its clock, a second registration shadowing the first', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const registry = createClockRegistry();
    const first = createClock({});
    const second = createClock({});
    registry.register('t1', first);
    registry.register('t2', first);
    registry.register('t1', second);
    expect(registry.reflection.entries().map((e) => [e.key, e.value.handle, e.shadowed.length])).toEqual([
      ['t1', second, 1], ['t2', first, 0],
    ]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('brings a shadowed clock back when the one over it is released', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const registry = createClockRegistry();
    const first = createClock({});
    const second = createClock({});
    registry.register('t1', first);
    const releaseSecond = registry.register('t1', second);
    releaseSecond();
    expect(registry.get('t1')).toBe(first);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('publishes a clock under its trial id until released', () => {
    const registry = createClockRegistry();
    const handle = createClock({});
    const release = registry.register('t1', handle);
    expect(registry.get('t1')).toBe(handle);
    expect([...registry.all()]).toEqual([handle]);
    release();
    expect(registry.get('t1')).toBeNull();
  });

  it('notifies on register and release', () => {
    const registry = createClockRegistry();
    const listener = vi.fn();
    registry.subscribe(listener);
    registry.register('t1', createClock({}))();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('leaves a newer registration alone when a stale release runs', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const registry = createClockRegistry();
    const first = createClock({});
    const second = createClock({});
    const releaseFirst = registry.register('t1', first);
    registry.register('t1', second);
    releaseFirst();
    expect(registry.get('t1')).toBe(second);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('lists the shared clock, and each clock once however many trials hold it', () => {
    const shared = createClock({});
    const registry = createClockRegistry(shared);
    expect(registry.shared).toBe(shared);
    registry.register('t1', shared);
    registry.register('t2', shared);
    const own = createClock({});
    registry.register('t3', own);
    expect([...registry.all()]).toEqual([shared, own]);
  });
});

describe('ClockRegistry targets', () => {
  it('lists each registration of a clock, and drops one on release', () => {
    const registry = createClockRegistry();
    const h = createClock({});
    const a = () => null;
    const b = () => null;
    const releaseA = registry.register('t1', h, a);
    registry.register('t2', h, b);
    expect(registry.targets(h)).toEqual([a, b]);
    releaseA();
    expect(registry.targets(h)).toEqual([b]);
  });

  it('lists none when any registration names no target', () => {
    const registry = createClockRegistry();
    const h = createClock({});
    registry.register('t1', h, () => null);
    registry.register('t2', h);
    expect(registry.targets(h)).toEqual([]);
  });

  it('counts a registration of the clock that a later one of it shadows under the same id', () => {
    const registry = createClockRegistry();
    const h = createClock({});
    const other = createClock({});
    const a = () => null;
    const b = () => null;
    registry.register('t1', h, a);
    registry.register('t1', h, b);
    expect(registry.targets(h)).toEqual([a, b]);
    const bare = createClockRegistry();
    bare.register('t1', h);
    bare.register('t1', h, b);
    expect(bare.targets(h)).toEqual([]);
    // Under an id another clock shows, it is not on screen there.
    registry.register('t2', h, a);
    registry.register('t2', other, b);
    expect(registry.targets(h)).toEqual([a, b]);
  });
});
