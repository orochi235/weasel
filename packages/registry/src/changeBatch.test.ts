import { describe, expect, it, vi } from 'vitest';
import { createChangeBatch } from './changeBatch';

describe('createChangeBatch', () => {
  it('announces each change outside a batch', () => {
    const announce = vi.fn();
    const changes = createChangeBatch(announce);
    changes.changed();
    changes.changed();
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces once when the outermost batch ends, and returns what it ran', () => {
    const announce = vi.fn();
    const changes = createChangeBatch(announce);
    const out = changes.batch(() => {
      changes.changed();
      changes.batch(() => changes.changed());
      expect(announce).not.toHaveBeenCalled();
      return 'done';
    });
    expect(out).toBe('done');
    expect(announce).toHaveBeenCalledOnce();
  });

  it('announces nothing for a batch that changed nothing', () => {
    const announce = vi.fn();
    createChangeBatch(announce).batch(() => {});
    expect(announce).not.toHaveBeenCalled();
  });

  it('announces what changed before a throw, and lets the throw out', () => {
    const announce = vi.fn();
    const changes = createChangeBatch(announce);
    expect(() => changes.batch(() => {
      changes.changed();
      throw new Error('stop');
    })).toThrow('stop');
    expect(announce).toHaveBeenCalledOnce();
    changes.changed();
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('throws the batch\'s own error when announcing its partial change throws too', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const announceError = new Error('announce');
    const changes = createChangeBatch(() => { throw announceError; });
    expect(() => changes.batch(() => {
      changes.changed();
      throw new Error('stop');
    })).toThrow('stop');
    expect(logged).toHaveBeenCalledWith(expect.any(String), announceError);
    logged.mockRestore();
    expect(() => changes.batch(() => changes.changed())).toThrow('announce');
  });

  it('announces a change a listener makes, bare or in a batch, after the announcement it was made in', () => {
    const order: string[] = [];
    let value = 1;
    const changes = createChangeBatch(() => {
      const told = value;
      order.push(`start ${told}`);
      if (told === 1) {
        value = 2;
        changes.changed();
      } else if (told === 2) {
        changes.batch(() => {
          value = 3;
          changes.changed();
        });
      }
      order.push(`end ${told}`);
    });
    changes.changed();
    expect(order).toEqual(['start 1', 'end 1', 'start 2', 'end 2', 'start 3', 'end 3']);
  });

  it('announces a change a listener makes inside the announcement it was made in, when nested', () => {
    const order: string[] = [];
    let value = 1;
    const changes = createChangeBatch(() => {
      const told = value;
      order.push(`start ${told}`);
      if (told === 1) {
        value = 2;
        changes.batch(() => changes.changed());
      }
      order.push(`end ${told}`);
    }, { nested: true });
    changes.changed();
    expect(order).toEqual(['start 1', 'start 2', 'end 2', 'end 1']);
  });

  it('announces what is pending, then throws, when an announcement throws, and announces again after', () => {
    let calls = 0;
    const changes = createChangeBatch(() => {
      calls++;
      if (calls > 1) return;
      changes.changed();
      throw new Error('first');
    });
    expect(() => changes.changed()).toThrow('first');
    expect(calls).toBe(2);
    changes.changed();
    expect(calls).toBe(3);
  });
});
