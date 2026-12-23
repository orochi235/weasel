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
});
